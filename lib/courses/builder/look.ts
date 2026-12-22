/**
 * The look the builder adds beside a course: a background for each block. One table of colours feeds the editor's
 * swatches, the style the preview adds to the player, and the contrast arithmetic, so they cannot drift apart.
 * The export step can use `backgroundCss()` as it is.
 */
import type { Background } from "./draft";

export const BACKGROUND: Record<Background, { name: string; fill: string; ink: string }> = {
  white: { name: "White", fill: "#ffffff", ink: "#243f52" },
  blue: { name: "Light blue", fill: "#D3E5F3", ink: "#243f52" },
  navy: { name: "Navy", fill: "#003865", ink: "#ffffff" },
};

/** The player's own colours (public/equity-toolkit-player/style.css), restored inside a white control on a navy block. */
const PLAYER = "--navy:#003865;--ink:#0a304f;--text:#243f52;--muted:#486277;--blue:#005b90;--tint:#eaf4fa;--lime:#78be20;--green:#3b6812;--line:#cfdee8;--pale:#f3f8fb";

/**
 * The style that draws block backgrounds in the player. A block's section carries `bg-blue` or `bg-navy`.
 * On navy the player's ink colours turn white and its green accent becomes #A2DC51; anything with its own light
 * surface (buttons, fields, notes, feedback, the recording) keeps the player's colours.
 */
export function backgroundCss(): string {
  const lightSurfaces = ":is(button,select,input,.note,.tool-banner,.duo>div,.sort-done,.feedback,.rec,.flashcard)";
  return [
    `.learning-block:is(.bg-blue,.bg-navy){padding:clamp(22px,3.4vw,44px);border-radius:6px}`,
    `.learning-block.kind-image:is(.bg-blue,.bg-navy){padding-inline:0}`,
    `.learning-block.bg-blue{background:${BACKGROUND.blue.fill};--tint:#fff;--pale:#fff;--line:#8fa9bb;--muted:#3d5568}`,
    `.learning-block.bg-blue :is(summary:hover,details[open]>summary){background:#fff}`,
    `.learning-block.bg-navy{background:${BACKGROUND.navy.fill};color:#fff;--navy:#fff;--ink:#fff;--text:#fff;--muted:#dbedf9;--blue:#fff;--green:#A2DC51;--lime:#A2DC51;--line:#6f93ae;--pale:#0d4a7c;--tint:#0d4a7c}`,
    `.learning-block.bg-navy ${lightSurfaces}{${PLAYER};color:var(--text)}`,
    `.learning-block.bg-navy :is(button,select){color:var(--blue)}`,
    `.learning-block.bg-navy .option{color:var(--ink)}`,
    `.learning-block.bg-navy .flashcard{color:var(--navy)}`,
    `.learning-block.bg-navy :is(.primary,.primary:hover){color:#fff;border-color:#fff}`,
    `.learning-block.bg-navy :focus-visible{outline-color:#A2DC51;box-shadow:none}`,
  ].join("\n");
}

const channel = (value: number) => (value /= 255) <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
/** Relative luminance of a colour written #rrggbb. */
export function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map(at => channel(parseInt(value.slice(at, at + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio between two colours written #rrggbb. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
