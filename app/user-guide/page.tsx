import { currentUnit } from "@/lib/unit";
import { DhsGuide } from "./dhs-guide";
import { DsdGuide } from "./dsd-guide";
import "./guide.css";

/** One DSD rebuilt its guide (owner decision 2026-11-22); One DHS keeps the version with demonstration videos. */
export function generateMetadata() { return { title: `How to use ${currentUnit().short}` }; }

export default function UserGuide() {
  return currentUnit().id === "dsd" ? <DsdGuide /> : <DhsGuide />;
}
