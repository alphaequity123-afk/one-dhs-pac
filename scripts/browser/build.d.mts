export type BrowserSource = { source: string; output: string };
export function browserSources(base?: string): BrowserSource[];
export function browserAreas(base?: string): string[];
export function compileSource(text: string, file: string): string;
export function compileBrowser(options?: { check?: boolean; base?: string }): number;
export function prepareDomLibrary(base?: string): string;
export function typecheckBrowser(base?: string): string[];
