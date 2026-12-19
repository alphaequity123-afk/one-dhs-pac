import type { UnitId } from "../lib/unit";
export type PlaceKind = "navigator" | "guide" | "course" | "reading" | "workshop" | "tracks" | "packet" | "scenario";
export type Place = { href: string; kind: PlaceKind; position: number[]; detail: string };
export function allowedPlace(href: string): boolean;
export function readPlaces(unit: UnitId): Place[];
export function changePlace(unit: UnitId, href: string, next?: Place): boolean;
export function watchPlaces(unit: UnitId, update: () => void): () => void;
export function showPlaces(root: HTMLElement, unit: UnitId): () => void;
export function nextIdea(item: Place): string[] | null;
