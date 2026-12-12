import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { BOARD_MEMBERS, DEMO_BOARD_IDS, DEMO_QUESTION } from "../site/lib/board-data";
import {
  identifyAdviser,
  liveTokenRequest,
  parseLiveRequest,
  parseReadout,
} from "../site/lib/live-board";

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
