/**
 * One codebase serves two applications: One DHS (the agency) and One DSD (the Disability Services Division).
 * Each deployment sets PAC_UNIT; everything that names the application reads it from here.
 */
export type UnitId = "dhs" | "dsd";

export type Unit = {
  id: UnitId;
  /** Short name used in the banner, breadcrumbs and links: "One DHS". */
  short: string;
  /** Full application name: "One DHS People, Access and Culture". */
  name: string;
  /** The organization the application serves, for descriptions and Ask. */
  organization: string;
  /** Name of the observance calendar. */
  calendar: string;
  description: string;
};

const UNITS: Record<UnitId, Unit> = {
  dhs: {
    id: "dhs",
    short: "One DHS",
    name: "One DHS People, Access and Culture",
    organization: "the Minnesota Department of Human Services",
    calendar: "DHS Culture Calendar",
    description: "Learning, guidance and practical tools to support equity in the work of the Minnesota Department of Human Services.",
  },
  dsd: {
    id: "dsd",
    short: "One DSD",
    name: "One DSD People, Access and Culture",
    organization: "the Disability Services Division of the Minnesota Department of Human Services",
    calendar: "Culture Calendar",
    description: "Learning, guidance and tools for equity in the work and workplace of the Disability Services Division.",
  },
};

/** The build passes PAC_UNIT to the browser as NEXT_PUBLIC_PAC_UNIT (next.config.ts), so client components agree with the server. */
const configuredUnit = () => process.env.PAC_UNIT ?? process.env.NEXT_PUBLIC_PAC_UNIT;

export function unitId(value = configuredUnit()): UnitId {
  return value?.trim().toLowerCase() === "dsd" ? "dsd" : "dhs";
}

export function currentUnit(value?: string): Unit {
  return UNITS[unitId(value ?? configuredUnit())];
}

/** Wording or settings written differently for each application's readers. Everything else is shared. */
export function byUnit<T>(values: Record<UnitId, T>, unit: UnitId = unitId()): T {
  return values[unit];
}
