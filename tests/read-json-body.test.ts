import { describe, expect, it } from "vitest";
import {
  BodyLimitExceededError,
  readJsonBody,
} from "../site/lib/read-json-body";

function post(body: BodyInit) {
  return new Request("https://boardroom.example/api/board-turn", {
    method: "POST",
    body,
  });
}

describe("bounded JSON request bodies", () => {
  it("parses a request without relying on Content-Length", async () => {
    const request = post(JSON.stringify({ question: "What should we do?" }));
    expect(request.headers.has("content-length")).toBe(false);
    await expect(readJsonBody(request, 1_024)).resolves.toEqual({
      question: "What should we do?",
    });
  });

  it("rejects the bytes actually read when a size header is absent", async () => {
    const request = post(JSON.stringify({ context: "x".repeat(1_024) }));
    await expect(readJsonBody(request, 128)).rejects.toBeInstanceOf(
      BodyLimitExceededError,
    );
  });
});
