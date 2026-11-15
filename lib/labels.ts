export const TIERS = [
  { id: "foundational", label: "Foundational", blurb: "Examine core concepts, policy context, and the assumptions that shape everyday work." },
  { id: "intermediate", label: "Intermediate", blurb: "Apply those concepts to practical decisions, weigh alternatives, and explain your approach." },
  { id: "advanced", label: "Advanced", blurb: "Work through complex situations, evaluate organizational practice, and guide sustained improvement." },
] as const;

export function tierLabel(tier: string | null): string {
  return tier ? tier[0].toUpperCase() + tier.slice(1) : "";
}

export function kindLabel(kind: string): string {
  const words = kind.replace(/^public_/, "").replace(/_/g, " ");
  return words[0].toUpperCase() + words.slice(1);
}
