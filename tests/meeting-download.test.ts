import { describe, expect, it } from "vitest";
import { minutesFile } from "../site/lib/meeting-download";
import type { Message } from "../site/lib/live-session";

describe("meeting minutes", () => {
  it("keeps the first objection beyond the readout’s 32-entry context window", async () => {
    const questions = Array.from({ length: 31 }, (_, i) => `Question ${i + 1}`);
    const file = minutesFile([
      { kind: "board", speaker: "Board", text: "Don’t cut off referrals." },
      ...questions.map((text) => ({ kind: "human" as const, speaker: "You", text })),
      { kind: "secretary", speaker: "Secretary", text: "Run a pilot." },
    ]);

    expect(file.name).toBe("board-meeting-minutes.txt");
    expect(file.type).toBe("text/plain;charset=utf-8");
    expect((await file.text()).split("\n\n")).toEqual([
      "Board: Don’t cut off referrals.",
      ...questions.map((question) => `You: ${question}`),
      "Secretary: Run a pilot.",
    ]);
  });

  it("saves only speaker labels and verbatim text, including system and guest entries", async () => {
    const longTurn = "試".repeat(2_001) + "\nMontréal → 東京";
    const transcript: Message[] = [
      { id: "1", kind: "system", speaker: "Boardroom", text: "The discussion is open." },
      { id: "2", kind: "guest", speaker: "Zoë", text: "Keep both groups." },
      { id: "3", kind: "board", memberId: "internal", speaker: "Board", text: longTurn },
    ];

    expect(await minutesFile(transcript).text()).toBe(
      `Boardroom: The discussion is open.\n\nZoë: Keep both groups.\n\nBoard: ${longTurn}`,
    );
  });
});
