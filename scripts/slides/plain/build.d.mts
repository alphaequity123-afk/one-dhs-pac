/** The repository's root folder. */
export const root: string;
/** The canvas page's own rules, as the website's canvas page has them written in. */
export function canvasStyle(): string;
/** Builds the plain page into `out`, and answers `out`. */
export function buildPlain(out: string): Promise<string>;
/** Serves a built folder on a free port of this computer only. */
export function servePlain(out: string): Promise<{ url: string; stop(): Promise<void> }>;
