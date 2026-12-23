/**
 * The one course look for slide courses ("dhs-1"): colours, fonts, sizes and the arithmetic that checks them. One
 * table feeds the editor's swatches, the player's stylesheet (its first rule is `lookCss()`, and a test keeps the two
 * the same) and the contrast checks, so they cannot drift apart. It mirrors lib/courses/builder/look.ts, whose
 * contrast arithmetic it uses.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { contrast } from "./contrast.ts";

export { contrast, luminance } from "./contrast.ts";

/** The stage every slide is laid out on, in design units. The player scales it; positions never change. */
export const STAGE = { width: 1280, height: 720 } as const;

/**
 * The widest the stage is drawn, in CSS pixels. Below this the player gives the stage the width the window's height
 * leaves for it, so the slide and its controls show together.
 */
export const STAGE_MAX_PX = 1920;
/**
 * Below this stage width, in CSS pixels, the player shows reading view: here the smallest text (24 units) would fall
 * below 16 pixels.
 */
export const READING_VIEW_BELOW_PX = 854;

/**
 * Text sizes in design units. Nothing is smaller than `minimum`, and text never shrinks to fit its box. `maximum` is a
 * third of the slide's height: a figure that is the slide's one point, such as a step's number or a share.
 */
export const TEXT_UNITS = { title: 48, heading: 48, subheading: 36, large: 32, body: 28, minimum: 24, maximum: 240 } as const;
/** Reading view sizes text in rem, so it follows the browser's own text size. */
export const READING_REM = { title: 2.25, heading: 1.75, subheading: 1.4, large: 1.25, body: 1.125 } as const;

/** A button is at least this tall: 44 CSS pixels where the slide is smallest. */
export const MIN_BUTTON_UNITS = 66;

export const FONT = { family: "DSD", file: "sans.woff2", fallback: "Arial, sans-serif" } as const;

export const LOOK_ID = "dhs-1";

export const SWATCHES = ["navy", "green", "blue", "ink", "light", "pale", "white", "line"] as const;
export type Swatch = (typeof SWATCHES)[number];

/**
 * The colours a shape may be filled or outlined with. `text` is the colour words take on that fill. There are no
 * shadows, glows or gradients.
 */
export const SWATCH: Record<Swatch, { name: string; hex: string; text: string }> = {
  navy: { name: "Navy", hex: "#003865", text: "#ffffff" },
  green: { name: "Green", hex: "#3b6812", text: "#ffffff" },
  blue: { name: "Blue", hex: "#005b90", text: "#ffffff" },
  ink: { name: "Ink", hex: "#243f52", text: "#ffffff" },
  light: { name: "Light blue", hex: "#d3e5f3", text: "#243f52" },
  pale: { name: "Pale blue", hex: "#f3f8fb", text: "#243f52" },
  white: { name: "White", hex: "#ffffff", text: "#243f52" },
  line: { name: "Line grey", hex: "#cfdee8", text: "#243f52" },
};

export const SLIDE_BACKGROUNDS = ["white", "light", "navy"] as const;
export type SlideBackground = (typeof SLIDE_BACKGROUNDS)[number];

/** Each slide background with the colours used on it: words, headings, links and the two button styles. */
export const BACKGROUND: Record<SlideBackground, {
  name: string; fill: string; text: string; heading: string; link: string;
  primary: { fill: string; text: string }; secondary: { fill: string; text: string; outline: string };
}> = {
  white: { name: "White", fill: "#ffffff", text: "#243f52", heading: "#003865", link: "#005b90", primary: { fill: "#003865", text: "#ffffff" }, secondary: { fill: "#ffffff", text: "#005b90", outline: "#5f7f96" } },
  light: { name: "Light blue", fill: "#d3e5f3", text: "#243f52", heading: "#003865", link: "#00466f", primary: { fill: "#003865", text: "#ffffff" }, secondary: { fill: "#ffffff", text: "#005b90", outline: "#5f7f96" } },
  navy: { name: "Navy", fill: "#003865", text: "#ffffff", heading: "#ffffff", link: "#ffffff", primary: { fill: "#ffffff", text: "#003865" }, secondary: { fill: "#003865", text: "#ffffff", outline: "#ffffff" } },
};

/**
 * Title bars: navy with white words and a short lime rule under them, as in the finished Toolkit course; or green with
 * white words. No words are ever set in lime.
 */
export const TITLE_BAR = {
  green: { fill: "#3b6812", text: "#ffffff" },
  navy: { fill: "#003865", text: "#ffffff", rule: "#a2dc51" },
} as const;

/** The player's own colours around the slide. */
export const PLAYER = {
  text: "#243f52", heading: "#003865", muted: "#486277", link: "#005b90", line: "#cfdee8", pale: "#f3f8fb",
  /** The page around the stage: a quiet tint, so the white slide reads as a sheet. */
  backdrop: "#e9eff4",
  focus: "#036fa5", focusOnDark: "#a2dc51", notice: "#fff6e5",
} as const;

/** The words of one style, at its size in design units. */
export const PARAGRAPH_UNITS = { heading: TEXT_UNITS.heading, subheading: TEXT_UNITS.subheading, body: TEXT_UNITS.body, list: TEXT_UNITS.body, numbered: TEXT_UNITS.body, quote: TEXT_UNITS.large } as const;

/** The smallest ratio words need on their background: 4.5:1, or 3:1 for large words (24 CSS pixels, or 18.66 bold). */
export const minimumContrast = (large: boolean) => (large ? 3 : 4.5);

/** Every pair of colours the look puts words on, with its ratio, so a test can hold the look to WCAG AA. */
export function textPairs(): { where: string; text: string; fill: string; ratio: number }[] {
  const pairs: { where: string; text: string; fill: string }[] = [];
  for (const [name, swatch] of Object.entries(SWATCH)) pairs.push({ where: `words on a ${name} shape`, text: swatch.text, fill: swatch.hex });
  for (const [name, background] of Object.entries(BACKGROUND)) {
    pairs.push({ where: `words on a ${name} slide`, text: background.text, fill: background.fill });
    pairs.push({ where: `headings on a ${name} slide`, text: background.heading, fill: background.fill });
    pairs.push({ where: `links on a ${name} slide`, text: background.link, fill: background.fill });
    pairs.push({ where: `primary buttons on a ${name} slide`, text: background.primary.text, fill: background.primary.fill });
    pairs.push({ where: `secondary buttons on a ${name} slide`, text: background.secondary.text, fill: background.secondary.fill });
  }
  pairs.push({ where: "a green title bar", text: TITLE_BAR.green.text, fill: TITLE_BAR.green.fill });
  pairs.push({ where: "a navy title bar", text: TITLE_BAR.navy.text, fill: TITLE_BAR.navy.fill });
  pairs.push({ where: "the lime rule on navy", text: TITLE_BAR.navy.rule, fill: TITLE_BAR.navy.fill });
  pairs.push({ where: "muted words in the player", text: PLAYER.muted, fill: "#ffffff" });
  pairs.push({ where: "links in the player", text: PLAYER.link, fill: "#ffffff" });
  pairs.push({ where: "words on the player's backdrop", text: PLAYER.text, fill: PLAYER.backdrop });
  pairs.push({ where: "muted words on the player's backdrop", text: PLAYER.muted, fill: PLAYER.backdrop });
  pairs.push({ where: "links on the player's backdrop", text: PLAYER.link, fill: PLAYER.backdrop });
  return pairs.map(pair => ({ ...pair, ratio: Math.round(contrast(pair.text, pair.fill) * 100) / 100 }));
}

/**
 * The first rule of public/slide-player/style.css: the look as CSS variables. Sizes are in design units; the player
 * turns them into container units of the stage, so words and boxes scale together.
 */
export function lookCss(): string {
  const variables: string[] = [];
  for (const [name, swatch] of Object.entries(SWATCH)) variables.push(`--sw-${name}:${swatch.hex}`, `--sw-${name}-text:${swatch.text}`);
  for (const [name, background] of Object.entries(BACKGROUND)) {
    variables.push(
      `--bg-${name}:${background.fill}`, `--bg-${name}-text:${background.text}`, `--bg-${name}-heading:${background.heading}`, `--bg-${name}-link:${background.link}`,
      `--bg-${name}-primary:${background.primary.fill}`, `--bg-${name}-primary-text:${background.primary.text}`,
      `--bg-${name}-secondary:${background.secondary.fill}`, `--bg-${name}-secondary-text:${background.secondary.text}`, `--bg-${name}-secondary-outline:${background.secondary.outline}`,
    );
  }
  variables.push(`--bar-green:${TITLE_BAR.green.fill}`, `--bar-navy:${TITLE_BAR.navy.fill}`, `--bar-rule:${TITLE_BAR.navy.rule}`);
  for (const [name, value] of Object.entries(PLAYER)) variables.push(`--p-${name.replace(/[A-Z]/g, c => "-" + c.toLowerCase())}:${value}`);
  for (const [name, units] of Object.entries(TEXT_UNITS)) variables.push(`--u-${name}:${units}`);
  for (const [name, rem] of Object.entries(READING_REM)) variables.push(`--r-${name}:${rem}rem`);
  variables.push(`--stage-w:${STAGE.width}`, `--stage-h:${STAGE.height}`, `--stage-max:${STAGE_MAX_PX}px`, `--button-min:${MIN_BUTTON_UNITS}`);
  return `:root{${variables.join(";")}}`;
}
