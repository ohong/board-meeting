import { createFalClient } from "@fal-ai/client";
import { wma } from "@fal-ai/client/realtime";

const MODEL = "minimax/h3-max/director";
const DRAIN_TIMEOUT_MS = 30_000;
const FINAL_HOLD_PROMPT = "Hold on the same continuous wide boardroom shot in natural silence. No one speaks. Keep all seven seated men visible with the same ceiling and table edges in frame; the golden retriever remains calmly beside the table. Preserve every face, wardrobe detail, room, lighting, and camera direction. No zoom, crop, cut, or text.";

let session;
let recorder;
let token;
let promptVersion = 0;
let chunkSequence = 0;
let uploadChain = Promise.resolve();
let persistChain = Promise.resolve();
let latestBufferDepthSeconds = 0;
let stopRequested = false;
let finalizing = false;
let streamExhausted = false;
let finalCueCommitted = false;
let cueDeck = [];
let nextCueIndex = 1;
const advancedPromptVersions = new Set();
let mediaWaitTimer;
let drainTimer;
let finalStopTimer;
const inbound = new MediaStream();
let resolveRecording;
let rejectRecording;
let resolveDone;
let rejectDone;
const recordingReady = new Promise((resolve, reject) => {
  resolveRecording = resolve;
  rejectRecording = reject;
});
const done = new Promise((resolve, reject) => {
  resolveDone = resolve;
  rejectDone = reject;
});

function status(text) {
  document.querySelector("#status").textContent = text;
}

function safeError(error) {
  return error instanceof Error ? error.message : String(error);
}

function persist(type, detail = {}) {
  const event = { clientAt: new Date().toISOString(), elapsedMs: Math.round(performance.now()), type, ...detail };
  persistChain = persistChain.then(async () => {
    const response = await fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-director-session": token },
      body: JSON.stringify(event),
    });
    if (!response.ok) throw new Error(`event persistence failed with HTTP ${response.status}`);
  });
  return persistChain;
}

function mediaMimeType() {
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? "";
}

function queueChunk(blob) {
  if (!blob || blob.size === 0) return;
  const sequence = chunkSequence++;
  uploadChain = uploadChain.then(async () => {
    const response = await fetch(`/api/recording/chunk?sequence=${sequence}`, {
      method: "POST",
      headers: { "content-type": blob.type || "video/webm", "x-director-session": token },
      body: blob,
    });
    if (!response.ok) throw new Error(`recording chunk ${sequence} upload failed with HTTP ${response.status}`);
  });
  uploadChain.catch((error) => fail(error));
}

function startRecorder() {
  if (recorder) return;
  const kinds = new Set(inbound.getTracks().map((track) => track.kind));
  if (!kinds.has("video") || !kinds.has("audio")) return;
  clearTimeout(mediaWaitTimer);
  const mimeType = mediaMimeType();
  recorder = new MediaRecorder(inbound, mimeType ? { mimeType } : undefined);
  recorder.addEventListener("dataavailable", (event) => queueChunk(event.data));
  recorder.addEventListener("error", (event) => fail(event.error ?? new Error("MediaRecorder failed")));
  recorder.start(1_000);
  status("Recording inbound fal audio and video.");
  void persist("recording_started", {
    audioTracks: inbound.getAudioTracks().length,
    mimeType: recorder.mimeType,
    videoTracks: inbound.getVideoTracks().length,
  });
  resolveRecording({ mimeType: recorder.mimeType, startedAt: new Date().toISOString() });
}

function acceptMedia(stream) {
  for (const track of stream.getTracks()) {
    if (!inbound.getTracks().some((candidate) => candidate.id === track.id)) {
      inbound.addTrack(track);
      track.addEventListener("ended", () => {
        void persist("media_track_ended", { kind: track.kind });
        if (stopRequested && inbound.getTracks().every((candidate) => candidate.readyState === "ended")) {
          void finalize("all_tracks_ended");
        }
      });
    }
  }
  document.querySelector("#output").srcObject = inbound;
  void document.querySelector("#output").play().catch(() => undefined);
  void persist("media_received", {
    audioTracks: inbound.getAudioTracks().length,
    videoTracks: inbound.getVideoTracks().length,
  });
  if (!mediaWaitTimer) {
    mediaWaitTimer = setTimeout(() => {
      if (!recorder) fail(new Error("fal did not provide both audio and video tracks within 20 seconds"));
    }, 20_000);
  }
  startRecorder();
}

async function finalize(reason) {
  if (finalizing) return done;
  finalizing = true;
  clearTimeout(drainTimer);
  clearTimeout(mediaWaitTimer);
  clearTimeout(finalStopTimer);
  try {
    const stoppedAt = new Date().toISOString();
    if (recorder && recorder.state !== "inactive") {
      await new Promise((resolve) => {
        recorder.addEventListener("stop", resolve, { once: true });
        recorder.requestData();
        recorder.stop();
      });
    }
    await uploadChain;
    const response = await fetch("/api/recording/complete", {
      method: "POST",
      headers: { "content-type": "application/json", "x-director-session": token },
      body: JSON.stringify({
        chunks: chunkSequence,
        mimeType: recorder?.mimeType ?? null,
        reason,
        stoppedAt,
      }),
    });
    if (!response.ok) throw new Error(`recording completion failed with HTTP ${response.status}`);
    await persist("recording_completed", { chunks: chunkSequence, reason });
    await persistChain;
    await session?.close();
    status("Capture complete.");
    const result = { chunks: chunkSequence, reason, stoppedAt };
    resolveDone(result);
    return result;
  } catch (error) {
    fail(error);
    throw error;
  }
}

function fail(error) {
  const message = safeError(error);
  clearTimeout(drainTimer);
  clearTimeout(mediaWaitTimer);
  clearTimeout(finalStopTimer);
  status(`Capture failed: ${message}`);
  void persist("client_failure", { message }).catch(() => undefined);
  rejectRecording(error);
  rejectDone(error);
  void session?.close().catch(() => undefined);
}

function handleData(raw) {
  let message;
  try {
    message = JSON.parse(raw);
  } catch {
    void persist("server_message_unparsed", { bytes: raw.length });
    return;
  }
  const summary = { ...message };
  if (typeof summary.error === "string" && summary.error.length > 1_000) summary.error = `${summary.error.slice(0, 1_000)}…`;
  void persist("server_message", { message: summary });
  if (message.type === "chunk" && Number.isFinite(message.buffer_depth_seconds)) {
    latestBufferDepthSeconds = Math.max(0, message.buffer_depth_seconds);
  }
  if (
    message.type === "chunk" &&
    Number.isInteger(message.prompt_version) &&
    message.prompt_version === promptVersion &&
    !advancedPromptVersions.has(message.prompt_version)
  ) {
    advancedPromptVersions.add(message.prompt_version);
    if (nextCueIndex < cueDeck.length) {
      const cueIndex = nextCueIndex;
      nextCueIndex += 1;
      void updatePrompt(cueDeck[cueIndex], "chunk_event").catch(fail);
    } else if (cueDeck.length > 1) {
      void scheduleFinalCuePlayback(message).catch(fail);
    }
  }
  if (message.type === "error") fail(new Error(`${message.code ?? "fal_error"}: ${message.error ?? "generation failed"}`));
  if (message.type === "stream_exhausted" && stopRequested) {
    streamExhausted = true;
    const graceMs = Math.max(2_000, Math.min(DRAIN_TIMEOUT_MS, Math.ceil(latestBufferDepthSeconds * 1_000) + 2_000));
    clearTimeout(drainTimer);
    drainTimer = setTimeout(() => void finalize("stream_exhausted"), graceMs);
  }
}

async function scheduleFinalCuePlayback(message) {
  if (finalCueCommitted) return;
  finalCueCommitted = true;
  const playbackSeconds = Number.isFinite(message.playback_seconds) ? Math.max(0, message.playback_seconds) : 8.5;
  const bufferSeconds = Number.isFinite(message.buffer_depth_seconds) ? Math.max(0, message.buffer_depth_seconds) : 0;
  const waitMs = Math.ceil((playbackSeconds + bufferSeconds + 2) * 1_000);
  await persist("final_cue_playback_wait", {
    bufferSeconds,
    finalCuePromptVersion: message.prompt_version,
    playbackSeconds,
    waitMs,
  });
  await updatePrompt(FINAL_HOLD_PROMPT, "final_silent_hold");
  finalStopTimer = setTimeout(() => void requestStop("final_cue_playback_complete").catch(fail), waitMs);
}

async function start(config) {
  if (session) throw new Error("director capture already started");
  token = config.sessionToken;
  promptVersion = 1;
  cueDeck = Array.isArray(config.cues) ? config.cues : [config.prompt];
  nextCueIndex = 1;
  const openingPrompt = cueDeck[0];
  const fal = createFalClient({
    proxyUrl: "/api/fal/proxy",
    requestMiddleware: async (request) => ({
      ...request,
      headers: { ...(request.headers ?? {}), "x-director-session": token },
    }),
  });
  await persist("capture_starting", {
    aspectRatio: config.aspectRatio,
    image: config.imageSummary,
    memory: config.memory,
    model: MODEL,
    negotiationTimeoutMs: config.negotiationTimeoutMs,
    cueCount: cueDeck.length,
    prompt: openingPrompt,
    resolution: config.resolution,
  });
  session = fal.realtime.open(wma(MODEL), {
    abortSignal: config.abortSignal,
    negotiationTimeoutMs: config.negotiationTimeoutMs,
    receive: ["video", "audio"],
    onData: handleData,
    onDiagnostic: (diagnostic) => void persist("transport_diagnostic", { diagnostic }),
    onError: (error) => {
      if (stopRequested && streamExhausted) {
        void persist("terminal_transport_closed", { message: safeError(error) });
      } else {
        fail(error);
      }
    },
    onMedia: acceptMedia,
    onState: (value) => {
      status(`Realtime session: ${value}`);
      void persist("transport_state", { state: value });
    },
  });
  session.send({
    aspect_ratio: config.aspectRatio,
    image_url: config.imageUrl,
    memory: config.memory,
    prompt: openingPrompt,
    prompt_version: promptVersion,
    protocol_version: 1,
    resolution: config.resolution,
    seed: config.seed,
    type: "configure",
  });
  session.ready.then(
    (ready) => void persist("transport_ready", { sessionId: ready.session.sessionId }),
    (error) => fail(error),
  );
  return { state: session.state };
}

async function updatePrompt(prompt, source = "terminal") {
  const value = String(prompt).trim();
  if (!value || value.length > 50_000) throw new Error("updated prompt must contain 1 to 50000 characters");
  if (!session || stopRequested) throw new Error("director session is not accepting prompt updates");
  promptVersion += 1;
  session.send({ prompt: value, prompt_version: promptVersion, type: "prompt" });
  await persist("prompt_sent", { prompt: value, promptVersion, source });
  return { promptVersion };
}

async function requestStop(reason = "duration_reached") {
  if (stopRequested) return;
  stopRequested = true;
  await persist("stop_sent", { reason });
  session?.send({ type: "stop" });
  drainTimer = setTimeout(() => void finalize("drain_timeout"), DRAIN_TIMEOUT_MS);
}

window.directorCapture = {
  start,
  updatePrompt,
  requestStop,
  whenDone: () => done,
  whenRecording: () => recordingReady,
};
