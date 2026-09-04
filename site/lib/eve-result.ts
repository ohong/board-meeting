function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function agentName(action: Record<string, unknown>, result = false) {
  if (action.kind === (result ? 'tool-result' : 'tool-call')) {
    return action.toolName;
  }
  if (action.kind === (result ? 'subagent-result' : 'subagent-call')) {
    return action.subagentName;
  }
  return undefined;
}

function structuredResult(value: unknown) {
  if (
    !isRecord(value) ||
    'taskId' in value ||
    'backgroundTask' in value ||
    'agentId' in value ||
    'status' in value
  ) {
    throw new Error('The Eve turn returned an invalid structured result.');
  }
  return value;
}

/** One request may issue one child call; a working receipt is never its answer. */
export function createEveResultParser(expectedSubagent: string) {
  let callId: string | undefined;
  let requested = false;
  let called = false;
  let admitted = false;
  let returned = false;
  let taskId: string | undefined;
  let mode: 'inline' | 'background' | undefined;
  let result: Record<string, unknown> | undefined;
  let finished = false;

  function matchCall(id: unknown, name: unknown, issue = false) {
    if (
      typeof id !== 'string' || !id || name !== expectedSubagent ||
      (callId !== undefined && id !== callId) ||
      (callId === undefined && !issue)
    ) {
      throw new Error('The Eve delegation lifecycle did not match.');
    }
    callId = id;
  }

  function receipt(output: unknown, backgroundTask: unknown) {
    // Eve 0.51 repeats admission as subagent.completed metadata and a tool output.
    const decoded = typeof output === 'string' ? JSON.parse(output) : output;
    const handle = isRecord(decoded) && ('taskId' in decoded || 'status' in decoded)
      ? decoded : undefined;
    const background = backgroundTask === undefined ? handle : backgroundTask;
    const nextMode = background === undefined ? 'inline' : 'background';
    if (mode !== undefined && mode !== nextMode) {
      throw new Error('The Eve delegation changed lifecycle mode.');
    }
    mode = nextMode;
    if (nextMode === 'background') {
      if (
        !isRecord(background) || background.status !== 'working' ||
        typeof background.taskId !== 'string' || !background.taskId ||
        (taskId !== undefined && taskId !== background.taskId) ||
        (handle !== undefined && (
          handle.status !== 'working' || handle.taskId !== background.taskId
        ))
      ) {
        throw new Error('The Eve background task receipt did not match.');
      }
      taskId = background.taskId;
    }
    return decoded;
  }

  return (event: unknown): Record<string, unknown> | undefined => {
    if (finished) throw new Error('The Eve delegation already completed.');
    if (!isRecord(event) || typeof event.type !== 'string') {
      throw new Error('The Eve stream returned an invalid event.');
    }
    const data = isRecord(event.data) ? event.data : {};
    switch (event.type) {
      case 'actions.requested': {
        const actions = data.actions;
        if (requested || !Array.isArray(actions) || actions.length !== 1 || !isRecord(actions[0])) {
          throw new Error('The Eve dispatcher must request exactly one agent.');
        }
        matchCall(actions[0].callId, agentName(actions[0]), true);
        requested = true;
        break;
      }
      case 'subagent.called':
        if (called) throw new Error('The Eve dispatcher called an agent twice.');
        matchCall(data.callId, data.toolName ?? data.subagentName, true);
        called = true;
        break;
      case 'subagent.completed':
        if (admitted) throw new Error('The Eve agent returned duplicate admission.');
        matchCall(data.callId, data.subagentName);
        receipt(data.output, data.backgroundTask);
        admitted = true;
        break;
      case 'action.result': {
        const actionResult = data.result;
        if (returned || !isRecord(actionResult)) {
          throw new Error('The Eve agent returned an invalid or duplicate result.');
        }
        matchCall(actionResult.callId, agentName(actionResult, true));
        if (actionResult.isError === true || data.status !== 'completed') {
          throw new Error('The delegated Eve agent did not complete.');
        }
        const output = receipt(actionResult.output, actionResult.backgroundTask);
        returned = true;
        if (mode === 'inline') result = structuredResult(output);
        break;
      }
      case 'message.received': {
        if (typeof data.message !== 'string' || !data.message.startsWith('Background task ')) break;
        const update = /^Background task ([^\s()]+) \(([^()\n]+)\) update: [\s\S]+$/.exec(data.message);
        if (update) {
          if (mode !== 'background' || update[1] !== taskId || update[2] !== expectedSubagent || result !== undefined) {
            throw new Error('The Eve background update did not match.');
          }
          break;
        }
        // Only Eve's exact terminal notification for our issued task is an answer.
        const notification = /^Background task ([^\s()]+) \(([^()\n]+)\) is completed\.\n\nResult:\n([\s\S]+)$/.exec(data.message);
        if (
          !notification || mode !== 'background' || !admitted || !returned ||
          result !== undefined || notification[1] !== taskId ||
          notification[2] !== expectedSubagent
        ) {
          throw new Error('The Eve background completion did not match.');
        }
        result = structuredResult(JSON.parse(notification[3]));
        break;
      }
      case 'turn.failed':
      case 'session.failed':
      case 'turn.cancelled':
      case 'session.completed':
        throw new Error('The Eve turn did not complete.');
      case 'session.waiting':
        // The parent also parks immediately after dispatch, while the child works.
        if (result !== undefined) {
          if (!callId || (!requested && !called) || !admitted || !returned) {
            throw new Error('The Eve delegation lifecycle was incomplete.');
          }
          finished = true;
          return result;
        }
    }
    return undefined;
  };
}

export async function readEveResult(response: Response, expectedSubagent: string) {
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error('The Eve session stream was unavailable.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const consume = createEveResultParser(expectedSubagent);
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      if (done && buffer.trim()) lines.push(buffer);
      for (const line of lines) {
        if (!line.trim()) continue;
        const result = consume(JSON.parse(line));
        if (result !== undefined) return result;
      }
      if (done) throw new Error('The Eve stream ended before a completed delegation parked.');
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
