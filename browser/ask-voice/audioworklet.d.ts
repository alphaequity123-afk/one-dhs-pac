// The few names an AudioWorklet module can use (AudioWorkletGlobalScope). TypeScript ships no library for this scope,
// and the page's DOM is not available inside it, so only what the two processors use is declared here.

/** The sample rate of the audio context that loaded the module. */
declare var sampleRate: number;

interface WorkletMessageEvent {
  readonly data: unknown;
}

/** The processor's end of the channel to its AudioWorkletNode on the page. */
interface WorkletMessagePort {
  postMessage(message: unknown, transfer?: ArrayBuffer[]): void;
  onmessage: ((event: WorkletMessageEvent) => void) | null;
}

declare class AudioWorkletProcessor {
  readonly port: WorkletMessagePort;
  constructor();
}

/** inputs[input][channel] and outputs[output][channel] hold one render quantum of samples. */
interface AudioWorkletProcessorImplementation extends AudioWorkletProcessor {
  process(inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean;
}

declare function registerProcessor(name: string, processorCtor: new () => AudioWorkletProcessorImplementation): void;
