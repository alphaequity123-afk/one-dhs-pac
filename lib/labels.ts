export const TIERS = [
  { id: "foundational", label: "Foundational", blurb: "Know: shared language, policy and core concepts." },
  { id: "intermediate", label: "Intermediate", blurb: "Do: apply practices in your work and on your team." },
  { id: "advanced", label: "Advanced", blurb: "Lead: deeper practice, coaching and systems change." },
] as const;

export function tierLabel(tier: string | null): string {
  return tier ? tier[0].toUpperCase() + tier.slice(1) : "";
}

export function kindLabel(kind: string): string {
  const words = kind.replace(/^public_/, "").replace(/_/g, " ");
  return words[0].toUpperCase() + words.slice(1);
}
