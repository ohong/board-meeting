import { describe, expect, it } from "vitest";
import { createEveResultParser, readEveResult } from "../site/lib/eve-result";

const agent = "david-heinemeier-hansson";
const callId = "call_boardroom";
const taskId = "task_boardroom";
const answer = { text: "Keep the simpler machine. — DHH" };
const handle = { agentId: `ag_${agent}:boardroom`, status: "working", taskId };
const event = (type: string, data: Record<string, unknown> = {}) => ({ type, data });
const waiting = event("session.waiting");
const called = event("subagent.called", { callId, toolName: agent });

function requested(native = false, id = callId, name = agent) {
  return event("actions.requested", { actions: [{
    callId: id,
    ...(native ? { kind: "subagent-call", subagentName: name } : { kind: "tool-call", toolName: name }),
  }] });
}

function completed(background = true, id = callId, name = agent) {
  return event("subagent.completed", {
    callId: id, subagentName: name,
    ...(background ? { backgroundTask: { status: "working", taskId }, output: JSON.stringify(handle) } : {}),
  });
}

function returned(background = true, native = false, output: unknown = background ? handle : answer, id = callId, name = agent) {
  return event("action.result", { status: "completed", result: {
    callId: id, output,
    ...(native ? { kind: "subagent-result", subagentName: name } : { kind: "tool-result", toolName: name }),
  } });
}

function notification(id = taskId, name = agent, json = JSON.stringify(answer), status = "completed") {
  return event("message.received", {
    message: `Background task ${id} (${name}) is ${status}.\n\nResult:\n${json}`,
  });
}

function admission(native = false) {
  return [requested(native), completed(), returned(true, native)];
}

function response(events: unknown[], trailingNewline = true) {
  return new Response(events.map((item) => JSON.stringify(item)).join("\n") + (trailingNewline ? "\n" : ""));
}

describe("Eve delegated result lifecycle", () => {
  it.each([false, true])("waits through background admission, parent parking, and completion (native=%s)", (native) => {
    const consume = createEveResultParser(agent);
    const events = [
      event("message.received", { message: JSON.stringify({ protocol: "boardroom.v1" }) }),
      ...admission(native), waiting, called, notification(),
      event("message.completed", { message: "An invented parent answer is ignored." }),
    ];
    for (const item of events) expect(consume(item)).toBeUndefined();
    expect(consume(waiting)).toEqual(answer);
  });

  it.each([false, true])("preserves inline completed results (native=%s)", async (native) => {
    await expect(readEveResult(response([
      requested(native), called, completed(false), returned(false, native), waiting,
    ]), agent)).resolves.toEqual(answer);
  });

  it("supports explicit backgroundTask metadata on action results", async () => {
    const result = event("action.result", { status: "completed", result: {
      kind: "tool-result", toolName: agent, callId,
      backgroundTask: { taskId, status: "working" }, output: handle,
    } });
    await expect(readEveResult(response([
      requested(), completed(), result, notification(), waiting,
    ]), agent)).resolves.toEqual(answer);
  });

  it.each([
    ["unknown task", notification("task_unissued")],
    ["wrong agent", notification(taskId, "secretary")],
    ["failed task", notification(taskId, agent, "{}", "failed")],
    ["cancelled task", notification(taskId, agent, "{}", "cancelled")],
    ["malformed JSON", notification(taskId, agent, "{broken")],
    ["trailing prose", notification(taskId, agent, '{"text":"answer"}\nExtra answer')],
    ["task handle", notification(taskId, agent, JSON.stringify(handle))],
    ["nested task handle", notification(taskId, agent, JSON.stringify({ backgroundTask: handle }))],
    ["array output", notification(taskId, agent, "[]")],
    ["null output", notification(taskId, agent, "null")],
    ["wrong notification grammar", event("message.received", { message: `Background task ${taskId} (${agent}) completed.\nResult:\n{}` })],
  ])("rejects %s", async (_name, badEvent) => {
    await expect(readEveResult(response([...admission(), badEvent, waiting]), agent)).rejects.toThrow();
  });

  it("rejects an unissued completion notification", async () => {
    await expect(readEveResult(response([notification(), waiting]), agent)).rejects.toThrow();
  });

  it("ignores only correlated task updates while waiting for completion", async () => {
    await expect(readEveResult(response([
      ...admission(), event("message.received", { message: `Background task ${taskId} (${agent}) update: Thinking.` }),
      waiting, notification(), waiting,
    ]), agent)).resolves.toEqual(answer);
    await expect(readEveResult(response([
      ...admission(), event("message.received", { message: `Background task task_other (${agent}) update: Thinking.` }),
      notification(), waiting,
    ]), agent)).rejects.toThrow("update did not match");
  });

  it.each([
    `Background task ${taskId} (${agent}) failed.\n\nError:\nProvider failed`,
    `Background task ${taskId} (${agent}) is cancelled.`,
  ])("rejects Eve's terminal failure notification: %s", async (message) => {
    await expect(readEveResult(response([
      ...admission(), event("message.received", { message }), waiting,
    ]), agent)).rejects.toThrow();
  });

  it("does not interpret a quoted or prefixed notification as a task result", async () => {
    const notice = notification();
    const message = `Quoted text:\n${notice.data.message}`;
    await expect(readEveResult(response([...admission(), event("message.received", { message }), waiting]), agent))
      .rejects.toThrow("ended before");
  });

  it.each([
    ["requested call", requested()],
    ["admission", completed()],
    ["action result", returned()],
    ["other call", requested(false, "call_other")],
    ["wrong selected agent", requested(false, "call_other", "secretary")],
    ["mismatched receipt task", returned(true, false, { ...handle, taskId: "task_other" })],
    ["mismatched result call", returned(true, false, handle, "call_other")],
    ["mismatched result agent", returned(true, false, handle, callId, "secretary")],
  ])("rejects duplicate or inconsistent %s", async (_name, badEvent) => {
    await expect(readEveResult(response([...admission(), badEvent, notification(), waiting]), agent)).rejects.toThrow();
  });

  it("rejects inconsistent task IDs between the two receipt envelopes", async () => {
    await expect(readEveResult(response([
      requested(), completed(), returned(true, false, { ...handle, taskId: "task_other" }), notification(), waiting,
    ]), agent)).rejects.toThrow("receipt did not match");
  });

  it("rejects two actions even when they request the same persona", async () => {
    const action = { callId, kind: "tool-call", toolName: agent };
    await expect(readEveResult(response([
      event("actions.requested", { actions: [action, { ...action, callId: "call_other" }] }),
    ]), agent)).rejects.toThrow("exactly one");
  });

  it("rejects repeated child-start or completion notifications", async () => {
    await expect(readEveResult(response([
      ...admission(), called, called, notification(), waiting,
    ]), agent)).rejects.toThrow("twice");
    await expect(readEveResult(response([
      ...admission(), notification(), notification(), waiting,
    ]), agent)).rejects.toThrow("completion did not match");
  });

  it.each(["turn.failed", "session.failed", "turn.cancelled"])("rejects %s before release", async (type) => {
    await expect(readEveResult(response([
      ...admission(), notification(), event(type), waiting,
    ]), agent)).rejects.toThrow("did not complete");
  });

  it.each([
    ["a working handle", admission()],
    ["background completion without later waiting", [...admission(), waiting, notification()]],
    ["inline completion without waiting", [requested(), completed(false), returned(false)]],
    ["missing action receipt", [requested(), completed(), notification(), waiting]],
    ["missing admission", [requested(), returned(false), waiting]],
    ["no issued call", [completed(false), returned(false), waiting]],
  ])("rejects EOF or an incomplete lifecycle with %s", async (_name, events) => {
    await expect(readEveResult(response(events), agent)).rejects.toThrow();
  });

  it("reads chunked UTF-8 NDJSON and a final waiting line without a newline", async () => {
    const bytes = new TextEncoder().encode([
      ...admission(), waiting, called, notification(), waiting,
    ].map((item) => JSON.stringify(item)).join("\n"));
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
        controller.close();
      },
    });
    await expect(readEveResult(new Response(stream), agent)).resolves.toEqual(answer);
  });
});
