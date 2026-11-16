/** The owner's wording rules, checked on every piece of narration, on-screen text and feedback. */
export function wordingProblems(value: string, where: string): string[] {
  const problems: string[] = [];
  const outsideQuotes = value.replace(/["“][^"”]*["”]/g, " ");
  if (/\bAI\b|artificial intelligence|\btutor/i.test(value)) problems.push(`${where}: banned word (AI or tutor)`);
  if (/\b(?:DEI|DEIA|DEAI)\b/.test(value) || /Leading with DE/i.test(value)) problems.push(`${where}: DEI/DEIA/DEAI wording, or MMB Leading with DEIA, which is held aside`);
  if (/\b(?:responsible|appropriate|right|proper|designated|relevant) (?:[a-z-]+ ){0,2}offices?\b/i.test(value)) problems.push(`${where}: "office" for whoever is responsible (say "the person or area responsible")`);
  if (/\b(?:voluntary|optional|self-paced|self-directed|training credit|completion certificate|your progress is saved|is not saved|is recorded)\b/i.test(value)) problems.push(`${where}: system or participation language`);
  if (/\bcompliance\b/i.test(outsideQuotes)) problems.push(`${where}: "compliance" framing`);
  if (/\b(?:we|us|our|ours|ourselves)\b/i.test(outsideQuotes)) problems.push(`${where}: program voice ("we/us/our") outside quoted dialogue`);
  return problems;
}
