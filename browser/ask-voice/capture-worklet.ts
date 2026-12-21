/* Spoken Ask: microphone audio resampled to 16 kHz, 16-bit PCM, sent about every 100 ms. */
interface CaptureProcessor { ratio: number; position: number; out: Int16Array; length: number; }
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.position = 0;
    this.out = new Int16Array(1600);
    this.length = 0;
  }
  process(inputs: Float32Array[][]) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) {
      while (this.position < channel.length) {
        const i = Math.floor(this.position), f = this.position - i;
        const a = channel[i], b = i + 1 < channel.length ? channel[i + 1] : a;
        const s = Math.max(-1, Math.min(1, a + (b - a) * f));
        this.out[this.length++] = s < 0 ? s * 0x8000 : s * 0x7fff;
        if (this.length === this.out.length) { this.port.postMessage(this.out.slice().buffer, []); this.length = 0; }
        this.position += this.ratio;
      }
      this.position -= channel.length;
    }
    return true;
  }
}
registerProcessor("ask-capture", CaptureProcessor);
