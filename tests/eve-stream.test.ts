import { describe, expect, it, vi } from "vitest";
import { openEveStream } from "../site/lib/eve-stream";

const signal = new AbortController().signal;

describe("Eve stream activation", () => {
  it("retries the accepted-session activation window", async () => {
    const wait = vi.fn(async () => undefined);
    const ready = new Response('{"type":"session.started"}\n');
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("not active", { status: 409 }))
      .mockResolvedValueOnce(ready);

    await expect(
      openEveStream(
        "https://eve.example/eve/v1/session/session-id/stream",
        { signal },
        { fetcher, wait },
      ),
    ).resolves.toBe(ready);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledWith(250, signal);
  });

  it("does not retry a non-transient authorization failure", async () => {
    const wait = vi.fn(async () => undefined);
    const denied = new Response("denied", { status: 401 });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(denied);

    await expect(
      openEveStream(
        "https://eve.example/eve/v1/session/session-id/stream",
        { signal },
        { fetcher, wait },
      ),
    ).resolves.toBe(denied);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(wait).not.toHaveBeenCalled();
  });
});
