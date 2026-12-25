// Keep the fractional sample position across render quanta, including on 44.1 kHz devices.
class BoardMicrophone extends AudioWorkletProcessor {
  buffer = new Int16Array(640);
  offset = 0;
  phase = 0;
  sum = 0;
  count = 0;
  stopped = false;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      if (data === 'stop' || data?.type === 'stop') {
        this.stopped = true;
      }
    };
  }

  process(inputs) {
    if (this.stopped) return false;
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.buffer[this.offset++] = Math.max(
        -32768,
        Math.min(32767, (this.sum / this.count) * 32768),
      );
      this.sum = this.count = 0;
      if (this.offset === this.buffer.length) {
        this.port.postMessage(this.buffer);
        this.offset = 0;
      }
    }
    return true;
  }
}

registerProcessor('board-mic', BoardMicrophone);
