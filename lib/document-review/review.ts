import questions from "./questions.json";
import { getInstrument, getQuestions } from "./toolkit";
import { EQUITY_PRINCIPLES } from "./principles";
import { z } from "zod";

export const tracks = { scan: "Equity scan", full: "Full equity analysis", policy: "Policy analysis", program: "Program analysis" };
export type Track = keyof typeof tracks;
export function rubric(track: Track) {
  if (track === "policy" || track === "program") return {
    basis: track === "policy" ? "One DSD policy, process and service change review" : "One DSD program analysis instrument",
    questions: questions[track],
  };
  return { basis: getInstrument(track).authorityNote, questions: getQuestions(track) };
}

const answer = z.object({
  id: z.string(), kind: z.enum(["finding", "possible effect", "missing evidence"]),
  explanation: z.string().min(1).max(2500), source: z.string().nullish().transform(value => value ?? ""), quote: z.string().max(1200).nullish().transform(value => value ?? ""),
  action: z.string().min(1).max(1200), principle: z.string().nullish().transform(value => value ?? ""),
});
export const draftSchema = z.object({ answers: z.array(answer).max(65) });
export type Evidence = { title: string; text: string };
export function checkDraft(track: Track, sources: Evidence[], draft: z.infer<typeof draftSchema>) {
  const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
  const result = new Map(draft.answers.map(item => [item.id, item]));
  return rubric(track).questions.map(q => {
    const row = result.get(q.id);
    const source = sources.find(s => s.title === row?.source);
    const cited = row && source && normalize(row.quote) && normalize(source.text).includes(normalize(row.quote));
    const principle = EQUITY_PRINCIPLES.find(p => p.id === row?.principle);
    if (!row || (row.kind !== "missing evidence" && !cited)) return { question: q.prompt, kind: "Missing evidence", explanation: "The material doesn’t establish an answer to this question yet.", action: "Ask the program owner or people affected what evidence could help answer this question.", citation: "", principle: "" };
    return { question: q.prompt, kind: row.kind, explanation: row.explanation, action: row.action,
      citation: cited ? row.source + " — “" + row.quote + "”" : "",
      principle: principle ? principle.title + " — " + principle.source.url : "" };
  });
}
export function reportText(track: Track, rows: ReturnType<typeof checkDraft>) {
  return [tracks[track] + " — working draft", rubric(track).basis, ...rows.map(r =>
    [r.question, r.kind, r.explanation, r.citation, r.principle, r.action].filter(Boolean).join("\n"))].join("\n\n");
}
