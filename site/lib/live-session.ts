import type { BoardMember } from './board-data';
import type { BoardReadout, RuntimeTranscriptEntry } from './board-runtime';
import { identifyAdviser, LIVE_MODEL } from './live-board';

export type Message = RuntimeTranscriptEntry & {
  id: string;
  memberId?: string;
};
export type VoiceState = {
  connection: 'connecting' | 'ready' | 'disconnected';
  microphone: 'off' | 'requesting' | 'on';
  speaker?: string;
  error?: string;
};

type Brief = {
  members: string[];
  question: string;
  context: string;
  transcript: RuntimeTranscriptEntry[];
};
type ServerEvent = {
  setupComplete?: object;
  serverContent?: {
    interrupted?: boolean;
    turnComplete?: boolean;
    inputTranscription?: { text?: string; finished?: boolean };
    outputTranscription?: { text?: string };
    modelTurn?: {
      parts?: { inlineData?: { mimeType: string; data: string } }[];
    };
  };
};

export async function liveRequest<T extends 'connect' | 'readout'>(
  action: T,
  brief: Brief,
  signal: AbortSignal,
) {
  const response = await fetch('/api/live', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal,
    body: JSON.stringify({
      ...brief,
      action,
      transcript: brief.transcript
        .slice(-32)
        .map(({ speaker, kind, text }) => ({
          speaker,
          kind,
          text: text.slice(0, 2000),
        })),
    }),
  });
  const data = (await response.json()) as {
    error?: string;
    token?: string;
    readout?: BoardReadout;
  };
  const result = action === 'connect' ? data.token : data.readout;
  if (!response.ok || !result)
    throw new Error(data.error ?? 'Gemini is unavailable. Please try again.');
  return result as T extends 'connect' ? string : BoardReadout;
}

export function encodePcmBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodePcmBase64(data: string): Int16Array {
  const binary = atob(data);
  const byteLength = binary.length & ~1;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export class LiveSession {
  private state: VoiceState = { connection: 'connecting', microphone: 'off' };
  private readonly controller = new AbortController();
  private readonly decoder = new TextDecoder();
  private socket?: WebSocket;
  private audio?: AudioContext;
  private mic?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private processor?: AudioWorkletNode;
  private moduleLoaded = false;
  private readonly playing = new Set<AudioBufferSourceNode>();
  private playAt = 0;
  private input?: Message;
  private output = '';
  private outputId = crypto.randomUUID();
  private timeout?: number;

  constructor(
    private members: BoardMember[],
    private changed: (state: VoiceState) => void,
    private record: (message: Message) => void,
  ) {}

  private update(next: Partial<VoiceState>) {
    let hasChange = false;
    for (const key of Object.keys(next) as Array<keyof VoiceState>) {
      if (this.state[key] !== next[key]) {
        hasChange = true;
        break;
      }
    }
    if (!hasChange) return;
    this.state = { ...this.state, ...next };
    this.changed(this.state);
  }

  async connect(brief: Brief) {
    const shouldOpen = !brief.transcript.length;
    this.changed(this.state);
    this.timeout = window.setTimeout(
      () => this.close('Connection timed out. Please reconnect.'),
      20000,
    );
    try {
      this.audio = new AudioContext();
      await this.audio.resume();
      const token = await liveRequest('connect', brief, this.controller.signal);
      if (this.controller.signal.aborted) return;
      const url = new URL(
        'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained',
      );
      url.searchParams.set('access_token', token);
      const socket = (this.socket = new WebSocket(url));
      socket.binaryType = 'arraybuffer';
      socket.onopen = () =>
        socket.send(JSON.stringify({ setup: { model: LIVE_MODEL } }));
      socket.onclose = () =>
        this.close(
          'Voice session ended. Reconnect to continue with the recent minutes.',
        );
      socket.onerror = () =>
        this.close('Gemini Live could not connect. Try again.');
      socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
        if (this.controller.signal.aborted) return;
        try {
          const event = JSON.parse(
            typeof data === 'string' ? data : this.decoder.decode(data),
          ) as ServerEvent;
          if (event.setupComplete) {
            window.clearTimeout(this.timeout);
            this.update({ connection: 'ready' });
            if (shouldOpen)
              this.send(
                'Open with one short recommendation from the first adviser, then pause for the chair.',
              );
          }
          if (event.serverContent) this.receive(event.serverContent);
        } catch {
          this.close('Audio playback failed. Please reconnect.');
        }
      };
    } catch (error) {
      this.close(
        error instanceof Error ? error.message : 'Could not start audio.',
      );
    }
  }

  send(text: string) {
    if (
      this.state.connection !== 'ready' ||
      this.socket?.readyState !== WebSocket.OPEN
    )
      return false;
    this.interrupt();
    this.socket.send(JSON.stringify({ realtimeInput: { text } }));
    return true;
  }

  private receive(content: NonNullable<ServerEvent['serverContent']>) {
    if (content.interrupted) this.interrupt();
    const input = content.inputTranscription;
    if (input?.text) {
      this.input = {
        id: this.input?.id ?? crypto.randomUUID(),
        kind: 'human',
        speaker: 'You',
        text: (this.input?.text ?? '') + input.text,
      };
      if (this.input.text.trim()) this.record(this.input);
    }
    if (input?.finished) this.input = undefined;
    const delta = content.outputTranscription?.text;
    if (delta) {
      this.output += delta;
      const adviser = identifyAdviser(this.output, this.members);
      if (adviser.text.trim())
        this.record({ id: this.outputId, kind: 'board', ...adviser });
      this.update({ speaker: adviser.speaker });
    }
    for (const part of content.modelTurn?.parts ?? []) {
      if (part.inlineData?.mimeType.startsWith('audio/pcm'))
        this.play(part.inlineData.data);
    }
    if (content.turnComplete) {
      this.output = '';
      this.outputId = crypto.randomUUID();
      this.input = undefined;
      if (!this.playing.size) this.update({ speaker: undefined });
    }
  }

  private play(data: string) {
    const ctx = this.audio;
    if (!ctx) return;
    const pcm = decodePcmBase64(data);
    if (!pcm.length) return;
    const buffer = ctx.createBuffer(1, pcm.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    this.playing.add(source);
    source.onended = () => {
      source.disconnect();
      if (this.playing.delete(source) && !this.playing.size && !this.output)
        this.update({ speaker: undefined });
    };
    this.playAt = Math.max(this.playAt, ctx.currentTime);
    source.start(this.playAt);
    this.playAt += buffer.duration;
  }

  private interrupt() {
    for (const source of this.playing) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Source may have already finished playback.
      }
      source.disconnect();
    }
    this.playing.clear();
    this.playAt = 0;
    this.output = '';
    this.outputId = crypto.randomUUID();
    this.update({ speaker: undefined });
  }

  async toggleMic() {
    if (this.mic) {
      this.stopMic();
      this.socket?.send(
        JSON.stringify({ realtimeInput: { audioStreamEnd: true } }),
      );
      this.update({ microphone: 'off' });
      return;
    }
    const audio = this.audio;
    if (
      !audio ||
      this.state.connection !== 'ready' ||
      this.state.microphone === 'requesting'
    )
      return;
    this.update({ microphone: 'requesting', error: undefined });
    try {
      await audio.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      if (this.controller.signal.aborted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.mic = stream;
      if (!this.moduleLoaded) {
        await audio.audioWorklet.addModule('/board-mic.js');
        if (this.controller.signal.aborted) return;
        this.moduleLoaded = true;
      }
      this.processor = new AudioWorkletNode(audio, 'board-mic', {
        numberOfOutputs: 0,
      });
      this.source = audio.createMediaStreamSource(stream);
      this.processor.port.onmessage = ({ data }: MessageEvent<Int16Array>) => {
        if (this.mic !== stream || this.socket?.readyState !== WebSocket.OPEN)
          return;
        if (this.socket.bufferedAmount > 64000) {
          this.close('Connection too slow for audio. Please reconnect.');
          return;
        }
        const chunk = encodePcmBase64(data);
        this.socket.send(
          JSON.stringify({
            realtimeInput: {
              audio: { data: chunk, mimeType: 'audio/pcm;rate=16000' },
            },
          }),
        );
      };
      stream.getAudioTracks()[0].onended = () => {
        if (this.mic === stream) void this.toggleMic();
      };
      this.source.connect(this.processor);
      this.update({ microphone: 'on' });
    } catch {
      this.stopMic();
      if (!this.controller.signal.aborted)
        this.update({
          microphone: 'off',
          error:
            'Microphone unavailable. Allow microphone access or type your question.',
        });
    }
  }

  private stopMic() {
    const tracks = this.mic?.getTracks() ?? [];
    for (const track of tracks) {
      track.onended = null;
      track.stop();
    }
    this.mic = undefined;
    this.source?.disconnect();
    this.source = undefined;
    if (this.processor) {
      this.processor.port.onmessage = null;
      try {
        this.processor.port.postMessage({ type: 'stop' });
      } catch {
        // Port may already be closed.
      }
      this.processor.port.close();
      this.processor.disconnect();
      this.processor = undefined;
    }
  }

  close(error?: string) {
    if (this.controller.signal.aborted) return;
    this.controller.abort();
    window.clearTimeout(this.timeout);
    this.stopMic();
    this.interrupt();
    if (this.socket) {
      this.socket.onopen = null;
      this.socket.onclose = null;
      this.socket.onerror = null;
      this.socket.onmessage = null;
      this.socket.close();
      this.socket = undefined;
    }
    const audio = this.audio;
    this.audio = undefined;
    void audio?.close();
    this.update({ connection: 'disconnected', microphone: 'off', error });
  }
}
