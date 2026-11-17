import content from "@/data/leadership/practice.json";
import type { PracticeCase, PracticeSource } from "./practice-types";

export const practiceCases: PracticeCase[] = content.simulations;
export const practiceSources: PracticeSource[] = content.sources;
export const practiceIntroduction = content.introduction;
export const practiceHome = "/learn/leadership/practice";
