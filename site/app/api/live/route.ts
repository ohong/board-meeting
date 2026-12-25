import { env } from 'cloudflare:workers';
import { BodyLimitExceededError, readJsonBody } from '@/lib/read-json-body';
import { jsonError, requestLimiter } from '@/lib/meeting-request';
import {
  liveTokenRequest,
  parseLiveRequest,
  parseReadout,
  readoutRequest,
} from '@/lib/live-board';

const limited = requestLimiter(8);
const headers = { 'cache-control': 'no-store' };

function apiKey() {
  return (env as { GEMINI_API_KEY?: string }).GEMINI_API_KEY?.trim();
}

export function GET() {
  const bindings = env as {
    EVE_BACKEND_URL?: string;
    BOARDROOM_EVE_PASSWORD?: string;
  };
  return Response.json(
    {
      available: Boolean(apiKey()),
      text: Boolean(
        bindings.EVE_BACKEND_URL && bindings.BOARDROOM_EVE_PASSWORD,
      ),
    },
    { headers },
  );
}

export async function POST(request: Request) {
  if (
    request.headers.get('origin') !== new URL(request.url).origin ||
    !request.headers.get('content-type')?.startsWith('application/json')
  ) {
    return jsonError('Start a discussion from the boardroom.', 403);
  }
  const key = apiKey();
  if (!key) return jsonError('Gemini Live is not configured.', 503);
  if (limited(request))
    return jsonError('Please wait a minute before reconnecting.', 429);
  let input;
  try {
    input = parseLiveRequest(await readJsonBody(request, 96000));
  } catch (error) {
    return jsonError(
      'Check your board selection and briefing.',
      error instanceof BodyLimitExceededError ? 413 : 400,
    );
  }
  const connect = input.action === 'connect';
  const path = connect
    ? 'auth_tokens'
    : 'models/gemini-3.8-flash:generateContent';
  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/' + path,
      {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify(
          connect ? liveTokenRequest(input) : readoutRequest(input),
        ),
        signal: AbortSignal.any([
          request.signal,
          AbortSignal.timeout(connect ? 12000 : 45000),
        ]),
      },
    );
    if (response.status === 429) {
      await response.body?.cancel().catch(() => undefined);
      return jsonError('Gemini is busy. Try again in a minute.', 429);
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error('Provider unavailable');
    }
    const data = (await response.json()) as {
      name?: string;
      candidates?: { content: { parts: { text: string }[] } }[];
    };
    if (connect && data.name)
      return Response.json({ token: data.name }, { headers });
    if (!connect)
      return Response.json(
        {
          readout: parseReadout(
            data.candidates?.[0].content.parts.at(-1)?.text ?? '',
          ),
        },
        { headers },
      );
  } catch {
    return jsonError(
      connect
        ? 'Could not start Gemini Live. Try again.'
        : 'Could not prepare the readout. Your minutes are still here.',
      502,
    );
  }
  return jsonError('Gemini returned no session.', 502);
}
