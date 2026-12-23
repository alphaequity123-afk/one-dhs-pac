/**
 * The checks the Slide builder runs before a course is published (docs/SLIDE-BUILDER.md, "Check"). Each item says
 * where it is, what to look at, and which field to open: the Check panel's link opens that slide, selects the object,
 * shows the tab and puts the focus in the field.
 *
 * Three kinds of item stop publishing, because a learner would miss something without them: a picture with neither a
 * description nor the decorative mark, a recording or video with no script or transcript, and a recording or video
 * with no captions. Every other item is advice (owner choice: "stop publishing" only for these).
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { WORDS } from "./builder-words.ts";
import { DESIGNS } from "./designs.ts";
import { BACKGROUND, contrast, minimumContrast, PLAYER, SWATCH, TEXT_UNITS, TITLE_BAR, type Swatch } from "./look.ts";
import { automaticOrder, orderDistance, panelsOpenedBy, type MediaLookup } from "./reading-order.ts";
import type { Action, MediaItem, Narration, Panel, Paragraph, Slide, SlideCourse, SlideObject } from "./schema.ts";

type Box = SlideObject["box"];
import { avoidedWords } from "./wording.ts";

/** A package larger than this is hard to send and slow to open in a learning system. */
export const PACKAGE_WARNING_BYTES = 100 * 1000 * 1000;

/** About how large each package of the course will be: its files, which barely shrink in a zip. */
export const packageBytes = (course: Pick<SlideCourse, "media">) => course.media.reduce((sum, item) => sum + (item.src ? item.bytes : 0), 0);

export type CheckTab = "properties" | "objects" | "panels" | "reading" | "narration" | "values" | "media" | "course";

/** Where a check's link goes: the slide, the panel shown for editing, the object selected, the tab and the field. */
export type CheckTarget = {
  tab: CheckTab;
  /** The field's data-field name in that tab. */
  field: string;
  slide?: string;
  /** The panel to show for editing (an object in a panel). */
  panel?: string;
  object?: string;
  /** The Narration tab's "Narration for": a panel's id, or "" for the slide. */
  narration?: string;
};

export const CHECK_KINDS = [
  "picture-description", "transcript", "captions", "captions-unchecked", "contrast", "contrast-by-eye", "slide-title",
  "panel-unopened", "never-shown", "reading-order", "overflow", "starter", "to-add", "button-labels", "timed",
  "link", "wording", "size",
] as const;
export type CheckKind = (typeof CHECK_KINDS)[number];

/** The kinds of item that stop publishing. */
export const STOPS: ReadonlySet<CheckKind> = new Set(["picture-description", "transcript", "captions"]);

export type CheckItem = {
  /** The same item keeps the same key between runs. */
  key: string;
  kind: CheckKind;
  stops: boolean;
  /** Where, in words: "Slide 3, “Planning ahead”". */
  where: string;
  /** What to look at and what to do, in words. */
  words: string;
  target: CheckTarget;
};

/** An object whose words run past its box, measured in a hidden preview (components/slide-builder/check.tsx). */
export type Overflow = { slide: string; object: string };

export type CheckOptions = {
  /** Objects measured as running past their boxes. Absent until the preview has measured them. */
  overflow?: readonly Overflow[];
};

const C = WORDS.check;
const quoted = (text: string) => `“${text}”`;
const textOf = (paragraphs: readonly Paragraph[] | undefined) => (paragraphs ?? []).map(paragraph => paragraph.runs.map(run => run.text).join("")).join("\n");
const same = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

/** Starter words the editor writes into new objects, which the owner replaces. */
const STARTER_WORDS: readonly string[] = [
  ...new Set([
    WORDS.starter.text,
    ...Object.values(DESIGNS).flatMap(design => design.placeholders.map(placeholder => placeholder.starter ?? "")).filter(Boolean),
  ]),
];
const STARTER_CHOICES: readonly string[] = [...new Set(Object.values(WORDS.starter.questions).flatMap(question => [
  question.prompt, ...("choices" in question ? question.choices.flatMap(choice => [choice.text, choice.feedback]) : []),
]))].filter(text => !["True", "False"].includes(text));
const isStarter = (text: string, list: readonly string[]) => list.some(entry => same(entry, text));

/** Every check, in course order: the course's own details, then each slide, then the size of the packages. */
export function runChecks(course: SlideCourse, options: CheckOptions = {}): CheckItem[] {
  const items: CheckItem[] = [];
  const seen = new Set<string>();
  const add = (kind: CheckKind, key: string, where: string, words: string, target: CheckTarget) => {
    const full = `${kind}:${key}`;
    if (seen.has(full)) return;
    seen.add(full);
    items.push({ key: full, kind, stops: STOPS.has(kind), where, words, target });
  };
  const media = new Map(course.media.map(item => [item.id, item]));
  const lookup: MediaLookup = id => media.get(id) as ReturnType<MediaLookup>;
  const slides = course.sections.flatMap(section => section.slides);
  const overflow = new Set((options.overflow ?? []).map(entry => `${entry.slide}:${entry.object}`));

  // ----- The course's own details -----
  const courseWhere = C.course;
  if (same(course.title, WORDS.starter.courseTitle)) add("starter", "course-title", courseWhere, C.starterCourseTitle, { tab: "course", field: "course-title" });
  if (same(course.summary, WORDS.starter.summary)) add("starter", "course-summary", courseWhere, C.starterSummary, { tab: "course", field: "course-summary" });
  if (course.cover) {
    const item = media.get(course.cover.media);
    if (item && !course.cover.alt && !item.alt && !item.decorative) add("picture-description", "cover", courseWhere, C.coverDescription, { tab: "course", field: "cover-alt" });
  }
  for (const [label, text, field] of [[C.places.courseTitle, course.title, "course-title"], [C.places.summary, course.summary, "course-summary"]] as const) {
    for (const found of avoidedWords(text)) add("wording", `${field}:${found.word.toLowerCase()}`, courseWhere, C.wording(found.word, label, found.instead), { tab: "course", field });
  }

  // ----- Each slide -----
  const titles = new Map<string, number>();
  slides.forEach((slide, n) => {
    const where = C.slide(n + 1, slide.title);
    const at = (target: Omit<CheckTarget, "slide">): CheckTarget => ({ ...target, slide: slide.id });
    const inPanel = (panel: Panel | null) => (panel ? { panel: panel.id } : {});
    const everything = [...slide.objects.map(object => ({ object, panel: null as Panel | null })), ...slide.panels.flatMap(panel => panel.objects.map(object => ({ object, panel })))];
    const actions = everything.flatMap(({ object }) => object.kind === "button" ? object.when.flatMap(rule => [...rule.then, ...(rule.otherwise ?? [])]) : []);

    // Titles: one not yet named, or the same as an earlier slide's.
    const titleKey = slide.title.trim().replace(/\s+/g, " ").toLowerCase();
    if (same(slide.title, WORDS.starter.slide)) add("slide-title", `unnamed:${slide.id}`, where, C.titleUnnamed, at({ tab: "properties", field: "slide-title" }));
    else if (titles.has(titleKey)) add("slide-title", `repeated:${slide.id}`, where, C.titleRepeated(titles.get(titleKey)!), at({ tab: "properties", field: "slide-title" }));
    if (!titles.has(titleKey)) titles.set(titleKey, n + 1);
    for (const found of avoidedWords(slide.title)) add("wording", `${slide.id}:title:${found.word.toLowerCase()}`, where, C.wording(found.word, C.places.slideTitle, found.instead), at({ tab: "properties", field: "slide-title" }));

    // Narration: the slide's, and each panel's.
    const narrations: { narration: Narration | undefined; panel: Panel | null }[] = [{ narration: slide.narration, panel: null }, ...slide.panels.map(panel => ({ narration: panel.narration, panel }))];
    for (const { narration, panel } of narrations) {
      if (!narration) continue;
      const place = panel ? `${where}, ${panel.name}` : where;
      const target = (field: string) => at({ tab: "narration", field, narration: panel?.id ?? "" });
      const key = `${slide.id}:${panel?.id ?? ""}`;
      const starterScript = same(narration.script, WORDS.starter.script);
      if (narration.media && starterScript) add("transcript", key, place, C.noScript, target("script"));
      if (narration.media && !narration.captions) add("captions", key, place, C.noCaptions, target("captions"));
      if (narration.captions && !narration.captionsChecked) add("captions-unchecked", key, place, C.captionsUnchecked, target("captions-checked"));
      if (!narration.media) add("to-add", `recording:${key}`, place, C.recordingToAdd, target("recording"));
      if (!narration.media && starterScript) add("starter", `script:${key}`, place, C.starterScript, target("script"));
      for (const found of avoidedWords(narration.script)) add("wording", `script:${key}:${found.word.toLowerCase()}`, place, C.wording(found.word, C.places.script, found.instead), target("script"));
    }

    // A picture placeholder no picture fills yet.
    const wantsPicture = DESIGNS[slide.design].placeholders.some(placeholder => placeholder.kind === "picture");
    if (wantsPicture && !slide.objects.some(object => object.kind === "picture")) add("to-add", `picture:${slide.id}`, where, C.pictureToAdd, at({ tab: "objects", field: "add-object" }));

    // Panels no button opens.
    const opened = new Set(everything.flatMap(({ object }) => panelsOpenedBy(object)));
    for (const panel of slide.panels) {
      if (!opened.has(panel.id)) add("panel-unopened", `${slide.id}:${panel.id}`, where, C.panelUnopened(panel.name), at({ tab: "panels", field: `opened-by:${panel.id}` }));
      for (const found of avoidedWords(panel.heading)) add("wording", `${panel.id}:heading:${found.word.toLowerCase()}`, where, C.wording(found.word, C.places.panelHeading(panel.name), found.instead), at({ tab: "panels", field: `panel-heading:${panel.id}` }));
    }

    // Objects.
    const shown = new Set(actions.flatMap(action => action.do === "show" ? [action.object] : []));
    for (const { object, panel } of everything) {
      const target = (tab: CheckTab, field: string) => at({ tab, field, object: object.id, ...inPanel(panel) });
      if (object.startHidden && !shown.has(object.id)) add("never-shown", object.id, where, C.neverShown(object.name), target("objects", "start-hidden"));
      // Timed objects follow the narration only while its recording plays; with no recording they show from the start.
      if (object.cue && !panel && !slide.narration?.media) add("timed", object.id, where, C.timedNoNarration(object.name), target("properties", "cue"));
      if (overflow.has(`${slide.id}:${object.id}`)) add("overflow", object.id, where, C.overflow(object.name), target("properties", "h"));

      if (object.kind === "picture") {
        const item = media.get(object.media);
        if (!object.decorative && !object.alt && !item?.alt && !item?.decorative) add("picture-description", object.id, where, C.pictureDescription(object.name), target("properties", "alt"));
        for (const look of object.looks ?? []) {
          const lookItem = look.media ? media.get(look.media) : undefined;
          if (lookItem && !object.decorative && !look.alt && !lookItem.alt && !lookItem.decorative) add("picture-description", `${object.id}:${look.id}`, where, C.lookDescription(object.name, look.name), target("properties", `look-alt:${look.id}`));
        }
      }
      if (object.kind === "video") {
        const item = media.get(object.media);
        if (item && !item.transcript) add("transcript", `video:${item.id}`, where, C.noTranscript(object.name), { tab: "media", field: `media-transcript:${item.id}` });
        if (item && !item.captions) add("captions", `video:${item.id}`, where, C.videoNoCaptions(object.name), { tab: "media", field: `media-captions:${item.id}` });
      }

      // Words: starter words, addresses that are not https, avoided words.
      for (const [field, label, text] of wordsOf(object)) {
        for (const found of avoidedWords(text)) add("wording", `${object.id}:${field}:${found.word.toLowerCase()}`, where, C.wording(found.word, label(object.name), found.instead), target("properties", field));
        if (/\bhttp:\/\//i.test(text)) add("link", `${object.id}:${field}`, where, C.linkNotHttps(object.name), target("properties", field));
      }
      if ((object.kind === "text" || object.kind === "shape") && object.paragraphs) {
        const starter = object.paragraphs.findIndex(paragraph => isStarter(textOf([paragraph]), STARTER_WORDS));
        if (starter >= 0) add("starter", object.id, where, C.starterWords(object.name), target("properties", `paragraph-${starter}`));
        object.paragraphs.forEach((paragraph, index) => {
          if (paragraph.runs.some(run => run.href && !/^(?:https:\/\/|\/(?!\/))/.test(run.href))) add("link", `${object.id}:href:${index}`, where, C.linkNotHttps(object.name), target("properties", `paragraph-${index}`));
        });
      }
      if (object.kind === "question") {
        const q = object.question;
        const field = isStarter(q.prompt, STARTER_CHOICES) ? "prompt"
          : q.type !== "sort" ? (() => {
            const choice = q.choices.find(entry => isStarter(entry.text, STARTER_CHOICES) || isStarter(entry.feedback, STARTER_CHOICES));
            return choice ? (isStarter(choice.text, STARTER_CHOICES) ? `choice-text:${choice.id}` : `choice-feedback:${choice.id}`) : null;
          })() : null;
        if (field) add("starter", object.id, where, C.starterWords(object.name), target("properties", field));
      }
      if (object.kind === "cards") {
        const card = object.cards.find((entry, index) => same(entry.front, WORDS.starter.card(index + 1).front) || same(entry.back, WORDS.starter.card(index + 1).back));
        if (card) add("starter", object.id, where, C.starterWords(object.name), target("properties", `card-front:${card.id}`));
      }
    }

    // Buttons with the same label on one slide that lead to different places.
    const byLabel = new Map<string, { object: Extract<SlideObject, { kind: "button" }>; panel: Panel | null }[]>();
    for (const entry of everything) {
      if (entry.object.kind !== "button") continue;
      const label = entry.object.label.trim().replace(/\s+/g, " ").toLowerCase();
      byLabel.set(label, [...(byLabel.get(label) ?? []), entry as { object: Extract<SlideObject, { kind: "button" }>; panel: Panel | null }]);
    }
    for (const group of byLabel.values()) {
      if (group.length < 2) continue;
      const places = group.map(({ object }) => placesOf(object.when.flatMap(rule => [...rule.then, ...(rule.otherwise ?? [])])));
      if (new Set(places).size < 2) continue;
      const second = group[1];
      add("button-labels", `${slide.id}:${group[0].object.id}`, where, C.buttonLabels(group[0].object.label, group.length), at({ tab: "properties", field: "label", object: second.object.id, ...inPanel(second.panel) }));
    }

    // Reading order far from the order the slide is seen in.
    if (slide.readingOrder) {
      const automatic = automaticOrder(slide, lookup);
      const rank = new Map(automatic.map((id, i) => [id, i]));
      const moved = Math.max(0, ...slide.readingOrder.map((id, i) => Math.abs(i - (rank.get(id) ?? i))));
      if (orderDistance(slide.readingOrder, automatic) > 0.5 || moved >= 4) add("reading-order", slide.id, where, C.readingOrder, at({ tab: "reading", field: "reading-automatic" }));
    }

    // Contrast, worked out from the look; words over pictures are checked by eye.
    contrastItems(slide, null).forEach(found => add(found.kind, found.object.id, where, found.words, at({ tab: "properties", field: found.field, object: found.object.id })));
    for (const panel of slide.panels) {
      contrastItems(slide, panel).forEach(found => add(found.kind, found.object.id, where, found.words, at({ tab: "properties", field: found.field, object: found.object.id, panel: panel.id })));
    }
  });

  // ----- Media: descriptions and titles kept with the files -----
  for (const item of course.media) {
    for (const [text, field, label] of mediaWords(item)) {
      for (const found of avoidedWords(text)) add("wording", `${item.id}:${field}:${found.word.toLowerCase()}`, C.media, C.wording(found.word, label, found.instead), { tab: "media", field: `${field}:${item.id}` });
    }
  }

  // ----- The size of the packages -----
  const bytes = packageBytes(course);
  if (bytes > PACKAGE_WARNING_BYTES) add("size", "packages", C.course, C.size(Math.round(bytes / 1e6)), { tab: "media", field: "media-list" });

  return items;
}

/** The words an object holds that the checks read, with the field each is edited in and how to name it. */
function wordsOf(object: SlideObject): [field: string, label: (name: string) => string, text: string][] {
  const P = C.places;
  const found: [string, (name: string) => string, string][] = [];
  if (object.kind === "text" || object.kind === "shape") (object.paragraphs ?? []).forEach((paragraph, index) => found.push([`paragraph-${index}`, P.words, textOf([paragraph])]));
  if (object.kind === "shape" && object.description) found.push(["description", P.description, object.description]);
  if (object.kind === "button") found.push(["label", P.label, object.label]);
  if (object.kind === "picture" && object.alt) found.push(["alt", P.description, object.alt]);
  if (object.kind === "cards") {
    if (object.prompt) found.push(["cards-prompt", P.words, object.prompt]);
    for (const card of object.cards) found.push([`card-front:${card.id}`, P.words, card.front], [`card-back:${card.id}`, P.words, card.back]);
  }
  if (object.kind === "question") {
    const q = object.question;
    found.push(["prompt", P.words, q.prompt]);
    if (q.type === "sort") {
      for (const group of q.groups) found.push([`group:${group.id}`, P.words, group.name]);
      for (const item of q.items) found.push([`item-text:${item.id}`, P.words, item.text]);
    } else {
      for (const choice of q.choices) found.push([`choice-text:${choice.id}`, P.words, choice.text], [`choice-feedback:${choice.id}`, P.words, choice.feedback]);
    }
  }
  return found;
}

function mediaWords(item: MediaItem): [text: string, field: string, label: string][] {
  const found: [string, string, string][] = [];
  if (item.alt) found.push([item.alt, "media-alt", C.places.mediaDescription(item.title ?? item.id)]);
  if (item.title) found.push([item.title, "media-title", C.places.mediaTitle(item.title)]);
  if (item.transcript) found.push([item.transcript.join("\n"), "media-transcript", C.places.transcript(item.title ?? item.id)]);
  return found;
}

/** Where a button's actions lead: the slides it goes to and the panels it shows, as one comparable text. */
function placesOf(actions: Action[]): string {
  const places = actions.flatMap(action => action.do === "go-to" ? [`slide:${action.slide}`] : action.do === "show-panel" ? [`panel:${action.panel}`] : []);
  return [...new Set(places)].sort().join(",");
}

// ---------------------------------------------------------------------------------------------------------------
// Contrast

type Colours = { fill: string; text: string; heading: string; link: string };
type ContrastFound = { kind: "contrast" | "contrast-by-eye"; object: SlideObject; field: string; words: string };

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Large words, as WCAG counts them on the stage at its widest: headings and subheadings (bold), quotations and large text. */
const LARGE_UNITS = 30;

/** Contrast items for the objects on a slide's base, or in one of its panels. */
function contrastItems(slide: Slide, panel: Panel | null): ContrastFound[] {
  const found: ContrastFound[] = [];
  const background = BACKGROUND[slide.background];
  const container: Colours = panel
    ? { fill: "#ffffff", text: PLAYER.text, heading: PLAYER.heading, link: PLAYER.link }
    : { fill: background.fill, text: background.text, heading: background.heading, link: background.link };
  const objects = panel ? panel.objects : slide.objects;
  const barred = !panel && (DESIGNS[slide.design].title === "green-bar" || DESIGNS[slide.design].title === "navy-bar");
  // A title bar is a filled backdrop too: words set over it are checked against the bar's colour.
  const barFill = !barred ? null : DESIGNS[slide.design].title === "green-bar" ? TITLE_BAR.green.fill : TITLE_BAR.navy.fill;
  const fillOf = (entry: SlideObject): string | null => (entry.kind === "shape" && entry.fill ? SWATCH[entry.fill as Swatch].hex : entry.kind === "title" && barFill ? barFill : null);

  objects.forEach((object, index) => {
    if (object.kind !== "text" && object.kind !== "shape" && object.kind !== "title") return;
    if (object.kind === "title" && barred) return;
    if (object.kind === "shape" && !object.paragraphs) return;
    const behind = objects.slice(0, index).reverse();
    const area = object.box.w * object.box.h;
    let colours: Colours = container;
    let on = "";
    if (object.kind === "shape" && object.fill) {
      const swatch = SWATCH[object.fill as Swatch];
      colours = { fill: swatch.hex, text: swatch.text, heading: swatch.text, link: container.link };
      on = C.onShape(swatch.name);
    } else {
      const under = behind.find(entry => fillOf(entry) || entry.kind === "picture" ? overlap(entry.box, object.box) >= area * 0.5 : false)
        ?? behind.find(entry => entry.kind === "picture" && overlap(entry.box, object.box) >= area * 0.1);
      if (under?.kind === "picture") {
        found.push({ kind: "contrast-by-eye", object, field: "x", words: C.overPicture(object.name, under.name) });
        return;
      }
      if (under?.kind === "shape" && under.fill) {
        const swatch = SWATCH[under.fill as Swatch];
        colours = { ...container, fill: swatch.hex };
        on = C.onShape(swatch.name);
      } else if (under?.kind === "title" && barFill) {
        colours = { ...container, fill: barFill };
        on = C.onTitleBar;
      }
    }
    if (colours.fill === container.fill && colours.text === container.text) return;

    // Each kind of words the object shows, at the size it is drawn.
    const pairs: { colour: string; large: boolean; what: string }[] = [];
    if (object.kind === "title") pairs.push({ colour: colours.heading, large: true, what: C.kinds.title });
    else for (const paragraph of object.paragraphs ?? []) {
      const units = paragraph.style === "heading" ? TEXT_UNITS.heading : paragraph.style === "subheading" ? TEXT_UNITS.subheading : paragraph.style === "quote" ? TEXT_UNITS.large
        : typeof object.size === "number" ? object.size : object.size === "large" ? TEXT_UNITS.large : TEXT_UNITS.body;
      const heading = paragraph.style === "heading" || paragraph.style === "subheading";
      pairs.push({ colour: heading ? colours.heading : colours.text, large: heading || units >= LARGE_UNITS, what: heading ? C.kinds.heading : C.kinds.words });
      if (paragraph.runs.some(run => run.href)) pairs.push({ colour: colours.link, large: units >= LARGE_UNITS, what: C.kinds.link });
    }
    let worst: { ratio: number; need: number; what: string } | null = null;
    for (const pair of pairs) {
      const ratio = contrast(pair.colour, colours.fill), need = minimumContrast(pair.large);
      if (ratio < need && (!worst || ratio / need < worst.ratio / worst.need)) worst = { ratio, need, what: pair.what };
    }
    if (worst) found.push({ kind: "contrast", object, field: object.kind === "shape" ? "fill" : "x", words: C.contrast(object.name, worst.what, on, (Math.floor(worst.ratio * 10) / 10).toFixed(1), worst.need) });
  });
  return found;
}

/** Every narration with captions not yet marked "Captions checked against the recording", in course order. */
export type CaptionsToCheck = {
  slide: string;
  /** Set when the narration belongs to a panel. */
  panel?: string;
  /** Where, in words: "Slide 3, “Planning ahead”: the slide". */
  words: string;
};

export function captionsToCheck(course: SlideCourse): CaptionsToCheck[] {
  const found: CaptionsToCheck[] = [];
  const slides = course.sections.flatMap(section => section.slides);
  slides.forEach((slide, n) => {
    const say = (where: string) => WORDS.narration.toCheckItem(n + 1, slide.title, where);
    if (slide.narration?.captions && !slide.narration.captionsChecked) found.push({ slide: slide.id, words: say(WORDS.narration.slide.toLowerCase()) });
    for (const panel of slide.panels) {
      if (panel.narration?.captions && !panel.narration.captionsChecked) found.push({ slide: slide.id, panel: panel.id, words: say(panel.name) });
    }
  });
  return found;
}

/** How many items stop publishing, and how many are advice. */
export function checkCounts(items: readonly CheckItem[]): { stops: number; advice: number } {
  const stops = items.filter(item => item.stops).length;
  return { stops, advice: items.length - stops };
}
