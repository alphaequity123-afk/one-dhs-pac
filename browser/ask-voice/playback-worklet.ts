/* Spoken Ask: plays queued 24 kHz speech; "clear" empties the queue at once when the person interrupts. */
interface PlaybackProcessor { queue: Float32Array[]; playing: boolean; }
class PlaybackProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.playing = false;
    this.port.onmessage = event => {
      if (event.data === "clear") { this.queue = []; this.report(false); }
      else if (event.data instanceof Float32Array) this.queue.push(event.data);
    };
  }
  report(playing: boolean) { if (playing !== this.playing) { this.playing = playing; this.port.postMessage(playing ? "playing" : "idle"); } }
  process(inputs: Float32Array[][], outputs: Float32Array[][]) {
    const channel = outputs[0][0];
    let i = 0;
    while (i < channel.length && this.queue.length) {
      const head = this.queue[0];
      const n = Math.min(channel.length - i, head.length);
      channel.set(head.subarray(0, n), i);
      i += n;
      if (n < head.length) this.queue[0] = head.subarray(n); else this.queue.shift();
    }
    channel.fill(0, i);
    this.report(this.queue.length > 0 || i > 0);
    return true;
  }
}
registerProcessor("ask-playback", PlaybackProcessor);
