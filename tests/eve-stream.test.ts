import { describe, expect, it, vi } from "vitest";
import { openEveStream } from "../site/lib/eve-stream";
import { readEveResult } from "../site/lib/eve-result";

const signal = new AbortController().signal;

describe("Eve stream activation", () => {
  it.each([301, 302, 307, 308])("leaves HTTP %s redirects unfollowed and rejects the stream", async (status) => {
    const wait = vi.fn(async () => undefined);
    const redirected = new Response(null, {
      status,
      headers: { location: "https://unexpected.example/stream" },
    });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(redirected);
    const stream = await openEveStream(
      "https://eve.example/eve/v1/session/session-id/stream",
      { signal, redirect: "manual" },
      { fetcher, wait },
    );

    expect(fetcher).toHaveBeenCalledExactlyOnceWith(
      "https://eve.example/eve/v1/session/session-id/stream",
      { signal, redirect: "manual", cache: "no-store" },
    );
    expect(wait).not.toHaveBeenCalled();
    await expect(readEveResult(stream, "secretary")).rejects.toThrow("stream was unavailable");
  });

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
