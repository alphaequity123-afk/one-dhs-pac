// Narrow staging prototype: these are the only Cloud origins permitted to call DHS Railway.
export const DHS_CLOUD_ORIGINS = ["https://dhs.peopleaccessculture.com", "https://one-dhs-pac-rust-7c6egz2m3q-uc.a.run.app"] as const;
export const DHS_GENERATION_ORIGIN = "https://web-production-50d04b26.up.railway.app";
export function isCloudOrigin(origin: string | null, unit: string): boolean { return unit === "dhs" && !!origin && DHS_CLOUD_ORIGINS.some(allowed => allowed === origin); }
export function generationEndpoint(origin: string, unit: string): string { return `${isCloudOrigin(origin, unit) ? DHS_GENERATION_ORIGIN : ""}/api/culture-navigator/generate`; }
