import type {
  BoardRuntimeCapability,
  RuntimeTranscriptEntry,
} from './board-runtime';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function boundedText(
  value: unknown,
  name: string,
  maximumLength: number,
  allowEmpty = false,
) {
  if (typeof value !== 'string') throw new Error(`${name} must be text.`);
  const text = value.trim();
  if (!allowEmpty && text.length === 0) {
    throw new Error(`${name} cannot be empty.`);
  }
  if (text.length > maximumLength) {
    throw new Error(`${name} is too long.`);
  }
  return text;
}

export function parseTranscript(value: unknown): RuntimeTranscriptEntry[] {
  if (!Array.isArray(value) || value.length > 40) {
    throw new Error('transcript must contain no more than 40 entries.');
  }
  const allowedKinds = new Set([
    'board',
    'human',
    'guest',
    'secretary',
    'system',
  ]);
  return value.map((entry, index) => {
    if (!isRecord(entry) || !allowedKinds.has(String(entry.kind))) {
      throw new Error(`transcript[${index}] is invalid.`);
    }
    return {
      speaker: boundedText(entry.speaker, `transcript[${index}].speaker`, 80),
      kind: entry.kind as RuntimeTranscriptEntry['kind'],
      text: boundedText(entry.text, `transcript[${index}].text`, 2_000),
    };
  });
}

function clientId(request: Request) {
  return (
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

export function requestLimiter(limit: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (request: Request) => {
    const id = clientId(request);
    const now = Date.now();
    if (buckets.size >= 2000) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
      }
      if (buckets.size >= 2000 && !buckets.has(id)) return true;
    }
    const current = buckets.get(id);
    if (!current || current.resetAt <= now) {
      buckets.set(id, { count: 1, resetAt: now + 60_000 });
      return false;
    }
    current.count += 1;
    return current.count > limit;
  };
}

export function jsonError(error: string, status: number) {
  return Response.json(
    { ok: false, error },
    { status, headers: { 'cache-control': 'no-store' } },
  );
}

export function validateResult(
  capability: BoardRuntimeCapability,
  value: unknown,
) {
  if (!isRecord(value)) {
    throw new Error('The meeting returned an invalid structured result.');
  }
  if (capability !== 'readout') {
    const text = value.text;
    if (
      typeof text !== 'string' ||
      !text.trim() ||
      text.trimStart().startsWith('ERROR:')
    ) {
      throw new Error('The delegated board member did not complete the turn.');
    }
    return { text: text.trim() };
  }

  const arrayFields = [
    'agreement',
    'tensions',
    'options',
    'assumptions',
    'openQuestions',
    'nextActions',
  ] as const;
  if (
    typeof value.headline !== 'string' ||
    !value.headline.trim() ||
    value.headline.trimStart().startsWith('ERROR:') ||
    typeof value.recommendation !== 'string' ||
    !value.recommendation.trim() ||
    typeof value.divided !== 'boolean' ||
    arrayFields.some(
      (field) =>
        !Array.isArray(value[field]) ||
        value[field].some((item) => typeof item !== 'string'),
    )
  ) {
    throw new Error('The secretary did not complete the readout.');
  }
  return value;
}
