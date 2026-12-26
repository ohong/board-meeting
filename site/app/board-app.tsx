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
import { Wordmark } from '@/app/wordmark';
import { RoomMeetingScreen } from '@/app/room-meeting';
import { downloadFile, minutesFile } from '@/lib/meeting-download';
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

import {
  LiveSession,
  liveRequest,
  type VoiceState,
  type Message as TranscriptMessage,
} from '@/lib/live-session';

type WebMcpStatus = 'checking' | 'ready' | 'unavailable' | 'error';
type RuntimeStatus = 'idle' | 'thinking' | 'live' | 'finalizing' | 'error';

type PreviousMeeting = {
  question: string;
  context: string;
  guest: string | null;
  transcript: TranscriptMessage[];
};

const QUESTION_LIMIT = 500;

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
    ...(closingComments.length ? ['## Closing views'] : []),
    closingComments
      .map(({ name, comment }) => `**${name}:** ${comment}`)
      .join('\n\n'),
  ].join('\n');
}

export function BoardApp({
  sample,
  adviser,
}: {
  sample: boolean;
  adviser?: string;
}) {
  const [voice, setVoice] = useState<VoiceState | null>(null);
  const sessionRef = useRef<LiveSession | null>(null);
  const [availability, setAvailability] = useState({
    available: false,
    text: false,
  });
  const [phase, setPhase] = useState<BoardMeetingPhase>(
    sample ? 'brief' : 'select',
  );
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>(
    sample ? DEMO_BOARD_IDS : adviser ? [adviser] : [],
  );
  const [question, setQuestion] = useState(sample ? DEMO_QUESTION : '');
  const [context, setContext] = useState(sample ? DEMO_CONTEXT : '');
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
  const [previousMeeting, setPreviousMeeting] =
    useState<PreviousMeeting | null>(null);

  const phaseRef = useRef(phase);
  const selectedRef = useRef(selected);
  const questionRef = useRef(question);
  const contextRef = useRef(context);
  const transcriptRef = useRef(transcript);
  const guestRef = useRef(guest);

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
      `${member.name} ${member.shortName} ${member.bio} ${member.lens}`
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

  function voiceBrief() {
    return {
      members: selectedRef.current,
      question: questionRef.current,
      context: contextRef.current,
      transcript: transcriptRef.current,
    };
  }

  function connectVoice() {
    sessionRef.current?.close();
    setActionStatus('');
    const session = new LiveSession(selectedMembers, setVoice, (message) => {
      const current = transcriptRef.current;
      const index = current.findIndex((row) => row.id === message.id);
      replaceTranscript(
        index < 0 ? [...current, message] : current.with(index, message),
      );
    });
    sessionRef.current = session;
    void session.connect(voiceBrief());
  }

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
      if (sessionRef.current)
        throw new Error('Guest agents can join text meetings only.');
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

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/live', { signal: controller.signal })
      .then(
        (response) =>
          response.json() as Promise<{ available: boolean; text: boolean }>,
      )
      .then(setAvailability)
      .catch(() => {
        if (!controller.signal.aborted)
          setAvailability({ available: false, text: false });
      });
    function close() {
      sessionRef.current?.close();
      runtimeAbortRef.current?.abort();
    }
    window.addEventListener('pagehide', close);
    return () => {
      controller.abort();
      window.removeEventListener('pagehide', close);
      close();
    };
  }, []);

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
    setQuery('');
    setNotice('');
  }

  function setBrief(question: string, context: string) {
    questionRef.current = question;
    contextRef.current = context;
    setQuestion(question);
    setContext(context);
  }

  function discussWithBoard(nextQuestion: string) {
    setPreviousMeeting({ question, context, guest, transcript });
    setBrief(nextQuestion, '');
    replaceTranscript([]);
    setGuestValue(null);
    setPhaseValue('brief');
  }

  function leaveBrief() {
    if (!previousMeeting) {
      setPhaseValue('select');
      return;
    }
    setBrief(previousMeeting.question, previousMeeting.context);
    replaceTranscript(previousMeeting.transcript);
    setGuestValue(previousMeeting.guest);
    setPreviousMeeting(null);
    setPhaseValue('summary');
  }

  function startMeeting(useVoice: boolean) {
    const cleanQuestion = question.trim();
    if (
      !cleanQuestion ||
      question.length > QUESTION_LIMIT ||
      selectedRef.current.length < 3
    ) {
      return;
    }
    setBrief(cleanQuestion, context.trim());

    clearDiscussion();
    const controller = new AbortController();
    runtimeAbortRef.current = controller;
    setPhaseValue('meeting');
    if (useVoice) {
      setRuntimeStatus('live');
      connectVoice();
      return;
    }
    openingsPendingRef.current = true;
    setActionStatus('Hearing independent opening positions…');
    setRuntimeStatus('thinking');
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
      setActionStatus('');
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
    if (sessionRef.current && !sessionRef.current.send(text)) return;
    appendMessage({ kind: 'human', speaker: 'You', text });
    setDraft('');
    if (sessionRef.current) return;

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
    sessionRef.current?.close();
    setRuntimeStatus('finalizing');
    setPendingSpeakerValue('Secretary');
    setActionStatus('Preparing the executive readout…');
    const controller = runtimeAbortRef.current ?? new AbortController();
    runtimeAbortRef.current = controller;

    try {
      if (sessionRef.current) {
        const result = await liveRequest(
          'readout',
          voiceBrief(),
          controller.signal,
        );
        setReadout(result);
        setPhaseValue('summary');
        setRuntimeStatus('idle');
        setActionStatus('Readout ready.');
        return;
      }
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

  function clearDiscussion() {
    sessionRef.current?.close();
    sessionRef.current = null;
    setVoice(null);
    runtimeAbortRef.current?.abort();
    runtimeAbortRef.current = null;
    openingPositionsRef.current = {};
    openingsPendingRef.current = false;
    setPreviousMeeting(null);
    replaceTranscript([]);
    setGuestValue(null);
    setDraft('');
    setNotice('');
    setActionStatus('');
    setRuntimeStatus('idle');
    setReadout(null);
    setClosingComments([]);
  }

  function resetMeeting() {
    clearDiscussion();
    setQuery('');
    selectedRef.current = [];
    setSelected([]);
    setBrief('', '');
    setPhaseValue('select');
  }

  function backToBrief() {
    clearDiscussion();
    setPhaseValue('brief');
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

  const downloadMinutes = transcript.length
    ? () => downloadFile(minutesFile(transcript))
    : undefined;

  function downloadReadout() {
    if (!readout) return;
    const file = new File(
      [
        summaryMarkdown(
          questionRef.current,
          selectedMembers,
          readout,
          closingComments,
        ),
      ],
      'board-meeting-readout.md',
      { type: 'text/markdown;charset=utf-8' },
    );
    downloadFile(file);
    setActionStatus('Markdown readout downloaded.');
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      {phase !== 'meeting' && (
        <header className="masthead">
          <Wordmark />
          <span className="hidden text-sm text-muted-foreground sm:block">
            Your AI board of directors
          </span>
          {phase === 'select' && (
            <Button
              variant="outline"
              onClick={useDemoBoard}
              className="ml-auto h-10 rounded-sm bg-transparent px-4"
            >
              <Users />
              Use demo board
            </Button>
          )}
        </header>
      )}
      <div className={phase === 'meeting' ? '' : 'paper-layout'}>
        {phase !== 'meeting' && (
          <BoardRail
            phase={phase}
            selectedMembers={selectedMembers}
            onToggle={toggleMember}
            onContinue={() => setPhaseValue('brief')}
            guest={guest}
            notice={notice}
          />
        )}
        {phase === 'select' ? (
          <SelectionScreen
            query={query}
            setQuery={setQuery}
            members={filteredMembers}
            selected={selected}
            onToggle={toggleMember}
          />
        ) : null}

        {phase === 'brief' ? (
          <BriefScreen
            question={question}
            context={context}
            followUp={Boolean(previousMeeting)}
            selectedMembers={selectedMembers}
            onQuestion={(value) => setBrief(value, context)}
            onContext={(value) => setBrief(question, value)}
            onDemo={() => setBrief(DEMO_QUESTION, DEMO_CONTEXT)}
            onBack={leaveBrief}
            availability={availability}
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
            voice={voice}
            onMic={() => void sessionRef.current?.toggleMic()}
            onReconnect={connectVoice}
            onBack={backToBrief}
            onDraft={setDraft}
            onSend={() => void sendHumanMessage()}
            onInvite={() => setInviteOpen(true)}
            onDownloadMinutes={downloadMinutes}
            onEnd={() => void endMeeting()}
          />
        ) : null}

        {phase === 'summary' && readout ? (
          <SummaryScreen
            question={question}
            selectedMembers={selectedMembers}
            guest={guest}
            readout={readout}
            onDiscuss={discussWithBoard}
            closingComments={closingComments}
            actionStatus={actionStatus}
            onShare={shareReadout}
            onDownloadReadout={downloadReadout}
            onDownloadMinutes={downloadMinutes}
            onReset={resetMeeting}
          />
        ) : null}
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="guest-pass max-h-[calc(100vh-2rem)] max-w-[min(28rem,calc(100%-2rem))] overflow-y-auto rounded-none border border-[#d7d0c4] p-6 shadow-[-24px_0_60px_rgb(0_0_0/28%)] sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex items-center gap-2 border-b border-[#d7d0c4] pb-3 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
              <Cable className="size-3.5 text-[#315edb]" />
              Guest pass ·{' '}
              {webMcpStatus === 'ready' ? 'WebMCP ready' : 'WebMCP unavailable'}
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
  onToggle,
  onContinue,
  notice,
}: {
  phase: BoardMeetingPhase;
  selectedMembers: BoardMember[];
  guest: string | null;
  onToggle: (id: string) => void;
  onContinue: () => void;
  notice: string;
}) {
  const choosing = phase === 'select';
  const count = selectedMembers.length;
  return (
    <aside className={choosing ? 'roster' : 'roster roster-static'}>
      <div className="roster-title">
        <h2>Your board</h2>
        <span aria-live="polite">{count} / 6 seated</span>
      </div>
      <MiniBoardTable members={selectedMembers} guest={guest} />
      <div className="roster-list">
        {selectedMembers.map((member) => (
          <div className="roster-row" key={member.id}>
            <img src={member.image} alt="" />
            <div>
              <strong>{member.name}</strong>
              <p>{member.lens}</p>
            </div>
            {choosing && (
              <button
                type="button"
                aria-label={'Remove ' + member.name}
                onClick={() => onToggle(member.id)}
              >
                ×
              </button>
            )}
          </div>
        ))}
        {choosing && count < 3 && (
          <p className="seat-hint">
            {count
              ? 'Choose ' + (3 - count) + ' more to continue.'
              : 'Choose at least 3 advisers to begin.'}
          </p>
        )}
      </div>
      {choosing && (
        <>
          {notice && <output className="roster-notice">{notice}</output>}
          <Button
            disabled={count < 3}
            className="primary-action"
            onClick={onContinue}
          >
            Brief the board <ArrowRight />
          </Button>
        </>
      )}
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
    { left: '30%', top: '24%' },
    { left: '70%', top: '24%' },
    { left: '17%', top: '50%' },
    { left: '83%', top: '50%' },
    { left: '30%', top: '76%' },
    { left: '70%', top: '76%' },
  ];

  return (
    <div className="mini-board-table relative">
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
                className="size-10 rounded-full border border-[#f2eee6]/75 bg-[#171916] object-cover object-top grayscale shadow-[0_5px_12px_rgb(0_0_0/45%)]"
              />
            ) : (
              <span className="block size-8 rounded-full border border-dashed border-white/50 bg-[#24241f]" />
            )}
          </span>
        );
      })}
      <span className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 font-mono text-xs text-[#ddd3c1]">
        You
      </span>
      {guest ? (
        <span className="absolute right-[7%] bottom-[7%] z-10 grid size-8 place-items-center border border-[#7c9cff] bg-[#171916] font-mono text-[0.58rem] text-[#b8c7ff]">
          AI
        </span>
      ) : null}
    </div>
  );
}

function SelectionScreen({
  query,
  setQuery,
  members,
  selected,
  onToggle,
}: {
  query: string;
  setQuery: (value: string) => void;
  members: BoardMember[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <section className="library">
      <header className="catalog-heading">
        <h1>
          Assemble
          <br />
          your board<span>.</span>
        </h1>
        <p>
          Choose three to six AI advisers. Pick people who might disagree about
          the decision you face.
        </p>
      </header>
      <div className="search-strip">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            id="board-search"
            type="search"
            aria-label="Search advisers"
            placeholder="Search names or expertise"
            className="h-11 rounded-sm border-foreground/30 bg-transparent pl-10 text-base shadow-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <span className="eyebrow hidden sm:block">
          {members.length} {members.length === 1 ? 'adviser' : 'advisers'}
        </span>
      </div>
      {!members.length && (
        <div className="flex flex-wrap items-center gap-3 py-8">
          No advisers found.
          <Button variant="outline" onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      )}
      <div className="advisers">
        {members.map((member) => {
          const seated = selected.includes(member.id);
          return (
            <article key={member.id} className="adviser">
              <button
                aria-pressed={seated}
                onClick={() => onToggle(member.id)}
                aria-label={(seated ? 'Remove ' : 'Seat ') + member.name}
              >
                <span className="photo">
                  <img src={member.image} alt="" />
                  <span className="choose-mark" aria-hidden="true">
                    {seated ? <Check className="size-4" /> : '+'}
                  </span>
                </span>
                <strong>{member.name}</strong>
                <span className="lens">{member.lens}</span>
              </button>
              <a
                href={member.source}
                title={member.bio}
                target="_blank"
                rel="noreferrer"
                aria-label={member.name + ' interview'}
              >
                Senra interview <ExternalLink className="size-3" />
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function BriefScreen({
  question,
  context,
  followUp,
  selectedMembers,
  onQuestion,
  onContext,
  onDemo,
  onBack,
  availability,
  onStart,
}: {
  question: string;
  context: string;
  followUp: boolean;
  selectedMembers: BoardMember[];
  onQuestion: (value: string) => void;
  onContext: (value: string) => void;
  onDemo: () => void;
  onBack: () => void;
  availability: { available: boolean; text: boolean };
  onStart: (voice: boolean) => void;
}) {
  const tooLong = question.length > QUESTION_LIMIT;
  const canStart = Boolean(question.trim()) && !tooLong;

  return (
    <section className="min-w-0 py-6 lg:py-7">
      <div className="mx-auto max-w-5xl">
        <Button
          variant="ghost"
          onClick={onBack}
          className="-ml-3 rounded-lg text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          {followUp ? 'Back to readout' : 'Back to board'}
        </Button>
        <header className="mt-5 max-w-3xl">
          <h1 className="text-[clamp(2.35rem,3.9vw,4.5rem)] font-semibold leading-[1.02] tracking-[-0.055em] text-balance">
            What decision is on the table?
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-6 text-muted-foreground">
            {followUp
              ? 'Edit the question or add context. Starting a new meeting clears the last readout.'
              : 'Ask one question. Include the numbers, constraints or trade-offs that matter.'}
          </p>
        </header>

        <div className="mt-7 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="min-w-0 border bg-card p-6 shadow-[0_12px_30px_rgb(50_43_35/5%)]">
            <label htmlFor="decision-question" className="eyebrow">
              Decision question
            </label>
            <Textarea
              id="decision-question"
              value={question}
              onChange={(event) => onQuestion(event.target.value)}
              placeholder="Should we…?"
              maxLength={QUESTION_LIMIT}
              aria-invalid={tooLong}
              aria-describedby="question-length"
              className="mt-4 min-h-24 max-h-44 resize-y border-0 bg-transparent p-0 font-serif text-2xl leading-8 shadow-none focus-visible:ring-0 md:text-2xl"
            />
            <span
              id="question-length"
              className="mt-3 block text-right text-xs tabular-nums text-muted-foreground"
            >
              {tooLong && 'Shorten the question to start. '}
              {question.length}/{QUESTION_LIMIT}
            </span>
          </div>

          <div className="min-w-0 border bg-card p-6 shadow-[0_12px_30px_rgb(50_43_35/5%)]">
            <label htmlFor="decision-context" className="eyebrow">
              What the board should know
            </label>
            <Textarea
              id="decision-context"
              value={context}
              onChange={(event) => onContext(event.target.value)}
              placeholder="Metrics, constraints, prior attempts, and what makes this hard…"
              maxLength={3_000}
              className="mt-4 min-h-24 max-h-44 resize-y border-0 bg-transparent p-0 text-base leading-7 shadow-none focus-visible:ring-0"
            />
            <span className="mt-3 block text-right text-xs tabular-nums text-muted-foreground">
              {context.length}/3,000
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {selectedMembers.map((member) => (
                <img
                  key={member.id}
                  src={member.image}
                  alt={member.name}
                  className="size-9 rounded-full border-2 border-background object-cover object-top grayscale"
                />
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {selectedMembers.length} AI advisers
            </p>
          </div>
          {!followUp && (
            <Button variant="ghost" onClick={onDemo}>
              Load sample decision
            </Button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          {availability.text && (
            <Button
              size="lg"
              variant="outline"
              disabled={!canStart}
              onClick={() => onStart(false)}
              className="h-12 rounded-sm px-6"
            >
              Start text meeting
            </Button>
          )}
          {availability.available && (
            <Button
              size="lg"
              disabled={!canStart}
              onClick={() => onStart(true)}
              className="primary-action"
            >
              Start voice meeting <ArrowRight />
            </Button>
          )}
          {!availability.text && !availability.available && (
            <output>
              Meeting providers unavailable. Configure Gemini Live or Eve on the
              server.
            </output>
          )}
        </div>
        {availability.available && (
          <p className="mt-4 text-sm text-muted-foreground">
            Gemini Live uses one AI voice for the board. Your brief and
            conversation go to Google. Your microphone stays off until you turn
            it on.
          </p>
        )}
      </div>
    </section>
  );
}

function SummaryScreen({
  question,
  selectedMembers,
  guest,
  readout,
  onDiscuss,
  closingComments,
  actionStatus,
  onShare,
  onDownloadReadout,
  onDownloadMinutes,
  onReset,
}: {
  question: string;
  selectedMembers: BoardMember[];
  guest: string | null;
  readout: BoardReadout;
  onDiscuss: (question: string) => void;
  closingComments: ClosingComment[];
  actionStatus: string;
  onShare: () => void;
  onDownloadReadout: () => void;
  onDownloadMinutes?: () => void;
  onReset: () => void;
}) {
  return (
    <section className="min-w-0 py-6 lg:py-7">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-col gap-6 border-b pb-8 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 max-w-3xl wrap-anywhere">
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
          <div className="grid shrink-0 gap-2 sm:flex md:grid">
            <Button variant="outline" onClick={onShare}>
              <Share2 className="size-4" /> Share readout
            </Button>
            <Button variant="outline" onClick={onDownloadReadout}>
              <Download className="size-4" /> Download readout
            </Button>
            {onDownloadMinutes && (
              <Button variant="outline" onClick={onDownloadMinutes}>
                <Download className="size-4" /> Download minutes
              </Button>
            )}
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
                {closingComments.length
                  ? 'Independent board positions'
                  : 'Gemini Live discussion'}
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
            onDiscuss={onDiscuss}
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

        {closingComments.length > 0 && (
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
        )}

        <footer className="mt-8 flex flex-col gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">{actionStatus}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Download a copy before leaving this page.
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
  onDiscuss,
  className,
}: {
  number: string;
  title: string;
  items: string[];
  onDiscuss?: (question: string) => void;
  className: string;
}) {
  return (
    <article className={`border p-6 ${className}`}>
      <p className="eyebrow">{number}</p>
      <h2 className="mt-2 font-serif text-2xl tracking-[-0.03em]">{title}</h2>
      <ul className="mt-5 space-y-4">
        {items.map((item, index) => (
          <li
            key={index}
            className="flex gap-3 text-sm leading-6 text-muted-foreground"
          >
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--signal)]" />
            {onDiscuss && item.trim() ? (
              <div className="min-w-0 wrap-anywhere">
                <p id={`question-${index}`}>{item}</p>
                <Button
                  variant="link"
                  size="sm"
                  className="px-0 text-[var(--signal)]"
                  aria-describedby={`question-${index}`}
                  onClick={() => onDiscuss(item)}
                >
                  Discuss with this board <ArrowRight />
                </Button>
              </div>
            ) : (
              item
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
