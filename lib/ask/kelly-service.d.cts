export function configured(): boolean;
export function ready(signal: AbortSignal): Promise<boolean>;
export function speak(text: string, signal: AbortSignal): Promise<Response>;
