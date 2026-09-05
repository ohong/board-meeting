import { env } from 'cloudflare:workers';

import { BOARD_MEMBERS } from '@/lib/board-data';
import { openEveStream } from '@/lib/eve-stream';
import { readEveResult } from '@/lib/eve-result';
import { BodyLimitExceededError, readJsonBody } from '@/lib/read-json-body';
import type {
  BoardRuntimeCapability,
  BoardRuntimeRequest,
  ClosingComment,
  RuntimeTranscriptEntry,
} from '@/lib/board-runtime';

const MEMBER_CAPABILITIES = new Set<BoardRuntimeCapability>([
  'formOpeningPosition',
  'publicTurn',
  'answerDirect',
  'closingComment',
]);
const CAPABILITIES = new Set<BoardRuntimeCapability>([
  ...MEMBER_CAPABILITIES,
  'synthesis',
  'readout',
]);
const MEMBER_IDS = new Set(BOARD_MEMBERS.map((member) => member.id));
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 36;
const MAX_BODY_BYTES = 48_000;
const TURN_TIMEOUT_MS = 120_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function boundedText(
  value: unknown,
  name: string,
  maximumLength: number,
  allowEmpty = false,
) {
  if (typeof value !== 'string') throw new Error(`${name} must be text.`);
  const text = value.trim();
  if (!allowEmpty && text.length === 0) {
    throw new Error(`${name} cannot be empty.`);
  }
  if (text.length > maximumLength) {
    throw new Error(`${name} is too long.`);
  }
  return text;
}

function parseTranscript(value: unknown): RuntimeTranscriptEntry[] {
  if (!Array.isArray(value) || value.length > 40) {
    throw new Error('transcript must contain no more than 40 entries.');
  }
  const allowedKinds = new Set([
    'board',
    'human',
    'guest',
    'secretary',
    'system',
  ]);
  return value.map((entry, index) => {
    if (!isRecord(entry) || !allowedKinds.has(String(entry.kind))) {
      throw new Error(`transcript[${index}] is invalid.`);
    }
    return {
      speaker: boundedText(entry.speaker, `transcript[${index}].speaker`, 80),
      kind: entry.kind as RuntimeTranscriptEntry['kind'],
      text: boundedText(entry.text, `transcript[${index}].text`, 2_000),
    };
  });
}

function parseClosingComments(value: unknown): ClosingComment[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 6) {
    throw new Error('closingComments must contain no more than six entries.');
  }
  return value.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(`closingComments[${index}] is invalid.`);
    }
    const memberId = boundedText(
      entry.memberId,
      `closingComments[${index}].memberId`,
      80,
    );
    if (!MEMBER_IDS.has(memberId)) {
      throw new Error(`closingComments[${index}].memberId is unknown.`);
    }
    return {
      memberId,
      name: boundedText(entry.name, `closingComments[${index}].name`, 80),
      comment: boundedText(
        entry.comment,
        `closingComments[${index}].comment`,
        2_000,
      ),
    };
  });
}

function parseRequest(value: unknown): BoardRuntimeRequest {
  if (!isRecord(value) || !isRecord(value.briefing)) {
    throw new Error('The boardroom request is invalid.');
  }
  const capability = value.capability as BoardRuntimeCapability;
  if (!CAPABILITIES.has(capability)) {
    throw new Error('The requested boardroom capability is unknown.');
  }

  const memberId =
    value.memberId === undefined
      ? undefined
      : boundedText(value.memberId, 'memberId', 80);
  if (MEMBER_CAPABILITIES.has(capability)) {
    if (!memberId || !MEMBER_IDS.has(memberId)) {
      throw new Error('This board member is unavailable.');
    }
  } else if (memberId !== undefined) {
    throw new Error('memberId is not valid for this capability.');
  }

  return {
    capability,
    memberId,
    briefing: {
      question: boundedText(value.briefing.question, 'briefing.question', 500),
      context: boundedText(
        value.briefing.context,
        'briefing.context',
        3_000,
        true,
      ),
    },
    transcript: parseTranscript(value.transcript),
    prompt:
      value.prompt === undefined
        ? undefined
        : boundedText(value.prompt, 'prompt', 2_000),
    openingPosition:
      value.openingPosition === undefined
        ? undefined
        : boundedText(value.openingPosition, 'openingPosition', 2_000),
    closingComments: parseClosingComments(value.closingComments),
  };
}

function clientId(request: Request) {
  return (
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

function rateLimited(id: string) {
  const now = Date.now();
  const current = buckets.get(id);
  if (!current || current.resetAt <= now) {
    buckets.set(id, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  if (buckets.size > 2_000) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }
  return current.count > MAX_REQUESTS_PER_WINDOW;
}

function jsonError(error: string, status: number) {
  return Response.json(
    { ok: false, error },
    { status, headers: { 'cache-control': 'no-store' } },
  );
}

function backendConfiguration() {
  const bindings = env as {
    EVE_BACKEND_URL?: string;
    BOARDROOM_EVE_PASSWORD?: string;
  };
  const rawUrl = bindings.EVE_BACKEND_URL?.trim();
  const password = bindings.BOARDROOM_EVE_PASSWORD?.trim();
  if (!rawUrl || !password) return null;
  const url = new URL(rawUrl);
  if (url.protocol !== 'https:' && url.hostname !== '127.0.0.1') return null;
  return {
    url: url.toString().replace(/\/$/, ''),
    authorization: `Basic ${btoa(`boardroom-sites:${password}`)}`,
  };
}

async function retireSession(
  configuration: NonNullable<ReturnType<typeof backendConfiguration>>,
  sessionId: string,
  cancelFirst: boolean,
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  const request = (action: 'cancel' | 'reset', body?: string) =>
    fetch(
      `${configuration.url}/eve/v1/session/${encodeURIComponent(sessionId)}/${action}`,
      {
        method: 'POST',
        headers: {
          authorization: configuration.authorization,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body,
        redirect: 'manual',
        signal: controller.signal,
      },
    );

  try {
    if (cancelFirst) await request('cancel');
    await request(
      'reset',
      JSON.stringify({ reason: 'Boardroom turn complete' }),
    );
  } catch (error) {
    console.warn('Could not retire Eve session', {
      sessionId,
      reason: error instanceof Error ? error.message : 'unknown',
    });
  } finally {
    clearTimeout(timeout);
  }
}

function validateResult(capability: BoardRuntimeCapability, value: unknown) {
  if (!isRecord(value)) {
    throw new Error('The Eve turn returned an invalid structured result.');
  }
  if (capability !== 'readout') {
    const text = value.text;
    if (
      typeof text !== 'string' ||
      !text.trim() ||
      text.trimStart().startsWith('ERROR:')
    ) {
      throw new Error('The delegated board member did not complete the turn.');
    }
    return { text: text.trim() };
  }

  const arrayFields = [
    'agreement',
    'tensions',
    'options',
    'assumptions',
    'openQuestions',
    'nextActions',
  ] as const;
  if (
    typeof value.headline !== 'string' ||
    !value.headline.trim() ||
    value.headline.trimStart().startsWith('ERROR:') ||
    typeof value.recommendation !== 'string' ||
    !value.recommendation.trim() ||
    typeof value.divided !== 'boolean' ||
    arrayFields.some(
      (field) =>
        !Array.isArray(value[field]) ||
        value[field].some((item) => typeof item !== 'string'),
    )
  ) {
    throw new Error('The secretary did not complete the readout.');
  }
  return value;
}

export async function POST(request: Request) {
  const length = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
    return jsonError('The meeting context is too large.', 413);
  }
  if (rateLimited(clientId(request))) {
    return jsonError(
      'This boardroom is busy. Wait a minute and try again.',
      429,
    );
  }

  const configuration = backendConfiguration();
  if (!configuration) {
    return jsonError('The live board is not configured yet.', 503);
  }

  let input: BoardRuntimeRequest;
  try {
    input = parseRequest(await readJsonBody(request, MAX_BODY_BYTES));
  } catch (error) {
    if (error instanceof BodyLimitExceededError) {
      return jsonError('The meeting context is too large.', 413);
    }
    return jsonError(
      error instanceof Error
        ? error.message
        : 'The boardroom request is invalid.',
      400,
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TURN_TIMEOUT_MS);
  let sessionId: string | undefined;
  request.signal.addEventListener('abort', () => controller.abort(), {
    once: true,
  });

  try {
    const sessionResponse = await fetch(`${configuration.url}/eve/v1/session`, {
      method: 'POST',
      headers: {
        authorization: configuration.authorization,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        message: JSON.stringify({ protocol: 'boardroom.v1', ...input }),
      }),
      redirect: 'manual',
      signal: controller.signal,
    });
    if (!sessionResponse.ok) {
      throw new Error('The Eve service rejected the request.');
    }
    const session = (await sessionResponse.json()) as { sessionId?: unknown };
    if (typeof session.sessionId !== 'string' || !session.sessionId) {
      throw new Error('The Eve service returned no session.');
    }
    sessionId = session.sessionId;

    const streamResponse = await openEveStream(
      `${configuration.url}/eve/v1/session/${encodeURIComponent(sessionId)}/stream`,
      {
        headers: { authorization: configuration.authorization },
        redirect: 'manual',
        signal: controller.signal,
      },
    );
    const result = validateResult(
      input.capability,
      await readEveResult(
        streamResponse,
        input.capability === 'readout' || input.capability === 'synthesis'
          ? 'secretary'
          : input.memberId!,
      ),
    );
    await retireSession(configuration, sessionId, false);
    return Response.json(
      { ok: true, result },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (error) {
    const timedOut = controller.signal.aborted && !request.signal.aborted;
    if (sessionId) await retireSession(configuration, sessionId, true);
    console.error('Live board turn failed', {
      capability: input.capability,
      memberId: input.memberId,
      reason: error instanceof Error ? error.message : 'unknown',
    });
    return jsonError(
      timedOut
        ? 'The board member took too long to answer. Please try again.'
        : 'The live board could not answer. Please try again.',
      timedOut ? 504 : 502,
    );
  } finally {
    clearTimeout(timeout);
  }
}
