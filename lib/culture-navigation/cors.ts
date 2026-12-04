// Narrow staging prototype: these are the only Cloud origins permitted to call DSD Railway.
export const DSD_CLOUD_ORIGINS = ["https://dsd.peopleaccessculture.com", "https://one-dsd-pac-rust-7c6egz2m3q-uc.a.run.app"] as const;
export const DSD_GENERATION_ORIGIN = "https://dsd-web-production-3080eb48.up.railway.app";
export function isCloudOrigin(origin: string | null, unit: string): boolean { return unit === "dsd" && !!origin && DSD_CLOUD_ORIGINS.some(allowed => allowed === origin); }
export function generationEndpoint(origin: string, unit: string): string { return `${isCloudOrigin(origin, unit) ? DSD_GENERATION_ORIGIN : ""}/api/culture-navigator/generate`; }
