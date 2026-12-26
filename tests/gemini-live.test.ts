import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BOARD_MEMBERS, DEMO_BOARD_IDS, DEMO_QUESTION } from "../site/lib/board-data";
import {
  identifyAdviser,
  liveTokenRequest,
  parseLiveRequest,
  parseReadout,
} from "../site/lib/live-board";
import { decodePcmBase64, encodePcmBase64 } from "../site/lib/live-session";
import { requestLimiter } from "../site/lib/meeting-request";

const brief = {
  action: "connect",
  members: DEMO_BOARD_IDS,
  question: DEMO_QUESTION,
  context: "",
  transcript: [{ kind: "human", speaker: "You", text: "Our budget is fixed." }],
};

describe("Gemini board discussions", () => {
  it("binds one session to the selected board, agenda and recent minutes", () => {
    const token = liveTokenRequest(parseLiveRequest({ ...brief, model: "unrelated" }));
    const setup = token.bidiGenerateContentSetup;
    expect(token.uses).toBe(1);
    expect(setup.model).toBe("models/gemini-4-live");
    const prompt = setup.systemInstruction.parts[0].text;
    expect(prompt).toContain(DEMO_QUESTION);
    expect(prompt).toContain("Our budget is fixed.");
    expect(prompt).toContain("Lulu Cheng Meservey");
    expect(prompt).not.toContain("Rick Rubin");
  });

  it("rejects unknown, duplicate and undersized boards", () => {
    for (const members of [
      [...DEMO_BOARD_IDS, "unknown"],
      [...DEMO_BOARD_IDS, DEMO_BOARD_IDS[0]],
      DEMO_BOARD_IDS.slice(1),
    ]) {
      expect(() => parseLiveRequest({ ...brief, members })).toThrow();
    }
  });

  it("assigns only selected speakers and keeps unrecognized remarks intact", () => {
    const board = BOARD_MEMBERS.slice(0, 3);
    expect(identifyAdviser("Lulu Cheng Meservey: Explain it.", board)).toEqual({
      speaker: "Lulu Cheng Meservey",
      memberId: "lulu-cheng-meservey",
      text: "Explain it.",
    });
    for (const text of ["Rick Rubin: Simplify.", "Daniel has a point."]) {
      expect(identifyAdviser(text, board)).toEqual({ speaker: "Board", text });
    }
  });

  it("rejects partial executive summaries", () => {
    expect(() => parseReadout('{"headline":"Move forward"}')).toThrow();
  });
});

it.each([44100, 48000])("converts one second at %i Hz to 16 kHz mono PCM without frame drift", (sampleRate) => {
  const samples: number[] = [];
  const processor = readFileSync(new URL("../site/public/board-mic.js", import.meta.url), "utf8");
  class AudioWorkletProcessor {
    port = { postMessage(chunk: Int16Array) { samples.push(...chunk); } };
  }
  runInNewContext(processor, {
    sampleRate,
    AudioWorkletProcessor,
    registerProcessor(_name: string, Mic: new () => { process(inputs: Float32Array[][]): boolean }) {
      const mic = new Mic();
      const audio = new Float32Array(sampleRate).fill(0.5);
      for (let i = 0; i < sampleRate; i += 128) mic.process([[audio.subarray(i, i + 128)]]);
    },
  });
  expect(samples).toHaveLength(16000);
  expect(new Set(samples)).toEqual(new Set([16384]));
});

it("stops the AudioWorklet processor on a stop message so muted toggles do not leak", () => {
  const samples: number[] = [];
  let resultAfterStop: boolean | undefined;
  const processor = readFileSync(new URL("../site/public/board-mic.js", import.meta.url), "utf8");
  class AudioWorkletProcessor {
    port: {
      onmessage: ((event: { data: unknown }) => void) | null;
      postMessage: (chunk: Int16Array) => void;
    } = {
      onmessage: null,
      postMessage(chunk: Int16Array) {
        samples.push(...chunk);
      },
    };
  }
  runInNewContext(processor, {
    sampleRate: 48000,
    AudioWorkletProcessor,
    registerProcessor(
      _name: string,
      Mic: new () => {
        port: { onmessage: ((event: { data: unknown }) => void) | null };
        process(inputs: Float32Array[][]): boolean;
      },
    ) {
      const mic = new Mic();
      const frame = new Float32Array(128).fill(0.5);
      expect(mic.process([[frame]])).toBe(true);
      mic.port.onmessage?.({ data: { type: "stop" } });
      resultAfterStop = mic.process([[frame]]);
    },
  });
  expect(resultAfterStop).toBe(false);
  expect(samples).toHaveLength(0);
});

describe("PCM base64 audio codecs", () => {
  it("round-trips Int16Array subarrays without losing byteOffset bounds", () => {
    const backing = new Int16Array([999, -32768, -1, 0, 1, 16384, 32767, -999]);
    const view = backing.subarray(1, 7);
    const encoded = encodePcmBase64(view);
    const decoded = decodePcmBase64(encoded);
    expect(Array.from(decoded)).toEqual([-32768, -1, 0, 1, 16384, 32767]);
  });

  it("ignores a trailing odd byte when decoding base64 PCM", () => {
    const encoded = btoa(String.fromCharCode(0x34, 0x12, 0xff));
    const decoded = decodePcmBase64(encoded);
    expect(Array.from(decoded)).toEqual([0x1234]);
  });
});

describe("requestLimiter", () => {
  afterEach(() => vi.useRealTimers());

  it("admits new clients after sweeping expired buckets instead of returning false 429s", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-12T00:00:00Z"));
    const limited = requestLimiter(2);
    for (let i = 0; i < 2005; i += 1) {
      const req = new Request("https://boardmeet.ing/api/board-turn", {
        headers: { "cf-connecting-ip": `10.0.${Math.floor(i / 256)}.${i % 256}` },
      });
      if (i < 2000) expect(limited(req)).toBe(false);
      else expect(limited(req)).toBe(true);
    }

    vi.advanceTimersByTime(61_000);
    const fresh = new Request("https://boardmeet.ing/api/board-turn", {
      headers: { "cf-connecting-ip": "192.0.2.99" },
    });
    expect(limited(fresh)).toBe(false);
    expect(limited(fresh)).toBe(false);
    expect(limited(fresh)).toBe(true);
  });
});
