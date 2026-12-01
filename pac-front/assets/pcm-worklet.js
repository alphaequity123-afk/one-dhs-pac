// Real-time 16 kHz PCM16 AudioWorkletProcessor for Gemini Live BidiGenerateContent WebSocket
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const ch = input[0];
    // Downsample from AudioContext sampleRate (usually 48000) to 16000 Hz PCM16
    const ratio = sampleRate / 16000;
    for (let i = 0; i < ch.length; i += ratio) {
      const s = Math.max(-1, Math.min(1, ch[Math.floor(i)]));
      this._buffer.push(s < 0 ? s * 0x8000 : s * 0x7fff);
    }
    if (this._buffer.length >= 1600) {
      const pcm16 = new Int16Array(this._buffer.splice(0, 1600));
      this.port.postMessage(pcm16.buffer, [pcm16.buffer]);
    }
    return true;
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
