export type BoardRuntimeCapability =
  | 'formOpeningPosition'
  | 'publicTurn'
  | 'answerDirect'
  | 'closingComment'
  | 'synthesis'
  | 'readout';

export type RuntimeTranscriptEntry = {
  speaker: string;
  kind: 'board' | 'human' | 'guest' | 'secretary' | 'system';
  text: string;
};

export type ClosingComment = {
  memberId: string;
  name: string;
  comment: string;
};

export type BoardReadout = {
  headline: string;
  recommendation: string;
  divided: boolean;
  agreement: string[];
  tensions: string[];
  options: string[];
  assumptions: string[];
  openQuestions: string[];
  nextActions: string[];
};

export type BoardRuntimeRequest = {
  capability: BoardRuntimeCapability;
  memberId?: string;
  briefing: {
    question: string;
    context: string;
  };
  transcript: RuntimeTranscriptEntry[];
  prompt?: string;
  openingPosition?: string;
  closingComments?: ClosingComment[];
};

type TextResult = { text: string };

export type BoardRuntimeResult<T extends BoardRuntimeCapability> =
  T extends 'readout' ? BoardReadout : TextResult;

export async function requestBoardTurn<T extends BoardRuntimeCapability>(
  input: BoardRuntimeRequest & { capability: T },
  signal?: AbortSignal,
): Promise<BoardRuntimeResult<T>> {
  const response = await fetch('/api/board-turn', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
    cache: 'no-store',
    signal,
  });
  const payload = (await response.json().catch(() => null)) as
    | { ok: true; result: BoardRuntimeResult<T> }
    | { ok: false; error: string }
    | null;

  if (!response.ok || !payload?.ok) {
    throw new Error(
      payload && 'error' in payload
        ? payload.error
        : 'The boardroom could not reach its live agents.',
    );
  }

  return payload.result;
}
