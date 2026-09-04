const RETRYABLE_STREAM_STATUSES = new Set([404, 409, 425, 500, 502, 503, 504]);
const MAX_STREAM_OPEN_ATTEMPTS = 12;
const INITIAL_RETRY_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 5_000;

type StreamDependencies = {
  fetcher?: typeof fetch;
  wait?: (milliseconds: number, signal: AbortSignal) => Promise<void>;
};

function abortableWait(milliseconds: number, signal: AbortSignal) {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timeout);
      reject(signal.reason);
    };
    const timeout = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function openEveStream(
  url: string,
  init: RequestInit & { signal: AbortSignal },
  dependencies: StreamDependencies = {},
) {
  const fetcher = dependencies.fetcher ?? fetch;
  const wait = dependencies.wait ?? abortableWait;
  let delay = INITIAL_RETRY_DELAY_MS;

  for (let attempt = 0; attempt < MAX_STREAM_OPEN_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await fetcher(url, { ...init, cache: 'no-store' });
    } catch (error) {
      if (init.signal.aborted || attempt === MAX_STREAM_OPEN_ATTEMPTS - 1) {
        throw error;
      }
      await wait(delay, init.signal);
      delay = Math.min(delay * 2, MAX_RETRY_DELAY_MS);
      continue;
    }

    if (response.ok || !RETRYABLE_STREAM_STATUSES.has(response.status)) {
      return response;
    }
    await response.body?.cancel().catch(() => undefined);
    if (attempt === MAX_STREAM_OPEN_ATTEMPTS - 1) return response;
    await wait(delay, init.signal);
    delay = Math.min(delay * 2, MAX_RETRY_DELAY_MS);
  }

  throw new Error('The Eve session stream was unavailable.');
}
