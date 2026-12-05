// Narrow staging prototype: the only Cloud origins permitted to call each application's Railway service.
// Each application accepts only its own Cloud front ends; the other application's are refused.
export const DHS_CLOUD_ORIGINS = ["https://dhs.peopleaccessculture.com", "https://one-dhs-pac-rust-7c6egz2m3q-uc.a.run.app"] as const;
export const DSD_CLOUD_ORIGINS = ["https://dsd.peopleaccessculture.com", "https://one-dsd-pac-rust-7c6egz2m3q-uc.a.run.app"] as const;
export const DHS_GENERATION_ORIGIN = "https://web-production-50d04b26.up.railway.app";
export const DSD_GENERATION_ORIGIN = "https://dsd-web-production-3080eb48.up.railway.app";
const CLOUD_ORIGINS: Record<string, readonly string[]> = { dhs: DHS_CLOUD_ORIGINS, dsd: DSD_CLOUD_ORIGINS };
const GENERATION_ORIGIN: Record<string, string> = { dhs: DHS_GENERATION_ORIGIN, dsd: DSD_GENERATION_ORIGIN };
export function isCloudOrigin(origin: string | null, unit: string): boolean { return !!origin && (CLOUD_ORIGINS[unit] ?? []).some(allowed => allowed === origin); }
export function generationEndpoint(origin: string, unit: string): string { return `${isCloudOrigin(origin, unit) ? GENERATION_ORIGIN[unit] : ""}/api/culture-navigator/generate`; }
