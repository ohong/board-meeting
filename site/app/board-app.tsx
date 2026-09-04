'use client';

/* oxlint-disable next/no-img-element -- These bundled, fixed-ratio POC portraits intentionally avoid a Next-specific image pipeline in the default Sites stack. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cable,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Search,
  Share2,
  Users,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RoomMeetingScreen } from '@/app/room-meeting';
import {
  BOARD_MEMBERS,
  DEMO_BOARD_IDS,
  DEMO_CONTEXT,
  DEMO_QUESTION,
  type BoardMember,
  findMember,
} from '@/lib/board-data';
import {
  requestBoardTurn,
  type BoardReadout,
  type ClosingComment,
} from '@/lib/board-runtime';
import {
  registerBoardMeetingTools,
  type BoardMeetingPhase,
  type BoardMeetingToolAdapter,
} from '@/lib/webmcp';

type TranscriptMessage = {
  id: string;
  kind: 'board' | 'human' | 'guest' | 'secretary' | 'system';
  speaker: string;
  text: string;
  memberId?: string;
};

type WebMcpStatus = 'checking' | 'ready' | 'unavailable' | 'error';
type RuntimeStatus = 'idle' | 'thinking' | 'live' | 'finalizing' | 'error';

const INVITATION =
  'You are invited to the active board meeting on this page. Use its Site tools to inspect the meeting, join using the name you know yourself by, share any relevant context you already have, ask Daniel Ek one focused question about whether that evidence changes his view, and request a synthesis of the discussion. After I end the meeting, retrieve the final readout.';

function messageId() {
  return `message-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function summaryMarkdown(
  question: string,
  board: BoardMember[],
  readout: BoardReadout,
  closingComments: ClosingComment[],
) {
  const lines = (items: string[]) =>
    items.map((item) => `- ${item}`).join('\n');
  return [
    '# Board meeting readout',
    '',
    `**Agenda:** ${question}`,
    `**Board:** ${board.map((member) => member.name).join(', ')}`,
    '',
    '## Recommendation',
    readout.recommendation,
    '',
    '## What the board agreed on',
    lines(readout.agreement),
    '',
    '## Options considered',
    lines(readout.options),
    '',
    '## Tensions to preserve',
    lines(readout.tensions),
    '',
    '## Important assumptions',
    lines(readout.assumptions),
    '',
    '## Open questions',
    lines(readout.openQuestions),
    '',
    '## Next actions',
    lines(readout.nextActions),
    '',
    '## Closing views',
    closingComments
      .map(({ name, comment }) => `**${name}:** ${comment}`)
      .join('\n\n'),
  ].join('\n');
}

export function BoardApp() {
  const [phase, setPhase] = useState<BoardMeetingPhase>('select');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [question, setQuestion] = useState('');
  const [context, setContext] = useState('');
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [guest, setGuest] = useState<string | null>(null);
  const [pendingSpeaker, setPendingSpeaker] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [webMcpStatus, setWebMcpStatus] = useState<WebMcpStatus>('checking');
  const [actionStatus, setActionStatus] = useState('');
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus>('idle');
  const [readout, setReadout] = useState<BoardReadout | null>(null);
  const [closingComments, setClosingComments] = useState<ClosingComment[]>([]);

  const phaseRef = useRef(phase);
  const selectedRef = useRef(selected);
  const questionRef = useRef(question);
  const contextRef = useRef(context);
  const transcriptRef = useRef(transcript);
  const guestRef = useRef(guest);
  const timersRef = useRef<number[]>([]);
  const runtimeAbortRef = useRef<AbortController | null>(null);
  const openingPositionsRef = useRef<Record<string, string>>({});
  const openingsPendingRef = useRef(false);
  const pendingSpeakerRef = useRef<string | null>(null);

  const selectedMembers = useMemo(
    () =>
      selected
        .map(findMember)
        .filter((member): member is BoardMember => Boolean(member)),
    [selected],
  );

  const filteredMembers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return BOARD_MEMBERS;
    return BOARD_MEMBERS.filter((member) =>
      `${member.name} ${member.bio} ${member.lens}`
        .toLowerCase()
        .includes(needle),
    );
  }, [query]);

  const setPhaseValue = useCallback((value: BoardMeetingPhase) => {
    phaseRef.current = value;
    setPhase(value);
  }, []);

  const setGuestValue = useCallback((value: string | null) => {
    guestRef.current = value;
    setGuest(value);
  }, []);

  const setPendingSpeakerValue = useCallback((value: string | null) => {
    pendingSpeakerRef.current = value;
    setPendingSpeaker(value);
  }, []);

  const replaceTranscript = useCallback((value: TranscriptMessage[]) => {
    transcriptRef.current = value;
    setTranscript(value);
  }, []);

  const appendMessage = useCallback(
    (message: Omit<TranscriptMessage, 'id'>) => {
      const next = [...transcriptRef.current, { ...message, id: messageId() }];
      replaceTranscript(next);
      return next.at(-1)!;
    },
    [replaceTranscript],
  );

  const clearTimers = useCallback(() => {
    for (const timer of timersRef.current) window.clearTimeout(timer);
    timersRef.current = [];
  }, []);

  const liveInput = useCallback(
    (capability: Parameters<typeof requestBoardTurn>[0]['capability']) => ({
      capability,
      briefing: {
        question: questionRef.current,
        context: contextRef.current,
      },
      transcript: transcriptRef.current.slice(-32).map((message) => ({
        speaker: message.speaker,
        kind: message.kind,
        text: message.text,
      })),
    }),
    [],
  );

  const selectedMemberForName = useCallback((value: string) => {
    const requested = normalizeName(value);
    return selectedRef.current
      .map(findMember)
      .find(
        (member) =>
          member &&
          [member.id, member.name, member.shortName]
            .map(normalizeName)
            .some(
              (name) =>
                name === requested ||
                name.includes(requested) ||
                requested.includes(name),
            ),
      );
  }, []);

  const joinMeeting = useCallback(
    (name: string) => {
      if (phaseRef.current !== 'meeting') {
        throw new Error('The guest seat opens only during an active meeting.');
      }
      if (guestRef.current && guestRef.current !== name) {
        throw new Error(
          `The guest seat is already occupied by ${guestRef.current}.`,
        );
      }
      const alreadyJoined = guestRef.current === name;
      if (!guestRef.current) {
        setGuestValue(name);
        appendMessage({
          kind: 'system',
          speaker: 'Boardroom',
          text: `${name} joined through WebMCP and can now address the room.`,
        });
      }
      return {
        status: alreadyJoined ? 'already_joined' : 'joined',
        participant: name,
      };
    },
    [appendMessage, setGuestValue],
  );

  const contributeToMeeting = useCallback(
    (text: string) => {
      if (phaseRef.current !== 'meeting') {
        throw new Error('Contributions require an active meeting.');
      }
      if (!guestRef.current) {
        throw new Error('Join the meeting before contributing.');
      }
      appendMessage({
        kind: 'guest',
        speaker: guestRef.current,
        text,
      });
      return { status: 'shared', contribution: text };
    },
    [appendMessage],
  );

  const addressBoardMember = useCallback(
    async (memberName: string, text: string) => {
      if (phaseRef.current !== 'meeting') {
        throw new Error(
          'Board members can be addressed only during an active meeting.',
        );
      }
      if (!guestRef.current) {
        throw new Error('Join the meeting before addressing a board member.');
      }
      if (openingsPendingRef.current) {
        throw new Error(
          'Wait for the independent opening positions before addressing a board member.',
        );
      }
      if (pendingSpeakerRef.current) {
        throw new Error(`${pendingSpeakerRef.current} already has the floor.`);
      }
      const member = selectedMemberForName(memberName);
      if (!member) {
        throw new Error(`${memberName} is not a member of this board.`);
      }

      appendMessage({
        kind: 'guest',
        speaker: guestRef.current,
        text: `To ${member.name}: ${text}`,
      });
      setPendingSpeakerValue(member.name);
      try {
        const result = await requestBoardTurn(
          {
            ...liveInput('answerDirect'),
            capability: 'answerDirect',
            memberId: member.id,
            prompt: text,
            openingPosition: openingPositionsRef.current[member.id],
          },
          runtimeAbortRef.current?.signal,
        );
        if (phaseRef.current !== 'meeting') {
          throw new Error(
            'The meeting ended before the board member could respond.',
          );
        }
        appendMessage({
          kind: 'board',
          speaker: member.name,
          memberId: member.id,
          text: result.text,
        });
        return {
          status: 'answered',
          member: member.name,
          response: result.text,
        };
      } finally {
        setPendingSpeakerValue(null);
      }
    },
    // oxlint-disable-next-line react/react-compiler -- WebMCP requires stable imperative callbacks across ordinary renders.
    [appendMessage, liveInput, selectedMemberForName, setPendingSpeakerValue],
  );

  const requestSynthesis = useCallback(async () => {
    if (phaseRef.current !== 'meeting') {
      throw new Error('A synthesis requires an active meeting.');
    }
    if (!guestRef.current) {
      throw new Error('Join the meeting before requesting a synthesis.');
    }
    if (openingsPendingRef.current) {
      throw new Error(
        'Wait for the independent opening positions before requesting a synthesis.',
      );
    }
    if (pendingSpeakerRef.current) {
      throw new Error(`${pendingSpeakerRef.current} already has the floor.`);
    }
    setPendingSpeakerValue('Secretary');
    try {
      const result = await requestBoardTurn(
        { ...liveInput('synthesis'), capability: 'synthesis' },
        runtimeAbortRef.current?.signal,
      );
      appendMessage({
        kind: 'secretary',
        speaker: 'Secretary',
        text: result.text,
      });
      return { status: 'added_to_transcript', synthesis: result.text };
    } finally {
      setPendingSpeakerValue(null);
    }
    // oxlint-disable-next-line react/react-compiler -- WebMCP requires stable imperative callbacks across ordinary renders.
  }, [appendMessage, liveInput, setPendingSpeakerValue]);

  const getReadout = useCallback(() => {
    if (phaseRef.current !== 'summary') {
      return {
        ready: false as const,
        message:
          'The final readout is not ready. The human chair must end the meeting first.',
      };
    }
    if (guestRef.current && readout) {
      setActionStatus(`Retrieved by ${guestRef.current}.`);
    }
    return readout
      ? { ready: true as const, readout }
      : {
          ready: false as const,
          message: 'The executive readout is still being prepared.',
        };
  }, [readout]);

  const inspectMeeting = useCallback(
    () => ({
      question: questionRef.current,
      context: contextRef.current,
      phase: phaseRef.current,
      board: selectedRef.current
        .map(findMember)
        .filter((member): member is BoardMember => Boolean(member))
        .map((member) => member.name),
      participants: [
        'Human chair',
        ...selectedRef.current
          .map(findMember)
          .filter((member): member is BoardMember => Boolean(member))
          .map((member) => member.name),
        ...(guestRef.current ? [guestRef.current] : []),
      ],
      transcript: transcriptRef.current.slice(-16).map((message) => ({
        speaker: message.speaker,
        text: message.text,
      })),
      readoutReady: phaseRef.current === 'summary',
    }),
    [],
  );

  const toolAdapter = useMemo<BoardMeetingToolAdapter>(
    () => ({
      inspect: inspectMeeting,
      join: joinMeeting,
      contribute: contributeToMeeting,
      address: addressBoardMember,
      requestSynthesis,
      getReadout,
    }),
    [
      addressBoardMember,
      contributeToMeeting,
      getReadout,
      inspectMeeting,
      joinMeeting,
      requestSynthesis,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    registerBoardMeetingTools(() => toolAdapter, controller.signal)
      .then((available) => setWebMcpStatus(available ? 'ready' : 'unavailable'))
      .catch((error: unknown) => {
        console.error('WebMCP tool registration failed', error);
        setWebMcpStatus('error');
      });
    return () => controller.abort();
  }, [toolAdapter]);

  useEffect(
    () => () => {
      clearTimers();
      runtimeAbortRef.current?.abort();
    },
    [clearTimers],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [phase]);

  function toggleMember(id: string) {
    setNotice('');
    const current = selectedRef.current;
    let next: string[];
    if (current.includes(id)) {
      next = current.filter((memberId) => memberId !== id);
    } else if (current.length === 6) {
      setNotice('A board can have up to six members.');
      return;
    } else {
      next = [...current, id];
    }
    selectedRef.current = next;
    setSelected(next);
  }

  function useDemoBoard() {
    selectedRef.current = DEMO_BOARD_IDS;
    setSelected(DEMO_BOARD_IDS);
    setNotice('');
  }

  function applyDemoBrief() {
    questionRef.current = DEMO_QUESTION;
    contextRef.current = DEMO_CONTEXT;
    setQuestion(DEMO_QUESTION);
    setContext(DEMO_CONTEXT);
  }

  function startMeeting() {
    const cleanQuestion = question.trim();
    if (!cleanQuestion || selectedRef.current.length < 3) return;
    questionRef.current = cleanQuestion;
    contextRef.current = context.trim();
    setQuestion(cleanQuestion);
    clearTimers();
    runtimeAbortRef.current?.abort();
    const controller = new AbortController();
    runtimeAbortRef.current = controller;
    openingPositionsRef.current = {};
    openingsPendingRef.current = true;
    setReadout(null);
    setClosingComments([]);
    setActionStatus('Hearing independent opening positions…');
    setRuntimeStatus('thinking');
    setGuestValue(null);
    setPhaseValue('meeting');
    const initial: TranscriptMessage[] = [
      {
        id: messageId(),
        kind: 'system',
        speaker: 'Boardroom',
        text: 'The chair opened the agenda. Independent opening positions are coming into the room.',
      },
    ];
    replaceTranscript(initial);

    const members = selectedRef.current
      .map(findMember)
      .filter((member): member is BoardMember => Boolean(member));

    void Promise.allSettled(
      members.map(async (member) => {
        const result = await requestBoardTurn(
          {
            ...liveInput('formOpeningPosition'),
            capability: 'formOpeningPosition',
            memberId: member.id,
          },
          controller.signal,
        );
        if (controller.signal.aborted || phaseRef.current !== 'meeting') return;
        openingPositionsRef.current[member.id] = result.text;
        appendMessage({
          kind: 'board',
          speaker: member.name,
          memberId: member.id,
          text: result.text,
        });
      }),
    ).then((results) => {
      if (controller.signal.aborted || phaseRef.current !== 'meeting') return;
      openingsPendingRef.current = false;
      const failures = results.filter(
        (result) => result.status === 'rejected',
      ).length;
      if (failures) {
        setRuntimeStatus('error');
        setActionStatus(
          `${failures} board ${failures === 1 ? 'member was' : 'members were'} unable to answer. You can still continue or start again.`,
        );
        return;
      }
      setRuntimeStatus('live');
      appendMessage({
        kind: 'system',
        speaker: 'Boardroom',
        text: 'Every independent position is now on the record. The discussion is open.',
      });
    });
  }

  async function sendHumanMessage() {
    const text = draft.trim();
    if (
      !text ||
      pendingSpeaker ||
      openingsPendingRef.current ||
      runtimeStatus === 'finalizing'
    ) {
      return;
    }
    appendMessage({ kind: 'human', speaker: 'You', text });
    setDraft('');

    const explicitlyAddressed = selectedMembers.find((member) =>
      text.toLowerCase().includes(member.shortName.toLowerCase()),
    );
    const boardTurns = transcriptRef.current.filter(
      (message) => message.kind === 'board',
    ).length;
    const member =
      explicitlyAddressed ??
      selectedMembers[boardTurns % selectedMembers.length];
    if (!member) return;
    setPendingSpeakerValue(member.name);
    try {
      const result = await requestBoardTurn(
        {
          ...liveInput(explicitlyAddressed ? 'answerDirect' : 'publicTurn'),
          capability: explicitlyAddressed ? 'answerDirect' : 'publicTurn',
          memberId: member.id,
          prompt: text,
          openingPosition: openingPositionsRef.current[member.id],
        },
        runtimeAbortRef.current?.signal,
      );
      appendMessage({
        kind: 'board',
        speaker: member.name,
        memberId: member.id,
        text: result.text,
      });
      setRuntimeStatus('live');
    } catch (error) {
      if (runtimeAbortRef.current?.signal.aborted) return;
      setRuntimeStatus('error');
      setActionStatus(
        error instanceof Error
          ? error.message
          : 'The board member could not answer.',
      );
    } finally {
      setPendingSpeakerValue(null);
    }
  }

  async function endMeeting() {
    if (runtimeStatus === 'finalizing') return;
    if (openingsPendingRef.current) {
      setActionStatus(
        'Wait for every independent opening position before ending the meeting.',
      );
      return;
    }
    if (pendingSpeaker) {
      setActionStatus(
        `Let ${pendingSpeaker} finish before ending the meeting.`,
      );
      return;
    }
    clearTimers();
    setRuntimeStatus('finalizing');
    setPendingSpeakerValue('Secretary');
    setActionStatus('Preparing closing views and the executive readout…');
    const controller = runtimeAbortRef.current ?? new AbortController();
    runtimeAbortRef.current = controller;

    try {
      const comments = await Promise.all(
        selectedMembers.map(async (member) => {
          const result = await requestBoardTurn(
            {
              ...liveInput('closingComment'),
              capability: 'closingComment',
              memberId: member.id,
              openingPosition: openingPositionsRef.current[member.id],
            },
            controller.signal,
          );
          return {
            memberId: member.id,
            name: member.name,
            comment: result.text,
          } satisfies ClosingComment;
        }),
      );
      const finalReadout = await requestBoardTurn(
        {
          ...liveInput('readout'),
          capability: 'readout',
          closingComments: comments,
        },
        controller.signal,
      );
      setClosingComments(comments);
      setReadout(finalReadout);
      setPhaseValue('summary');
      setRuntimeStatus('idle');
      setActionStatus('Readout ready.');
    } catch (error) {
      if (controller.signal.aborted) return;
      setRuntimeStatus('error');
      setActionStatus(
        error instanceof Error
          ? error.message
          : 'The board could not finish the readout. Please try again.',
      );
    } finally {
      setPendingSpeakerValue(null);
    }
  }

  function resetMeeting() {
    clearTimers();
    runtimeAbortRef.current?.abort();
    runtimeAbortRef.current = null;
    openingPositionsRef.current = {};
    openingsPendingRef.current = false;
    setPhaseValue('select');
    selectedRef.current = [];
    setSelected([]);
    questionRef.current = '';
    contextRef.current = '';
    setQuestion('');
    setContext('');
    replaceTranscript([]);
    setGuestValue(null);
    setDraft('');
    setNotice('');
    setActionStatus('');
    setRuntimeStatus('idle');
    setReadout(null);
    setClosingComments([]);
  }

  async function copyInvitation() {
    await navigator.clipboard.writeText(INVITATION);
    setActionStatus('Invitation copied.');
  }

  async function shareReadout() {
    if (!readout) return;
    const text = summaryMarkdown(
      questionRef.current,
      selectedMembers,
      readout,
      closingComments,
    );
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Board meeting readout', text });
        setActionStatus('Readout shared.');
      } else {
        await navigator.clipboard.writeText(text);
        setActionStatus('Readout copied to your clipboard.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      await navigator.clipboard.writeText(text);
      setActionStatus('Readout copied to your clipboard.');
    }
  }

  function downloadReadout() {
    if (!readout) return;
    const blob = new Blob(
      [
        summaryMarkdown(
          questionRef.current,
          selectedMembers,
          readout,
          closingComments,
        ),
      ],
      { type: 'text/markdown;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'board-meeting-readout.md';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setActionStatus('Markdown readout downloaded.');
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div
        className={
          phase === 'meeting'
            ? 'min-h-screen'
            : 'mx-auto grid min-h-screen max-w-[1680px] grid-cols-1 lg:grid-cols-[minmax(360px,30vw)_minmax(0,1fr)]'
        }
      >
        {phase !== 'meeting' ? (
          <BoardRail
            phase={phase}
            selectedMembers={selectedMembers}
            guest={guest}
            webMcpStatus={webMcpStatus}
            runtimeStatus={runtimeStatus}
          />
        ) : null}

        {phase === 'select' ? (
          <SelectionScreen
            query={query}
            setQuery={setQuery}
            members={filteredMembers}
            selected={selected}
            notice={notice}
            onToggle={toggleMember}
            onDemo={useDemoBoard}
            onContinue={() => setPhaseValue('brief')}
          />
        ) : null}

        {phase === 'brief' ? (
          <BriefScreen
            question={question}
            context={context}
            selectedMembers={selectedMembers}
            onQuestion={(value) => {
              questionRef.current = value;
              setQuestion(value);
            }}
            onContext={(value) => {
              contextRef.current = value;
              setContext(value);
            }}
            onDemo={applyDemoBrief}
            onBack={() => setPhaseValue('select')}
            onStart={startMeeting}
          />
        ) : null}

        {phase === 'meeting' ? (
          <RoomMeetingScreen
            question={question}
            selectedMembers={selectedMembers}
            transcript={transcript}
            guest={guest}
            pendingSpeaker={pendingSpeaker}
            guestThresholdVisible={inviteOpen}
            draft={draft}
            actionStatus={actionStatus}
            isOpening={runtimeStatus === 'thinking'}
            isEnding={runtimeStatus === 'finalizing'}
            onDraft={setDraft}
            onSend={() => void sendHumanMessage()}
            onInvite={() => setInviteOpen(true)}
            onEnd={() => void endMeeting()}
          />
        ) : null}

        {phase === 'summary' && readout ? (
          <SummaryScreen
            question={question}
            selectedMembers={selectedMembers}
            guest={guest}
            readout={readout}
            closingComments={closingComments}
            actionStatus={actionStatus}
            onShare={shareReadout}
            onDownload={downloadReadout}
            onReset={resetMeeting}
          />
        ) : null}
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="guest-pass max-h-[calc(100vh-2rem)] max-w-[min(28rem,calc(100%-2rem))] overflow-y-auto rounded-none border border-[#d7d0c4] p-6 shadow-[-24px_0_60px_rgb(0_0_0/28%)] sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex items-center gap-2 border-b border-[#d7d0c4] pb-3 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
              <Cable className="size-3.5 text-[#315edb]" />
              Guest pass · WebMCP
            </div>
            <DialogTitle className="font-serif text-3xl tracking-[-0.035em]">
              Bring your AI into the room
            </DialogTitle>
            <DialogDescription className="max-w-lg text-sm leading-6">
              A compatible agent can discover six WebMCP tools on this page,
              join one guest seat, add context, address a director, and retrieve
              the final readout.
            </DialogDescription>
          </DialogHeader>

          <div className="border border-[#d7d0c4] bg-[#f2eee6] p-4">
            <p className="eyebrow mb-2">Invitation prompt</p>
            <p className="text-sm leading-6 text-foreground/78">{INVITATION}</p>
          </div>

          <div>
            <Button
              variant="outline"
              className="h-11 w-full rounded-lg"
              onClick={copyInvitation}
            >
              <Copy className="size-4" />
              Copy invitation
            </Button>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            Paste the invitation into a compatible agent. It can inspect this
            page, decide whether it has useful context, and participate through
            the same actions you see in the room.
          </p>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function BoardRail({
  phase,
  selectedMembers,
  guest,
  webMcpStatus,
  runtimeStatus,
}: {
  phase: BoardMeetingPhase;
  selectedMembers: BoardMember[];
  guest: string | null;
  webMcpStatus: WebMcpStatus;
  runtimeStatus: RuntimeStatus;
}) {
  const webMcpCopy = {
    checking: 'Checking WebMCP',
    ready: 'WebMCP ready',
    unavailable: 'WebMCP preview mode',
    error: 'WebMCP unavailable',
  }[webMcpStatus];
  const heading = {
    select: 'Who do you want in the room?',
    brief: 'Your board is assembled.',
    meeting: 'The room is in session.',
    summary: 'The room has adjourned.',
  }[phase];
  const description = {
    select:
      'Choose three to six independent minds. A useful board disagrees before it converges.',
    brief:
      'Put one consequential decision on the table and give the room the context it needs.',
    meeting: 'The agenda stays visible while every voice enters the record.',
    summary:
      'The argument has been turned into a recommendation, open questions, and next actions.',
  }[phase];

  return (
    <aside className="board-rail flex flex-col border-b border-white/10 px-5 py-5 text-white lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0 lg:px-8 lg:py-7">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center border border-[#a88952]/55 font-serif text-lg">
            B
          </div>
          <div>
            <span className="block text-[0.78rem] font-semibold uppercase tracking-[0.18em]">
              The Board
            </span>
            <span className="mt-0.5 block font-mono text-[0.58rem] text-white/38">
              A decision room for one
            </span>
          </div>
        </div>
        <span className="border border-white/15 px-2.5 py-1 font-mono text-[0.62rem] text-white/55">
          PROOF 01
        </span>
      </div>

      <div className="mt-9 hidden lg:block">
        <p className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-[#a88952]">
          {phase === 'summary' ? 'The readout' : 'The room'}
        </p>
        <h2 className="mt-3 max-w-sm font-serif text-[2.55rem] leading-[0.98] tracking-[-0.04em]">
          {heading}
        </h2>
        <p className="mt-4 max-w-sm text-sm leading-6 text-white/52">
          {description}
        </p>

        <MiniBoardTable members={selectedMembers} guest={guest} />

        <div className="mt-6 border-t border-white/10 pt-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-white/38">
              Nameplates
            </p>
            <span className="font-mono text-[0.62rem] text-white/38">
              {selectedMembers.length}/6
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
            {selectedMembers.length ? (
              selectedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex min-w-0 items-center gap-2.5"
                >
                  <img
                    src={member.image}
                    alt=""
                    className="size-8 shrink-0 bg-white/10 object-cover object-top grayscale"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">
                      {member.name}
                    </p>
                    <p className="truncate font-mono text-[0.55rem] text-white/38">
                      {member.lens.split(',')[0]}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="col-span-2 max-w-[17rem] font-mono text-[0.65rem] leading-5 text-white/38">
                The empty room will take shape as you seat advisers.
              </p>
            )}
            {guest ? (
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center border border-[#7c9cff]/55 text-[#9eb3ff]">
                  <Cable className="size-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{guest}</p>
                  <p className="font-mono text-[0.55rem] text-[#9eb3ff]">
                    Guest · WebMCP
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-auto hidden border-t border-white/10 pt-5 lg:block">
        <div className="flex items-center gap-2 text-xs text-white/60">
          <span
            className={`size-2 rounded-full ${webMcpStatus === 'ready' ? 'bg-emerald-400' : 'bg-white/30'}`}
          />
          {webMcpCopy}
        </div>
        <p className="mt-3 text-xs leading-5 text-white/38">
          {runtimeStatus === 'error'
            ? 'Live agent connection needs attention.'
            : 'Live board · Vercel Eve · GPT-5.6 Luna.'}
        </p>
      </div>
    </aside>
  );
}

function MiniBoardTable({
  members,
  guest,
}: {
  members: BoardMember[];
  guest: string | null;
}) {
  const positions = [
    { left: '26%', top: '15%' },
    { left: '50%', top: '7%' },
    { left: '74%', top: '15%' },
    { left: '16%', top: '49%' },
    { left: '84%', top: '49%' },
    { left: '70%', top: '76%' },
  ];

  return (
    <div className="mini-board-table relative mt-7 h-56 border border-white/10 bg-[#0d0e0c]">
      <div className="mini-board-oval" aria-hidden="true" />
      {positions.map((position, index) => {
        const member = members[index];
        return (
          <span
            key={member?.id ?? `empty-seat-${index}`}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={position}
          >
            {member ? (
              <img
                src={member.image}
                alt=""
                className="size-9 border border-[#f2eee6]/25 bg-[#171916] object-cover object-top grayscale shadow-[0_5px_12px_rgb(0_0_0/45%)]"
              />
            ) : (
              <span className="block size-7 rounded-full border border-dashed border-white/20" />
            )}
          </span>
        );
      })}
      <span className="absolute bottom-[6%] left-1/2 z-10 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-[#e16e57] bg-[#242520] font-serif text-xs">
        Y
      </span>
      {guest ? (
        <span className="absolute right-[7%] bottom-[7%] z-10 grid size-8 place-items-center border border-[#7c9cff] bg-[#171916] font-mono text-[0.58rem] text-[#b8c7ff]">
          AI
        </span>
      ) : null}
      <span className="absolute bottom-3 left-4 font-mono text-[0.52rem] uppercase tracking-[0.12em] text-white/24">
        Live seating plan
      </span>
    </div>
  );
}

function SelectionScreen({
  query,
  setQuery,
  members,
  selected,
  notice,
  onToggle,
  onDemo,
  onContinue,
}: {
  query: string;
  setQuery: (value: string) => void;
  members: BoardMember[];
  selected: string[];
  notice: string;
  onToggle: (id: string) => void;
  onDemo: () => void;
  onContinue: () => void;
}) {
  return (
    <section className="min-w-0 px-5 py-7 sm:px-8 lg:px-11 lg:py-10 xl:px-14">
      <header className="flex flex-col gap-5 border-b border-border pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">Adviser library · Assemble the room</p>
          <h1 className="mt-3 font-serif text-[clamp(2.6rem,5vw,4.8rem)] leading-[0.94] tracking-[-0.045em]">
            Choose your board.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            Pick advisers who will disagree usefully. Each seat brings a
            distinct point of view to one shared conversation.
          </p>
        </div>
        <Button
          variant="outline"
          size="lg"
          onClick={onDemo}
          className="h-11 self-start rounded-lg px-4 sm:self-auto"
        >
          <Users className="size-4" />
          Use demo board
        </Button>
      </header>

      <div className="sticky top-0 z-20 -mx-2 flex flex-col gap-3 bg-background/94 px-2 py-5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div className="relative block w-full sm:max-w-sm">
          <label htmlFor="board-search" className="sr-only">
            Search board members
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="board-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a founder, investor, or operator"
            className="h-11 rounded-lg border-border bg-card pl-10 text-base shadow-none"
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p
              className="whitespace-nowrap text-sm font-medium"
              aria-live="polite"
            >
              <span className="tabular-nums">{selected.length}</span> of 3–6
              selected
            </p>
            {notice ? (
              <output className="block max-w-48 text-xs text-muted-foreground">
                {notice}
              </output>
            ) : null}
          </div>
          <Button
            disabled={selected.length < 3}
            onClick={onContinue}
            className="rounded-lg bg-foreground px-4 text-background"
          >
            Brief the board
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
        {members.map((member) => {
          const isSelected = selected.includes(member.id);
          return (
            <article key={member.id} className="group min-w-0">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onToggle(member.id)}
                className="block w-full text-left outline-none"
              >
                <div
                  className={`relative aspect-[4/4.5] overflow-hidden border bg-muted transition ${
                    isSelected
                      ? 'border-foreground ring-2 ring-foreground ring-offset-2 ring-offset-background'
                      : 'border-border group-hover:border-foreground/45'
                  }`}
                >
                  <img
                    src={member.image}
                    alt={`Portrait of ${member.name}`}
                    className="h-full w-full object-cover object-top grayscale transition duration-500 group-hover:scale-[1.015]"
                  />
                  <span
                    className={`absolute top-3 right-3 grid size-8 place-items-center border shadow-sm backdrop-blur transition ${
                      isSelected
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-black/10 bg-white/90 text-transparent'
                    }`}
                  >
                    <Check className="size-4" />
                    <span className="sr-only">
                      {isSelected ? 'Selected' : 'Not selected'}
                    </span>
                  </span>
                  <span className="absolute right-3 bottom-3 bg-black/72 px-3 py-1.5 font-mono text-[0.62rem] font-semibold tracking-wide text-white backdrop-blur">
                    {member.lens.split(',')[0]}
                  </span>
                </div>
                <div className="mt-4 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold tracking-[-0.01em]">
                      {member.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground">
                      {member.bio}
                    </p>
                  </div>
                  <span
                    className={`mt-1 size-2.5 shrink-0 rounded-full ${isSelected ? 'bg-[var(--signal)]' : 'bg-border'}`}
                  />
                </div>
              </button>
              <a
                href={member.source}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Senra interview <ExternalLink className="size-3" />
              </a>
            </article>
          );
        })}
      </div>

      <p className="mt-10 border-t pt-5 text-xs leading-5 text-muted-foreground">
        Portraits and biographies are sourced from the linked Senra interviews
        for this proof of concept.
      </p>
    </section>
  );
}

function BriefScreen({
  question,
  context,
  selectedMembers,
  onQuestion,
  onContext,
  onDemo,
  onBack,
  onStart,
}: {
  question: string;
  context: string;
  selectedMembers: BoardMember[];
  onQuestion: (value: string) => void;
  onContext: (value: string) => void;
  onDemo: () => void;
  onBack: () => void;
  onStart: () => void;
}) {
  return (
    <section className="min-w-0 px-5 py-7 sm:px-8 lg:px-12 lg:py-10 xl:px-16">
      <div className="mx-auto max-w-5xl">
        <Button
          variant="ghost"
          onClick={onBack}
          className="-ml-3 rounded-lg text-muted-foreground"
        >
          <ArrowLeft className="size-4" /> Back to board
        </Button>
        <header className="mt-7 max-w-3xl">
          <p className="eyebrow">Agenda folio · Set the decision</p>
          <h1 className="mt-3 font-serif text-[clamp(2.7rem,5vw,5rem)] leading-[0.95] tracking-[-0.045em]">
            What decision is on the table?
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Give the board one crisp question and the context they need.
            Uncertainty is useful; vagueness is not.
          </p>
        </header>

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="border bg-card p-6 shadow-[0_12px_30px_rgb(50_43_35/5%)]">
            <label htmlFor="decision-question" className="eyebrow">
              Decision question
            </label>
            <Textarea
              id="decision-question"
              value={question}
              onChange={(event) => onQuestion(event.target.value)}
              placeholder="Should we…?"
              maxLength={500}
              className="mt-4 min-h-44 resize-none border-0 bg-transparent p-0 font-serif text-2xl leading-9 shadow-none focus-visible:ring-0 md:text-2xl"
            />
            <span className="mt-3 block text-right text-xs tabular-nums text-muted-foreground">
              {question.length}/500
            </span>
          </div>

          <div className="border bg-card p-6 shadow-[0_12px_30px_rgb(50_43_35/5%)]">
            <label htmlFor="decision-context" className="eyebrow">
              What the board should know
            </label>
            <Textarea
              id="decision-context"
              value={context}
              onChange={(event) => onContext(event.target.value)}
              placeholder="Metrics, constraints, prior attempts, and what makes this hard…"
              maxLength={3_000}
              className="mt-4 min-h-44 resize-none border-0 bg-transparent p-0 text-base leading-7 shadow-none focus-visible:ring-0"
            />
            <span className="mt-3 block text-right text-xs tabular-nums text-muted-foreground">
              {context.length}/3,000
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 border-y bg-muted/30 px-1 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {selectedMembers.map((member) => (
                <img
                  key={member.id}
                  src={member.image}
                  alt=""
                  className="size-9 rounded-full border-2 border-background object-cover object-top grayscale"
                />
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {selectedMembers.length} independent opening positions
            </p>
          </div>
          <Button
            variant="ghost"
            onClick={onDemo}
            className="self-start rounded-lg sm:self-auto"
          >
            Load sample decision
          </Button>
        </div>

        <div className="mt-8 flex justify-end">
          <Button
            size="lg"
            disabled={!question.trim()}
            onClick={onStart}
            className="h-12 rounded-lg bg-[var(--signal)] px-6 text-white hover:bg-[var(--signal-strong)]"
          >
            Start the meeting <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}

function SummaryScreen({
  question,
  selectedMembers,
  guest,
  readout,
  closingComments,
  actionStatus,
  onShare,
  onDownload,
  onReset,
}: {
  question: string;
  selectedMembers: BoardMember[];
  guest: string | null;
  readout: BoardReadout;
  closingComments: ClosingComment[];
  actionStatus: string;
  onShare: () => void;
  onDownload: () => void;
  onReset: () => void;
}) {
  return (
    <section className="min-w-0 px-5 py-7 sm:px-8 lg:px-12 lg:py-10 xl:px-16">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-col gap-6 border-b pb-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-emerald-600" />
              <p className="eyebrow">Meeting complete · Executive readout</p>
            </div>
            <h1 className="mt-4 font-serif text-[clamp(2.6rem,5vw,4.7rem)] leading-[0.96] tracking-[-0.045em]">
              {readout.headline}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              {question}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" onClick={onShare} className="rounded-lg">
              <Share2 className="size-4" /> Share
            </Button>
            <Button
              variant="outline"
              onClick={onDownload}
              className="rounded-lg"
            >
              <Download className="size-4" /> Download
            </Button>
          </div>
        </header>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <article className="bg-foreground p-6 text-background sm:p-8">
            <p className="eyebrow text-white/48">Recommendation</p>
            <p className="mt-5 font-serif text-2xl leading-9 tracking-[-0.025em] sm:text-3xl sm:leading-10">
              {readout.recommendation}
            </p>
            <div className="mt-8 flex items-center gap-3 border-t border-white/10 pt-5">
              <div className="flex -space-x-2">
                {selectedMembers.slice(0, 5).map((member) => (
                  <img
                    key={member.id}
                    src={member.image}
                    alt=""
                    className="size-9 rounded-full border-2 border-foreground object-cover object-top grayscale"
                  />
                ))}
              </div>
              <p className="text-xs text-white/50">
                Synthesized from {selectedMembers.length} board positions
                {guest ? ` + ${guest}` : ''}
              </p>
            </div>
          </article>

          <ReadoutSection
            number="01"
            title="What the board agreed on"
            items={readout.agreement}
            className="bg-card"
          />
          <ReadoutSection
            number="02"
            title="Tensions to preserve"
            items={readout.tensions}
            className="bg-[color:var(--signal)]/[0.055]"
          />
          <ReadoutSection
            number="03"
            title="Options considered"
            items={readout.options}
            className="bg-card"
          />
          <ReadoutSection
            number="04"
            title="Important assumptions"
            items={readout.assumptions}
            className="bg-[color:var(--signal)]/[0.035]"
          />
          <ReadoutSection
            number="05"
            title="Open questions"
            items={readout.openQuestions}
            className="bg-card"
          />
        </div>

        <article className="mt-5 border bg-card p-6 sm:p-8">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="eyebrow">06 · Next 30 days</p>
              <h2 className="mt-2 font-serif text-3xl tracking-[-0.035em]">
                Turn the debate into evidence.
              </h2>
            </div>
            <span className="hidden border px-3 py-1 font-mono text-xs text-muted-foreground sm:inline">
              {readout.nextActions.length} actions
            </span>
          </div>
          <ol className="mt-7 grid gap-3 md:grid-cols-3">
            {readout.nextActions.map((action, index) => (
              <li
                key={action}
                className="border-t border-border bg-muted/35 p-4"
              >
                <span className="text-xs font-semibold tabular-nums text-[var(--signal)]">
                  0{index + 1}
                </span>
                <p className="mt-2 text-sm leading-6">{action}</p>
              </li>
            ))}
          </ol>
        </article>

        <article className="mt-5 border bg-card p-6 sm:p-8">
          <p className="eyebrow">07 · Closing views</p>
          <div className="mt-5 divide-y">
            {closingComments.map((closing) => {
              const member = findMember(closing.memberId);
              return (
                <div
                  key={closing.memberId}
                  className="grid gap-3 py-5 first:pt-0 last:pb-0 sm:grid-cols-[180px_1fr]"
                >
                  <div className="flex items-center gap-3">
                    {member ? (
                      <img
                        src={member.image}
                        alt=""
                        className="size-10 rounded-full object-cover object-top grayscale"
                      />
                    ) : null}
                    <p className="text-sm font-semibold">{closing.name}</p>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {closing.comment}
                  </p>
                </div>
              );
            })}
          </div>
        </article>

        <footer className="mt-8 flex flex-col gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">{actionStatus}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Ephemeral POC · no meeting data is stored.
            </p>
          </div>
          <Button
            onClick={onReset}
            className="self-start rounded-lg bg-foreground text-background sm:self-auto"
          >
            <MessageCircle className="size-4" /> Start another meeting
          </Button>
        </footer>
      </div>
    </section>
  );
}

function ReadoutSection({
  number,
  title,
  items,
  className,
}: {
  number: string;
  title: string;
  items: string[];
  className: string;
}) {
  return (
    <article className={`border p-6 ${className}`}>
      <p className="eyebrow">{number}</p>
      <h2 className="mt-2 font-serif text-2xl tracking-[-0.03em]">{title}</h2>
      <ul className="mt-5 space-y-4">
        {items.map((item) => (
          <li
            key={item}
            className="flex gap-3 text-sm leading-6 text-muted-foreground"
          >
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--signal)]" />
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}
