export class BodyLimitExceededError extends Error {}

export async function readJsonBody(request: Request, maximumBytes: number) {
  if (!request.body) throw new SyntaxError('The request body is empty.');

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytesRead = 0;
  let text = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      text += decoder.decode();
      break;
    }

    bytesRead += value.byteLength;
    if (bytesRead > maximumBytes) {
      await reader.cancel().catch(() => undefined);
      throw new BodyLimitExceededError('The request body is too large.');
    }
    text += decoder.decode(value, { stream: true });
  }

  return JSON.parse(text) as unknown;
}
