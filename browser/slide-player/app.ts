'use strict';
// The slide player. One page holds the course: a start slide, the slides, and an end page. Each slide is drawn once,
// in reading order, and shown two ways from the same elements: on a 16:9 stage (slide view) or as one column of text
// (reading view). Reading view is used below 854 pixels of width, when the learner asks for it, when the text is
// larger than 100%, and when a slide's words do not fit. Nothing is ever locked or scored. See docs/SLIDE-FORMAT.md.
//
// In slide view the stage takes the width the window's height leaves for it, so the slide, its captions and its
// controls show together without scrolling.
//
// SlidePlayer.drawSlide() is the same drawing the editor's canvas uses.

const STAGE_UNITS = { width: 1280, height: 720 };
/** The widest the stage is drawn, in CSS pixels (lib/slides/look.ts, STAGE_MAX_PX). */
const STAGE_MAX = 1920;
/** Below this width the slide's smallest text would be under 16 pixels, so the slide is read as a column. */
const READING_BELOW = 854;
/** A shape under this many units across or high is a mark: its words sit in its middle, with no room kept around them. */
const SMALL_SHAPE = 96;
/** A button this tall is a place to press, not a line of words: its label is set large, at the left. */
const TALL_BUTTON = 110;
/** Words this large are read as a heading is: they take its colour and its closer lines. The largest are set closer still. */
const DISPLAY_SIZE = 36, POSTER_SIZE = 72;
/** A word with a hyphen in it, such as "pre-decision", stays on one line unless it is longer than this. */
const WHOLE_WORD = 18;
/** The margin the title keeps, and the room a question keeps inside its own edge, in stage units. */
const STAGE_MARGIN = 80, QUESTION_INSET = 32;
/** A question at least this wide has what it asks beside its answers, or its groups as the columns of a table. */
const WIDE_QUESTION = 880;
/** The sizes tried for the words of practice, the largest first; each list ends at the smallest text the look allows. */
const PROMPT_SIZES = [44, 40, 36, 32, 28, 26, 24], ANSWER_SIZES = [30, 28, 26, 24];
const FRONT_SIZES = [48, 44, 40, 36, 32, 28, 26, 24], BACK_SIZES = [36, 34, 32, 30, 28, 26, 24];
/** The room a focus ring needs around a control where the stage is smallest; a panel's own outline takes some more. */
const RING_ROOM = 8, RING_ROOM_IN_PANEL = 17;
/**
 * In reading view the words of a drawing are at least this share of the size of body text. Smaller ones are set that
 * large where the drawing has room for them. Where it has none, its description stands in its place.
 */
const DRAWN_WORDS = .75;
/** How much of a field that runs on past a drawing is drawn around it, in stage units. */
const FIELD_ROOM = 24;
/** The least room in pixels between a label set larger and the sides of its box. */
const LABEL_ROOM = 3;
/** How much ground a label set larger over an outline has on either side and below, as a share of its size. The style sheet draws it. */
const LABEL_GROUND = .4;
/** The tallest a drawing from edge to edge of a wide column is, in root font sizes. */
const DRAWN_HEIGHT = 30;
/** A picture narrower than this shares its row in reading view, where the next one is as small. */
const SMALL_PICTURE = 320;
/** A paragraph of more lines, or of more words, than this is left to the browser. */
const MOST_LINES = 7, MOST_PIECES = 36;
/** The narrowest card, the height of a row under which cards keep less room, and the widths tried for a sorting table's columns, the narrowest first. */
const NARROWEST_CARD = 240, LOW_CARD = 260, COLUMN_WIDTHS = [160, 170, 180, 192, 208, 224, 240];
const SETTINGS_KEY = 'slide-player:settings';
const DEFAULT_SETTINGS: PlayerSettings = { textSize: 100, reading: 'auto', narrateEach: true, captions: true, captionSize: 'normal', reduceMotion: false };

type Attributes = Record<string, string | boolean | undefined>;

/** An element with attributes (true: present; false or undefined: absent) and children. */
function make<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === true) node.setAttribute(name, '');
    else if (typeof value === 'string') node.setAttribute(name, value);
  }
  for (const child of children) if (child !== null && child !== undefined && child !== false) node.append(child);
  return node;
}

/** Hidden from sight, read by screen readers. */
const hiddenWords = (text: string) => make('span', { class: 'sr-only' }, text);

// ---------------------------------------------------------------------------------------------------------------
// Drawing a slide

interface DrawContext {
  course: LearnerCourse;
  slide: LearnerSlide;
  visit: Visit;
  place: Place | undefined;
  marks: ReadonlySet<string>;
  media: Map<string, LearnerMedia>;
  site: string;
  inert: boolean;
}

/** Positions an element on the stage, in stage units, relative to `origin` (a panel's area). */
function placeBox(node: HTMLElement, box: { x: number; y: number; w: number; h: number }, origin = { x: 0, y: 0 }): void {
  node.style.setProperty('--x', String(box.x - origin.x));
  node.style.setProperty('--y', String(box.y - origin.y));
  node.style.setProperty('--w', String(box.w));
  node.style.setProperty('--h', String(box.h));
}

function linkAddress(href: string, site: string): string {
  return href.startsWith('/') && site ? site.replace(/\/$/, '') + href : href;
}

/**
 * Text in which a short word with a hyphen in it, or with its number ("Step 1"), is never parted at the end of a line,
 * and no line starts with a dash. In reading view a web address longer than a line goes on after one of its slashes.
 */
function drawWords(text: string): Node {
  if (/^\S*\w\/\S+$/.test(text)) {
    const address = document.createDocumentFragment();
    text.split(/(?<=[^/]\/)(?=[^/])/).forEach((piece, i) => address.append(...(i ? [make('wbr')] : []), piece));
    return address;
  }
  const pieces = text.split(/(\S*\p{L}-\p{L}[^\s—]*—?|[^\s—]+—|\p{L}+ \d{1,2}(?!\d)[^\s—]*)/u);
  if (pieces.length === 1) return document.createTextNode(text);
  const node = document.createDocumentFragment();
  pieces.forEach((piece, i) => { if (piece) node.append(i % 2 && piece.length <= WHOLE_WORD ? make('span', { class: 'whole' }, piece) : piece); });
  return node;
}

function drawRuns(runs: readonly Run[], context: DrawContext): Node[] {
  return runs.map(run => {
    let node: Node = drawWords(run.text);
    if (run.value) {
      // A value with no data yet (a built-in value off the slides) shows its name; an empty text shows nothing.
      const data = valueOf(context.visit, run.value, context.place);
      node = make('span', { 'data-value': run.value }, data === undefined ? run.text : valueWords(data));
    }
    if (run.em) node = make('em', {}, node);
    if (run.strong) node = make('strong', {}, node);
    if (run.href) {
      node = make('a', { href: linkAddress(run.href, context.site), target: '_blank', rel: 'noopener' }, node, hiddenWords(` ${WORDS.newTab}`));
    }
    return node;
  });
}

/**
 * The level of the subheadings in a slide's base or in one of its panels: one under its headings, or, where it has no
 * headings, the level a heading would have, so that no level is skipped.
 */
function subheadingLevel(objects: readonly SlideObject[], level: number): number {
  const headed = objects.some(object => (object.kind === 'text' || object.kind === 'shape') && object.paragraphs?.some(paragraph => paragraph.style === 'heading'));
  return headed ? level + 1 : level;
}

/** Paragraphs as HTML: lists grouped, headings at the level below their container's own heading. */
function drawParagraphs(paragraphs: readonly Paragraph[], context: DrawContext, level: number, under: number): Node[] {
  const nodes: Node[] = [];
  let list: HTMLElement | null = null;
  for (const paragraph of paragraphs) {
    const runs = drawRuns(paragraph.runs, context);
    if (paragraph.style === 'list' || paragraph.style === 'numbered') {
      const tag = paragraph.style === 'list' ? 'ul' : 'ol';
      if (!list || list.tagName.toLowerCase() !== tag) { list = make(tag); nodes.push(list); }
      list.append(make('li', {}, ...runs));
      continue;
    }
    list = null;
    if (paragraph.style === 'heading') nodes.push(make(`h${Math.min(6, level)}` as 'h2', { class: 'p-heading' }, ...runs));
    else if (paragraph.style === 'subheading') nodes.push(make(`h${Math.min(6, under)}` as 'h3', { class: 'p-subheading' }, ...runs));
    else if (paragraph.style === 'quote') nodes.push(make('blockquote', {}, make('p', {}, ...runs)));
    else nodes.push(make('p', {}, ...runs));
  }
  return nodes;
}

/**
 * A ruled list's rows: each row's words become one piece, so the row can set them in its middle beside its mark, and
 * each list says how many rows it has, so every row of the text gets the same share of the box's height.
 */
function ruleRows(node: HTMLElement): void {
  const wrap = (row: Element) => {
    const words = make('span', { class: 'row-words' });
    words.append(...row.childNodes);
    row.append(words);
  };
  for (const child of [...node.children] as HTMLElement[]) {
    if (child.tagName === 'UL' || child.tagName === 'OL') {
      child.style.setProperty('--rows', String(child.children.length));
      [...child.children].forEach(wrap);
    } else if (child.tagName !== 'BLOCKQUOTE') wrap(child);
  }
}

function mediaAlt(object: { alt?: string; decorative?: true }, item: LearnerMedia | undefined, look: ObjectLook | undefined): string {
  if (object.decorative) return '';
  return look?.alt ?? object.alt ?? item?.alt ?? '';
}

/** The objects an object is drawn among: the slide's own, or those of its panel. */
const objectsAround = (object: SlideObject, slide: LearnerSlide): readonly SlideObject[] =>
  slide.objects.includes(object) ? slide.objects : slide.panels.find(panel => panel.objects.includes(object))?.objects ?? [];

/** Fills an object with its words or picture for the look it has now. Run again when its look changes. */
function fillObject(node: HTMLElement, object: SlideObject, context: DrawContext, level: number): void {
  const look = currentLook(object, context.visit);
  switch (object.kind) {
    case 'title':
      node.replaceChildren(make('span', { class: 'title-words' }, drawWords(context.slide.title)));
      return;
    case 'text':
    case 'shape': {
      const paragraphs = look?.paragraphs ?? object.paragraphs;
      // A drawing's description stands here as words in reading view, where the drawing itself has no room.
      if (!paragraphs) {
        node.replaceChildren(...(object.kind === 'shape' && object.description ? [make('span', { class: 'shape-words' }, object.description)] : []));
        return;
      }
      node.replaceChildren(...drawParagraphs(paragraphs, context, level, subheadingLevel(objectsAround(object, context.slide), level)));
      // A numbered list that goes on from the slide before starts at its own number, in both views.
      if (object.start && object.start > 1) {
        const first = node.querySelector('ol');
        if (first) { first.setAttribute('start', String(object.start)); first.style.setProperty('--start', String(object.start)); }
      }
      if (object.ruled) ruleRows(node);
      return;
    }
    case 'picture': {
      const item = context.media.get(look?.media ?? object.media);
      const image = node as HTMLImageElement;
      image.src = item?.src ?? '';
      image.alt = mediaAlt(object, item, look);
      if (item?.width && item.height) { image.width = item.width; image.height = item.height; }
      return;
    }
    case 'button': {
      const marked = context.marks.has(object.id);
      node.replaceChildren(make('span', { class: 'label' }, drawWords(look?.label ?? object.label)), marked ? make('span', { class: 'viewed-mark' }, WORDS.viewed) : '');
      node.classList.toggle('is-viewed', marked);
      return;
    }
    default:
      return;
  }
}

/**
 * The room a question or a set of cards keeps at its left and right. One that runs to the slide's edge keeps its words
 * to the title's margin, as a field of colour does.
 */
function setInsets(node: HTMLElement, box: SlideObject['box'], least: number, inPanel: boolean): void {
  const left = inPanel ? least : Math.max(least, STAGE_MARGIN - box.x);
  const right = inPanel ? least : Math.max(least, box.x + box.w - (STAGE_UNITS.width - STAGE_MARGIN));
  node.style.setProperty('--inset-left', String(left));
  node.style.setProperty('--inset-right', String(right));
}

/** Up to four cards in a row, where the row has room for them; more than four share two rows. */
const cardColumns = (cards: number, width: number) => Math.min(Math.max(1, Math.floor(width / NARROWEST_CARD)), cards > 4 ? Math.ceil(cards / 2) : cards);

/**
 * Reveal cards. Each card is one button as large as the card, with its answer on the back: the face and the back share
 * the card's place, and pressing the card turns it over there. The back follows its button in reading order.
 */
function drawCards(object: Extract<SlideObject, { kind: 'cards' }>, context: DrawContext, inPanel: boolean): HTMLElement {
  const { box, cards } = object;
  const full = !inPanel && box.x <= 0 && box.x + box.w >= STAGE_UNITS.width;
  const columns = cardColumns(cards.length, box.w);
  const small = box.h / Math.ceil(cards.length / columns) < LOW_CARD;
  const node = make('div', { class: `o o-cards${full ? ' is-full' : ''}${small ? ' is-small-cards' : ''}` });
  setInsets(node, box, 0, inPanel);
  if (context.slide.design === 'practice') node.append(make('p', { class: 'q-label' }, WORDS.practice));
  if (object.prompt) node.append(make('p', { class: 'cards-prompt' }, drawWords(object.prompt)));
  const list = make('ul', { class: 'cards', role: 'list' });
  list.style.setProperty('--columns', String(columns));
  for (const card of cards) {
    const backId = `back-${card.id}`;
    list.append(make('li', { class: 'card' },
      make('button', { type: 'button', class: 'card-front', 'aria-expanded': 'false', 'aria-controls': backId, 'data-card': card.id },
        make('span', { class: 'card-face' }, make('span', { class: 'label' }, drawWords(card.front)),
          make('span', { class: 'viewed-mark', hidden: !context.marks.has(card.id) }, WORDS.viewed))),
      make('p', { class: 'card-back', id: backId }, make('span', { class: 'label' }, drawWords(card.back)))));
  }
  node.append(list);
  return node;
}

/** The choices in the order to show them: mixed for each learner when the author asked, never in the editor's drawing. */
function choiceOrder<T>(choices: readonly T[], shuffle: boolean): T[] {
  const list = [...choices];
  if (!shuffle) return list;
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * A practice question: native radio buttons or tick boxes in a fieldset whose legend is the question. For sorting, each
 * statement has its own set of radio buttons, one for each group; on the slide they are the columns of a table, with
 * the groups' names over them, and in reading view each button says its group.
 */
function drawQuestion(object: Extract<SlideObject, { kind: 'question' }>, still: boolean, inPanel: boolean): HTMLElement {
  const question = object.question, sort = question.type === 'sort';
  const node = make('div', { class: `o o-question${sort ? ' is-sort' : ''}${object.box.w >= WIDE_QUESTION ? ' is-wide' : ''}`, 'data-question': object.id });
  setInsets(node, object.box, QUESTION_INSET, inPanel);
  const legend = make('legend', { class: 'q-legend' },
    make('span', { class: 'q-label' }, WORDS.practice), ' ',
    make('span', { class: 'q-prompt' }, drawWords(question.prompt)));
  const fieldset = make('fieldset', { class: 'q-set' }, legend);
  if (question.type === 'sort') {
    node.style.setProperty('--groups', String(question.groups.length));
    fieldset.append(make('div', { class: 'q-heads', 'aria-hidden': 'true' }, ...question.groups.map(group => make('span', { class: 'q-head' }, drawWords(group.name)))));
    const list = make('ul', { class: 'q-items', role: 'list' });
    for (const item of question.items) {
      const textId = `item-text-${item.id}`, putId = `item-put-${item.id}`;
      list.append(make('li', { class: 'q-item', 'data-item': item.id },
        make('p', { class: 'q-item-text', id: textId }, drawWords(item.text)),
        make('div', { class: 'q-places', role: 'radiogroup', 'aria-labelledby': `${textId} ${putId}` },
          make('span', { class: 'sr-only', id: putId }, WORDS.putInGroup),
          ...question.groups.map(group => {
            const id = `group-${item.id}-${group.id}`;
            return make('span', { class: 'q-cell', 'data-group': group.id },
              make('input', { type: 'radio', id, name: `item-${item.id}`, value: group.id }),
              make('label', { for: id }, make('span', { class: 'q-cell-name' }, group.name)),
              make('span', { class: 'q-mark', 'aria-hidden': 'true' }));
          })),
        // On the slide the table's places say the verdict; a statement's own feedback is a line under it.
        make('p', { class: `q-feedback${item.feedback ? '' : ' is-in-table'}`, id: `feedback-${item.id}`, hidden: true })));
    }
    fieldset.append(list);
  } else {
    if (question.type === 'choose-all' && question.sayHowMany) legend.append(' ', make('span', { class: 'q-how-many' }, WORDS.chooseHowMany(question.choices.filter(choice => choice.fits).length)));
    const list = make('ul', { class: 'q-choices', role: 'list' });
    for (const choice of choiceOrder(question.choices, Boolean(question.shuffle) && !still)) {
      const inputId = `choice-${choice.id}`;
      list.append(make('li', { class: 'q-choice', 'data-choice': choice.id },
        make('input', { type: question.type === 'choose-one' ? 'radio' : 'checkbox', id: inputId, name: `q-${object.id}`, value: choice.id }),
        make('label', { for: inputId }, drawWords(choice.text)),
        make('p', { class: 'q-feedback', id: `feedback-${choice.id}`, hidden: true })));
    }
    fieldset.append(list);
  }
  node.append(fieldset, make('div', { class: 'q-actions' },
    make('button', { type: 'button', class: 'button primary q-check' }, WORDS.check),
    make('button', { type: 'button', class: 'button secondary q-show', hidden: true }, WORDS.showAnswer),
    make('p', { class: 'q-note', hidden: true })));
  return node;
}

/** Sets a CSS variable to the first of `sizes` at which `fits` finds room for the words, or else to the last. Says whether they fit. */
function firstThatFits(node: HTMLElement, name: string, sizes: readonly number[], fits: () => boolean): boolean {
  for (const size of sizes) {
    node.style.setProperty(name, String(size));
    if (fits()) return true;
  }
  return false;
}

/** Runs `measure` with an object, and the panel it is in, on show: what is not shown yet has no size to measure. */
function onShow(node: HTMLElement, measure: () => void): void {
  const panel = node.closest<HTMLElement>('.panel');
  const closed = panel instanceof HTMLDialogElement && !panel.open ? panel : null;
  const hidden = [node, panel].filter(entry => entry?.hidden);
  for (const entry of hidden) entry!.hidden = false;
  closed?.setAttribute('open', '');
  measure();
  closed?.removeAttribute('open');
  for (const entry of hidden) entry!.hidden = true;
}

/** Runs `measure` with other words in some parts of a question, then puts back what was there. */
function withWords(parts: readonly (readonly [HTMLElement | null, string])[], measure: () => void): void {
  const kept = parts.flatMap(([part, words]) => {
    if (!part) return [];
    const was = { part, nodes: [...part.childNodes], hidden: part.hidden };
    part.hidden = false;
    part.textContent = words;
    return [was];
  });
  measure();
  for (const { part, nodes, hidden } of kept) { part.replaceChildren(...nodes); part.hidden = hidden; }
}

type ChoiceQuestion = Exclude<Extract<SlideObject, { kind: 'question' }>['question'], { type: 'sort' }>;

/** The most feedback a learner can have open at once: every choice's, or, where one is chosen, the answer's and the longest other. */
function mostFeedback(question: ChoiceQuestion): ChoiceQuestion['choices'] {
  if (question.type === 'choose-all') return question.choices;
  const longest = [...question.choices].sort((a, b) => b.feedback.length - a.feedback.length);
  const answer = question.choices.find(choice => choice.fits);
  return [answer, longest.find(choice => choice !== answer)].filter(choice => choice !== undefined);
}

/** Sets a few large words to the size at which they read best: the largest of `sizes` at which they fit, or one a little smaller, but no less than `least`, where all of `parts` break into much better lines. */
function firstThatReadsWell(node: HTMLElement, name: string, sizes: readonly number[], least: number, parts: readonly HTMLElement[], fits: () => boolean): boolean {
  let best = 0, lowest = Infinity;
  sizes.filter(size => size >= least).forEach((size, step) => {
    node.style.setProperty(name, String(size));
    if (!fits()) return;
    const cost = step * .04 + parts.reduce((sum, part) => sum + Math.max(0, (linesFor(part)?.score ?? 1) - .3), 0) / parts.length;
    if (cost < lowest) { best = size; lowest = cost; }
  });
  return firstThatFits(node, name, best ? [best] : sizes, fits);
}

/** Whether nothing in a box reaches past its right edge. */
const across = (node: HTMLElement) => node.scrollWidth <= node.clientWidth + 1;
/** The height a box has for what is in it, between its own paddings. */
function heightInside(node: HTMLElement): number {
  const { paddingTop, paddingBottom } = getComputedStyle(node);
  return node.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
}

/**
 * Sets the words of both sides of a set of cards as large as every card has room for. Cards in a small box stand in
 * the columns that leave the words most room, down to one column of low, wide cards.
 */
function fitCards(node: HTMLElement): boolean {
  const list = node.querySelector<HTMLElement>('.cards')!;
  const hasRoom = (side: string) => () => [...node.querySelectorAll<HTMLElement>(side)].every(face => {
    const words = face.querySelector<HTMLElement>('.label')!;
    return words.offsetHeight <= heightInside(face) + 1 && across(words);
  });
  const arrange = (columns: number) => {
    list.style.setProperty('--columns', String(columns));
    node.classList.toggle('is-one-column', columns === 1 && node.classList.contains('is-small-cards'));
    const front = firstThatReadsWell(node, '--front', FRONT_SIZES, 36, [...node.querySelectorAll<HTMLElement>('.card-face .label')], hasRoom('.card-face'));
    const back = firstThatFits(node, '--back', BACK_SIZES, hasRoom('.card-back'));
    return { columns, fits: front && back, size: Math.min(Number(node.style.getPropertyValue('--front')), Number(node.style.getPropertyValue('--back')) + 8) };
  };
  const most = cardColumns(node.querySelectorAll('.card').length, Number(node.style.getPropertyValue('--w')));
  if (!node.classList.contains('is-small-cards')) return arrange(most).fits;
  const ways = Array.from({ length: most }, (_, n) => arrange(most - n));
  const best = ways.reduce((a, b) => (Number(b.fits) - Number(a.fits) || b.size - a.size) > 0 ? b : a);
  return arrange(best.columns).fits;
}

/**
 * Sets the words of a question as large as they fit, with its feedback open and both its buttons and its note showing,
 * so checking an answer never runs out of room.
 */
function fitQuestion(node: HTMLElement, object: Extract<SlideObject, { kind: 'question' }>): boolean {
  const question = object.question;
  const find = (selector: string) => node.querySelector<HTMLElement>(selector)!;
  const all = (selector: string) => [...node.querySelectorAll<HTMLElement>(selector)];
  const feedback = (id: string, words: string) => [node.querySelector<HTMLElement>(`#feedback-${id}`), `${WORDS.notFit}. ${words}`] as const;
  const legend = find('.q-legend'), prompt = find('.q-prompt'), list = find('.q-choices,.q-items'), actions = find('.q-actions'), show = find('.q-show');
  const wide = node.classList.contains('is-wide'), sort = question.type === 'sort';
  const checked = question.type === 'sort'
    ? [...question.items.flatMap(item => (item.feedback || !wide ? [feedback(item.id, `${WORDS.belongsIn(question.groups[0].name)} ${item.feedback ?? ''}`)] : [])),
      ...all('.q-mark').map(mark => [mark, WORDS.belongsHere] as const)]
    : [[find('.q-note'), WORDS.alsoFits] as const, ...mostFeedback(question).map(choice => feedback(choice.id, choice.feedback))];
  if (!wide) {
    const inBox = () => node.scrollHeight <= node.clientHeight + 1 && across(node);
    let fits = false;
    withWords(checked, () => { fits = firstThatFits(node, '--answers', ANSWER_SIZES, inBox); });
    // In a small box the question itself comes first; reading view opens if its feedback then runs past the box.
    return fits || firstThatFits(node, '--answers', ANSWER_SIZES, inBox);
  }
  const rows = [...list.children] as HTMLElement[], gap = parseFloat(getComputedStyle(list).rowGap) || 0;
  const units = (count: number) => count * node.clientWidth / object.box.w;
  const listHasRoom = (spare = 0) => rows.reduce((sum, row) => sum + row.getBoundingClientRect().height + gap + units(spare), -gap) <= heightInside(list) + 1 && rows.every(across);
  const hidden = show.hidden, results: boolean[] = [];
  show.hidden = false;
  // Rows share out the height that is left; while they are measured each is only as high as its words.
  node.classList.add('is-measured');
  withWords(checked, () => {
    if (sort) {
      // A column has room for its group's name and for every verdict; the question keeps clear of the band's edges.
      results.push(firstThatFits(node, '--column', COLUMN_WIDTHS, () => all('.q-head').every(across) && all('.q-mark').every(mark => mark.offsetWidth + units(16) <= mark.parentElement!.clientWidth)));
      results.push(firstThatFits(node, '--prompt', PROMPT_SIZES.slice(2), () => prompt.offsetHeight + units(20) <= legend.clientHeight && across(prompt)));
    } else results.push(firstThatReadsWell(node, '--prompt', PROMPT_SIZES, 36, [prompt], () => legend.offsetTop + legend.offsetHeight <= actions.offsetTop && across(prompt)));
    if (!sort) results.push(firstThatFits(node, '--answers', ANSWER_SIZES, () => listHasRoom()));
    else {
      // A table reads best with each statement on one line, so a size with fewer lines comes before a larger one. Its
      // rows stand close only where the smallest size needs it.
      const lines = () => all('.q-item-text').reduce((sum, text) => sum + Math.round(text.offsetHeight / parseFloat(getComputedStyle(text).lineHeight)), 0);
      let best = ANSWER_SIZES[ANSWER_SIZES.length - 1], fewest = Infinity;
      for (const size of ANSWER_SIZES.slice(0, -1)) {
        node.style.setProperty('--answers', String(size));
        if (listHasRoom(8) && lines() < fewest) { best = size; fewest = lines(); }
      }
      results.push(firstThatFits(node, '--answers', [best], () => listHasRoom()));
    }
  });
  node.classList.remove('is-measured');
  show.hidden = hidden;
  return results.every(Boolean);
}

/**
 * Sets the words of a slide's practice as large as they fit on the stage; in reading view every size comes from the
 * learner's own text size. Practice with too many words for the smallest size is marked and then runs past its box,
 * which is what checkFit and the builder's check look for.
 */
function fitPractice(stage: HTMLElement, slide: LearnerSlide): void {
  if (stage.classList.contains('is-reading') || !stage.clientWidth) return;
  const objects = [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)];
  for (const node of stage.querySelectorAll<HTMLElement>('.o-cards,.o-question')) onShow(node, () => {
    const object = objects.find(entry => entry.id === node.dataset.object);
    node.classList.remove('is-overfull');
    const fits = object?.kind === 'question' ? fitQuestion(node, object) : fitCards(node);
    node.classList.toggle('is-overfull', !fits);
  });
}

function drawVideo(object: Extract<SlideObject, { kind: 'video' }>, context: DrawContext): HTMLElement {
  const item = context.media.get(object.media);
  const poster = object.poster ? context.media.get(object.poster)?.src : undefined;
  const video = make('video', { controls: true, preload: 'metadata', playsinline: true, src: item?.src, poster, 'aria-label': item?.title ?? object.name });
  const node = make('div', { class: 'o o-video' }, video);
  if (item?.transcript?.length) {
    node.append(make('details', { class: 'video-words' }, make('summary', {}, WORDS.clipWords), ...item.transcript.map(text => make('p', {}, text))));
  }
  return node;
}

// ----- Where lines break -----

/** A word, or several that stay together: its width, the height it stands at, and the place in the page where it starts. */
type Piece = { text: string; width: number; middle: number; at: { text: Text; from: number } };

/** Words a line should not end on, because the next word belongs with them: the strongest ties first. */
const TIED = /^[(“"]?(a|an|the|its|their|our|your|his|her|my|each|every|any|no|\p{L}+’s)$/iu;
const JOINED = /^[(“"]?(this|that|these|those|to|of|in|on|by|for|with|from|at|as|into|between|through|without|within|instead|up|and|or|but|nor|so|if|whether|while|until|because|is|are|be|was|were|has|have|had|do|does|did|may|can|will|must|should|would|not|vs\.|only|just|next|last|more|most|less|too|all|some|both|other|such|same|who|what|which|when|where|how|why|than|we|they|you|i|\p{L}+n’t|\p{L}+’(ll|re|ve))$/iu;
/** Words a line should not start with, because they belong to the word before them, and words that open a new part of a sentence, so a line starts well with them. */
const FOLLOWS = /^((out|down|off|back|away|them|us|me)\b|(in|on|up|over) (if|and|or|when)\b)/i;
const OPENS = /^(to|in|on|by|for|with|from|at|into|about|between|through|without|before|after|and|or|but|that|who|which|so|if|because|while|until|when|where|than|instead|as)$/i;
const CAPITAL = /^\p{Lu}/u, STOP = /[:.?!][”"’)]?$/;

/** The words of a paragraph as pieces that are never parted, and the width of a space between them; nothing where a piece is on two lines. */
function piecesOf(node: HTMLElement): { pieces: Piece[]; space: number } | null {
  const pieces: Piece[] = [], range = document.createRange(), texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let space = 0, goesOn = false;
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    for (const part of text.data.matchAll(text.parentElement?.closest('.whole') ? /[^]+/g : /[ \n\t]+|[^ \n\t]+/g)) {
      range.setStart(text, part.index);
      range.setEnd(text, part.index + part[0].length);
      const { width, top, height } = range.getBoundingClientRect();
      if (!part[0].trim()) { space = Math.max(space, width); goesOn = false; continue; }
      if (range.getClientRects().length !== 1) return null;
      const last = pieces[pieces.length - 1];
      if (goesOn && last) { last.text += part[0]; last.width += width; } else pieces.push({ text: part[0], width, middle: top + height / 2, at: { text, from: part.index } });
      goesOn = !part[0].endsWith('—');
    }
  }
  return { pieces, space };
}

/**
 * Where a few words break into lines that read best, no wider than `room` and no more of them than are needed: lines
 * about as long as each other, a last line that is not very short, a new line after a comma or a stop rather than
 * after "the" or "to". `starts` are the pieces that start a new line; the lower the score, the better they read.
 */
function bestLines({ pieces, space }: { pieces: Piece[]; space: number }, room: number): { starts: number[]; score: number } | null {
  const count = pieces.length;
  const ends = pieces.reduce<number[]>((sums, piece) => [...sums, sums[sums.length - 1] + piece.width + space], [0]);
  const width = (from: number, to: number) => ends[to] - ends[from] - space;
  // The fewest lines the words from each piece on can take.
  const fewest = Array<number>(count + 1).fill(0);
  for (let from = count - 1; from >= 0; from--) {
    let to = from + 1;
    while (to < count && width(from, to + 1) <= room) to++;
    fewest[from] = 1 + fewest[to];
  }
  if (fewest[0] > MOST_LINES || count > MOST_PIECES) return null;
  let best = { starts: [] as number[], score: fewest[0] === 1 ? 0 : Infinity };
  const score = (starts: readonly number[]) => {
    const lines = [0, ...starts].map((from, i) => width(from, starts[i] ?? count)), widest = Math.max(...lines);
    const runsOn = [0, ...starts].filter((from, i) => pieces.slice(from, (starts[i] ?? count) - 1).some(piece => STOP.test(piece.text))).length;
    const uneven = lines.slice(0, -1).reduce((sum, line, i) => sum + (1 - line / widest) ** 2 * (i ? 1.25 : 1), 0) + Math.max(0, .6 - lines[lines.length - 1] / widest) * 1.5;
    return starts.reduce((sum, start) => {
      const before = pieces[start - 1].text, next = pieces[start].text;
      const ends = TIED.test(before) ? .2 : JOINED.test(before) ? .12 : STOP.test(before) ? -.25 : /[,;—][”"’)]?$/.test(before) ? -.15 : CAPITAL.test(before) && CAPITAL.test(next) && !JOINED.test(next) ? .1 : 0;
      return sum + ends + (FOLLOWS.test(`${next} ${pieces[start + 1]?.text ?? ''}`) ? .3 : OPENS.test(next) ? -.06 : 0);
    }, uneven + runsOn * .1);
  };
  const search = (from: number, starts: number[]) => {
    const left = fewest[0] - starts.length;
    if (left === 1) {
      const now = score(starts);
      if (now < best.score) best = { starts, score: now };
      return;
    }
    for (let to = from + 1; to < count && width(from, to) <= room; to++) if (fewest[to] <= left - 1 && fewest[to] > 0) search(to, [...starts, to]);
  };
  if (fewest[0] > 1) search(0, []);
  return best;
}

/** The width the words of a paragraph have. */
function roomFor(node: HTMLElement): number {
  const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth } = getComputedStyle(node);
  return [paddingLeft, paddingRight, borderLeftWidth, borderRightWidth].reduce((room, part) => room - parseFloat(part), node.getBoundingClientRect().width) + .05;
}

/** The best lines for a paragraph as it stands now, or nothing where they are left to the browser: longer texts, words too long for a line, links, and values that change. */
function linesFor(node: HTMLElement): { pieces: Piece[]; starts: number[]; score: number } | null {
  if (!node.clientWidth || node.querySelector('a,[data-value]')) return null;
  const found = piecesOf(node);
  if (!found) return null;
  if (found.pieces.every(piece => Math.abs(piece.middle - found.pieces[0].middle) < 2)) return { pieces: found.pieces, starts: [], score: 0 };
  const best = bestLines(found, roomFor(node));
  return best && { pieces: found.pieces, ...best };
}

const BLOCKS = ':is(.o-text,.o-shape) :is(p,li,h2,h3),.title-words,:is(.o-button,.card) .label,.q-prompt,.q-choice label,.q-item-text';
/** A list's row on a ruled list holds its words in one piece beside its mark. */
const wordsIn = (block: HTMLElement) => block.querySelector<HTMLElement>(':scope > .row-words') ?? block;

/** Takes out the places where lines were made to break, so the words can be measured again. */
function mendLines(around: HTMLElement): void {
  for (const mark of around.querySelectorAll('.line-break')) { const words = mark.parentNode!; mark.remove(); words.normalize(); }
}

/** Breaks the lines of a slide's shorter texts where they read best. Reading view leaves them to the browser. */
function breakLines(stage: HTMLElement, objects: Iterable<HTMLElement> = stage.querySelectorAll<HTMLElement>('.o-title,.o-text,.o-shape,.o-button,.o-cards,.o-question')): void {
  if (stage.classList.contains('is-reading') || !stage.clientWidth) return;
  for (const object of objects) onShow(object, () => {
    const found = [...object.querySelectorAll<HTMLElement>(BLOCKS)].map(block => ({ block, high: block.offsetHeight, lines: linesFor(wordsIn(block)) }));
    // From the last place to the first, because a break parts the text it is in.
    for (const { lines } of found) for (const start of [...(lines?.starts ?? [])].reverse()) {
      const { text, from } = lines!.pieces[start].at;
      (from ? text.splitText(from) : text).before(make('span', { class: 'line-break' }));
    }
    // Where a line is a hair too long after all, the browser would add one: it breaks these words itself.
    for (const { block, high } of found) if (block.offsetHeight > high + 1) mendLines(block);
  });
}

/** Everything about a slide's words that has to be measured. */
function fitWords(stage: HTMLElement, slide: LearnerSlide): void {
  mendLines(stage);
  fitPractice(stage, slide);
  breakLines(stage);
  measuredAt.set(stage, stage.clientWidth);
}
/** How wide each stage was when its words were measured: a stage of another size is measured again. */
const measuredAt = new WeakMap<HTMLElement, number>();

/** Whether another ruled list stands beside this one, from the same height down to the same height: their rows then line up. */
const besideRows = (object: SlideObject, around: readonly SlideObject[]): boolean =>
  around.some(other => other !== object && (other.kind === 'text' || other.kind === 'shape') && other.ruled && other.box.y === object.box.y && other.box.h === object.box.h);

/** How the words of a text or a shape are drawn: large enough for the colour of headings, ruled into rows, with open boxes before them. */
const wordClasses = (object: Extract<SlideObject, { kind: 'text' | 'shape' }>, slide: LearnerSlide): string => [
  typeof object.size === 'number' && object.size >= DISPLAY_SIZE ? ' is-display' : '',
  typeof object.size === 'number' && object.size >= POSTER_SIZE ? ' is-poster' : '',
  object.ruled ? ' is-ruled' : '',
  object.ruled && besideRows(object, objectsAround(object, slide)) ? ' is-level' : '',
  object.marks === 'box' ? ' marks-box' : '',
].join('');

/** Whether an object is so close to the edge of the slide, or of the panel it is in, that a focus ring around it would be cut. */
function atEdge({ box }: SlideObject, panel?: SlideObject['box']): boolean {
  const { x, y, w, h } = panel ?? { x: 0, y: 0, w: STAGE_UNITS.width, h: STAGE_UNITS.height };
  return Math.min(box.x - x, box.y - y, x + w - box.x - box.w, y + h - box.y - box.h) < (panel ? RING_ROOM_IN_PANEL : RING_ROOM);
}

/** One object. `level` is the heading level its own headings start at; `panel` is the area of the panel it is in. */
function drawObject(object: SlideObject, context: DrawContext, level: number, panel?: SlideObject['box']): HTMLElement {
  let node: HTMLElement;
  switch (object.kind) {
    case 'title':
      node = make('h1', { class: 'o o-title', tabindex: '-1', id: 'slide-title' });
      break;
    case 'text':
      node = make('div', { class: `o o-text${typeof object.size === 'string' ? ` size-${object.size}` : ''}${object.align === 'center' ? ' align-center' : ''}${wordClasses(object, context.slide)}` });
      if (typeof object.size === 'number') node.style.setProperty('--size', String(object.size));
      break;
    case 'shape': {
      const described = !object.paragraphs && object.description;
      // A small shape (a number mark, a dot) holds its words in its middle; a line knows which way it runs.
      const small = Math.min(object.box.w, object.box.h) < SMALL_SHAPE;
      const classes = [
        `o o-shape shape-${object.shape}`,
        typeof object.size === 'string' ? `size-${object.size}` : '',
        small ? 'is-small' : '',
        object.align === 'center' || (small && object.align !== 'start') ? 'align-center' : '',
        object.dashed ? 'is-dashed' : '',
        object.stroke && object.shape === 'arrow' ? 'is-thin' : '',
        object.shape === 'arrow' && object.direction ? `to-${object.direction}` : '',
        object.shape === 'line' && object.box.h > object.box.w ? 'is-upright' : '',
        // Words on a field that runs to the slide's edge keep to the title's margin.
        object.paragraphs && !panel && object.shape === 'rectangle' && object.box.x <= 0 ? 'at-left' : '',
        object.paragraphs && !panel && object.shape === 'rectangle' && object.box.x + object.box.w >= STAGE_UNITS.width ? 'at-right' : '',
      ].filter(Boolean).join(' ') + wordClasses(object, context.slide);
      node = make('div', { class: classes, role: described ? 'img' : undefined, 'aria-label': described ? object.description : undefined });
      if (object.fill) { node.dataset.fill = object.fill; node.style.setProperty('--fill', `var(--sw-${object.fill})`); node.style.setProperty('--on-fill', `var(--sw-${object.fill}-text)`); }
      if (object.outline) node.style.setProperty('--shape-outline', `var(--sw-${object.outline})`);
      if (object.stroke) node.style.setProperty('--stroke', String(object.stroke));
      if (typeof object.size === 'number') node.style.setProperty('--size', String(object.size));
      break;
    }
    case 'picture':
      node = make('img', { class: `o o-picture fit-${object.fit}`, decoding: 'async' });
      if (object.focus) node.style.objectPosition = object.focus;
      break;
    case 'button': {
      const opens = object.when.flatMap(rule => [...rule.then, ...(rule.otherwise ?? [])]).find(action => action.do === 'show-panel');
      const opened = opens && opens.do === 'show-panel' ? context.slide.panels.find(entry => entry.id === opens.panel) : undefined;
      node = make('button', {
        type: 'button', class: `o o-button button ${object.style}${object.box.h >= TALL_BUTTON ? ' is-tall' : ''}`, 'data-button': object.id,
        'aria-controls': opened ? `panel-${opened.id}` : undefined,
        'aria-expanded': opened?.kind === 'panel' ? 'false' : undefined,
        'aria-haspopup': opened?.kind === 'dialog' ? 'dialog' : undefined,
      });
      break;
    }
    case 'cards':
      node = drawCards(object, context, Boolean(panel));
      break;
    case 'question':
      node = drawQuestion(object, context.inert, Boolean(panel));
      break;
    case 'video':
      node = drawVideo(object, context);
      break;
  }
  node.dataset.object = object.id;
  node.dataset.kind = object.kind;
  placeBox(node, object.box, panel);
  if (atEdge(object, panel)) node.classList.add('at-edge');
  if (object.cue) node.dataset.cue = String(object.cue);
  if (!isShown(object, context.visit)) node.hidden = true;
  fillObject(node, object, context, level);
  return node;
}

function drawPanel(panel: LearnerPanel, context: DrawContext, reached: readonly string[]): HTMLElement {
  const headingId = `panel-heading-${panel.id}`;
  const node = panel.kind === 'dialog'
    ? make('dialog', { class: 'panel is-dialog', id: `panel-${panel.id}`, 'aria-labelledby': headingId, 'data-panel': panel.id })
    : make('div', { class: 'panel', id: `panel-${panel.id}`, role: 'region', 'aria-labelledby': headingId, 'data-panel': panel.id, hidden: true });
  placeBox(node, panel.area);
  // The heading and Close come first, so the learner hears what opened and can leave at once.
  node.append(make('div', { class: 'panel-head' },
    make('h2', { class: 'panel-heading', id: headingId, tabindex: '-1' }, panel.heading),
    make('button', { type: 'button', class: 'button secondary panel-close', 'data-close': panel.id }, WORDS.close)));
  const objects = new Map(panel.objects.map(object => [object.id, object]));
  for (const object of panel.objects) if (!reached.includes(object.id)) node.append(decorative(drawObject(object, context, 3, panel.area)));
  for (const id of reached) {
    const object = objects.get(id);
    if (object) node.append(drawObject(object, context, 3, panel.area));
  }
  if (panel.narration) {
    node.append(make('div', { class: 'panel-foot' }, make('button', { type: 'button', class: 'button secondary panel-play', 'data-panel-play': panel.id }, WORDS.panelNarration)));
  }
  // While a modal panel is open, screen readers hear only it: the player's announcements go here then.
  if (panel.kind === 'dialog') node.append(make('p', { class: 'sr-only dialog-status', role: 'status' }));
  return node;
}

/**
 * Objects are drawn in reading order, but they stack in the order the slide lists them: back to front. Panels sit
 * above the slide's own objects.
 */
function stackObjects(stage: HTMLElement, slide: LearnerSlide): void {
  const stack = (objects: readonly { id: string }[]) => objects.forEach((object, index) => {
    const node = stage.querySelector<HTMLElement>(`[data-object="${object.id}"]`);
    if (node) node.style.zIndex = String(index + 1);
  });
  stack(slide.objects);
  slide.panels.forEach((panel, index) => {
    const node = stage.querySelector<HTMLElement>(`[data-panel="${panel.id}"]`);
    if (node) node.style.zIndex = String(slide.objects.length + 1 + index);
    stack(panel.objects);
  });
}

/** Shown on the stage, left out of the reading order and of reading view. */
function decorative(node: HTMLElement): HTMLElement {
  node.classList.add('decor');
  node.setAttribute('aria-hidden', 'true');
  if (node instanceof HTMLImageElement) node.alt = '';
  for (const control of node.querySelectorAll('a,button,input,select,video')) control.setAttribute('tabindex', '-1');
  return node;
}

// ----- Reading view: the same elements as one column -----

type Box = SlideObject['box'];
const boxesMeet = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const overlap = (a: Box, b: Box): Box => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y };
};
const liesIn = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
/** A shape that holds a colour other things can stand on. */
const isField = (object: SlideObject): object is Extract<SlideObject, { kind: 'shape' }> =>
  object.kind === 'shape' && Boolean(object.fill) && (object.shape === 'rectangle' || object.shape === 'rounded');
/** A shape that is a drawing: a screen reader hears its description. */
const isDrawing = (object: SlideObject): boolean => object.kind === 'shape' && !object.paragraphs && Boolean(object.description);

/**
 * What each object stands on, for reading view: the field under it on the slide, or else the title bar or the slide
 * itself. A drawing stands on what is under its first corner: other fields may cross it. A rectangle that reaches the
 * edge of the slide or its title bar is such a field too, and so are words in the colour of the field under them. Any
 * other shape with words is a box on what is under it.
 */
function groundObjects(stage: HTMLElement, slide: LearnerSlide): void {
  const title = slide.objects.find(object => object.kind === 'title');
  const bar = title && slide.titleBar.endsWith('-bar') ? { box: title.box, colour: slide.titleBar === 'navy-bar' ? 'navy' : 'green' } : undefined;
  slide.objects.forEach((object, i) => {
    const node = stage.querySelector<HTMLElement>(`[data-object="${object.id}"]`);
    if (!node) return;
    const { box } = object, reaches = reachesEdge(box, slide), part = isDrawing(object) ? 0 : .5;
    const holds = (outer: Box) => boxesMeet({ x: box.x + box.w * part, y: box.y + box.h * part, w: 1, h: 1 }, outer) && outer.w * outer.h >= box.w * box.h;
    const under = slide.objects.slice(0, i).reverse().find(entry => isField(entry) && holds(entry.box));
    let on = under?.kind === 'shape' && under.fill ? under.fill : bar && holds(bar.box) ? bar.colour : slide.background;
    if (object.kind === 'shape' && object.paragraphs && (object.fill || object.outline)) {
      if (object.fill && object.shape === 'rectangle' && !object.outline && (object.fill === on || reaches)) on = object.fill;
      else node.classList.add('is-boxed');
    }
    if (object.kind === 'question') on = 'light';
    if (object.kind === 'picture') node.classList.toggle(reaches && object.fit === 'fill' ? 'is-wide' : 'is-small', (reaches && object.fit === 'fill') || box.w < SMALL_PICTURE);
    node.dataset.on = on;
  });
  for (const node of stage.querySelectorAll<HTMLElement>('.practice-tag,.o-title.is-unseen')) node.dataset.on = node.matches('.practice-tag') && bar ? bar.colour : slide.background;
}

/** Whether a box reaches the edge of the slide, or the title bar over it. */
function reachesEdge(box: Box, slide: LearnerSlide): boolean {
  const title = slide.titleBar.endsWith('-bar') ? slide.objects.find(object => object.kind === 'title')?.box : undefined;
  const top = title ? title.y + title.h : 0, foot = box.y + box.h;
  return box.x <= 0 || box.x + box.w >= STAGE_UNITS.width || foot >= STAGE_UNITS.height || (box.y <= top && foot > top);
}

/**
 * Draws a described drawing again inside its own element, for reading view: the shapes and words that stand in its box,
 * and its own shape if it has one. It is framed by what can be seen of them; a field that runs on to the slide's edge
 * is cut a little outside the drawing's box, and one under all of it is what the drawing stands on already. Fields that
 * together run from edge to edge of the slide, or fill all of a drawing at its edge, run from edge to edge of the column
 * too. Words the learner reads on their own are drawn with it where they lie in it, and are then only heard where they
 * stand.
 */
function drawAgain(stage: HTMLElement, node: HTMLElement, drawing: SlideObject, slide: LearnerSlide): void {
  const parts = slide.objects.flatMap(object => {
    const original = stage.querySelector<HTMLElement>(`:scope > [data-object="${object.id}"]`);
    if (!original || (object.kind !== 'shape' && object.kind !== 'text') || !boxesMeet(object.box, drawing.box)) return [];
    if (object === drawing) return object.kind === 'shape' && (object.fill || object.outline || object.shape === 'arrow') ? [{ object, original }] : [];
    if (original.classList.contains('decor')) return isField(object) && object.fill === node.dataset.on && liesIn(drawing.box, object.box) ? [] : [{ object, original }];
    return object.paragraphs && liesIn(object.box, drawing.box) ? [{ object, original }] : [];
  });
  const around = { x: drawing.box.x - FIELD_ROOM, y: drawing.box.y - FIELD_ROOM, w: drawing.box.w + 2 * FIELD_ROOM, h: drawing.box.h + 2 * FIELD_ROOM };
  // A field over the lower part of a shape hides it: half a circle is a pair of shoulders. Where the field has the
  // colour it stands on, hiding is all it does.
  const covers = slide.objects.filter(isField);
  const seen = parts.flatMap(({ object, original }) => {
    const { box } = object;
    if (isField(object) && [original.dataset.on, node.dataset.on].includes(object.fill) && !object.outline && !object.paragraphs) return [];
    if (isField(object) && reachesEdge(box, slide)) return [overlap(box, around)];
    const cover = covers.find(entry => {
      const over = entry.box;
      return slide.objects.indexOf(entry) > slide.objects.indexOf(object) && over.x <= box.x && over.x + over.w >= box.x + box.w
        && over.y > box.y && over.y < box.y + box.h && over.y + over.h >= box.y + box.h;
    });
    return [cover ? { ...box, h: cover.box.y - box.y } : box];
  });
  if (!seen.length) return;
  const ends = parts.filter(({ object }) => isField(object) && reachesEdge(object.box, slide)).map(({ object }) => object.box);
  const across = ends.some(box => box.x <= 0) && ends.some(box => box.x + box.w >= STAGE_UNITS.width);
  const filled = !across && reachesEdge(drawing.box, slide)
    && ends.map(box => overlap(box, drawing.box)).reduce((sum, box) => sum + box.w * box.h, 0) >= drawing.box.w * drawing.box.h * .99;
  node.classList.toggle('is-across', across || filled);
  const x = across ? 0 : Math.min(...seen.map(box => box.x)), y = Math.min(...seen.map(box => box.y));
  const w = across ? STAGE_UNITS.width : Math.max(...seen.map(box => box.x + box.w)) - x;
  const frame = filled ? drawing.box : { x, y, w, h: Math.max(...seen.map(box => box.y + box.h)) - y };
  const figure = make('span', { class: 'figure', 'aria-hidden': 'true' });
  placeBox(figure, frame, frame);
  node.style.setProperty('--figure', String(frame.w));
  for (const { object, original } of parts) {
    const copy = original.cloneNode(object !== drawing) as HTMLElement;
    copy.classList.remove('decor', 'is-waiting', 'is-heard', 'is-drawn');
    for (const part of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'role', 'aria-label', 'aria-hidden', 'data-object', 'data-cue', 'data-join']) part.removeAttribute(name);
    placeBox(copy, object.box, frame);
    if (object !== drawing && !original.classList.contains('decor')) original.dataset.drawnIn = drawing.id;
    figure.append(copy);
  }
  node.append(figure);
}

/** The room that the words of a part take up on the screen. */
function wordsOf(part: HTMLElement): DOMRect {
  const words = document.createTreeWalker(part, NodeFilter.SHOW_TEXT), range = document.createRange(), lines: DOMRect[] = [];
  while (words.nextNode()) {
    if (!words.currentNode.nodeValue?.trim()) continue;
    range.selectNodeContents(words.currentNode);
    lines.push(range.getBoundingClientRect());
  }
  if (!lines.length) return part.getBoundingClientRect();
  const left = Math.min(...lines.map(line => line.left)), top = Math.min(...lines.map(line => line.top));
  return new DOMRect(left, top, Math.max(...lines.map(line => line.right)) - left, Math.max(...lines.map(line => line.bottom)) - top);
}

/** The styles that `growWords` sets on a part of a drawing. */
const GROWN = ['font-size', 'width', 'height', 'left', 'top'];

/** Whether two places on the screen have more than an edge in common. */
function meet(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
}

/**
 * Sets the small words of a drawing `least` pixels large. Says whether they still fit: inside their own shapes, inside
 * the drawing with `air` above and below them, and clear of each other and of the sides of the box that holds them. A
 * label with no shape of its own takes the room it needs around its middle, as long as it covers no shape that it was
 * clear of before. Where the side of an outline passes close to its letters, it hides that side too, and the end of it
 * under the letters.
 */
function growWords(figure: HTMLElement, words: HTMLElement[], small: HTMLElement[], least: number, air: number): boolean {
  const past = (part: HTMLElement) => Math.max(part.scrollWidth - part.clientWidth, part.scrollHeight - part.clientHeight);
  const within = (middle: number, length: number, room: number) => `${Math.max(0, Math.min(middle - length / 2, room - length))}px`;
  const shapes = ([...figure.children] as HTMLElement[]).filter(part => !part.matches('.o-text')), held: [HTMLElement, HTMLElement][] = [];
  for (const part of small) {
    for (const name of GROWN) part.style.removeProperty(name);
    const own = wordsOf(part), clear = shapes.filter(shape => !meet(own, shape.getBoundingClientRect()));
    for (const box of shapes.filter(shape => shape.matches('.shape-rectangle,.shape-rounded') && shape.style.getPropertyValue('--fill'))) {
      const room = box.getBoundingClientRect();
      if (own.left >= room.left && own.right <= room.right && own.top >= room.top && own.bottom <= room.bottom) held.push([part, box]);
    }
    const before = past(part), middle = [part.offsetLeft + part.offsetWidth / 2, part.offsetTop + part.offsetHeight / 2];
    part.style.fontSize = `${least}px`;
    if (past(part) <= Math.max(1, before)) continue;
    if (!part.classList.contains('o-text')) return false;
    if (part.scrollWidth > part.clientWidth + 1) { part.style.width = 'max-content'; part.style.left = within(middle[0], part.offsetWidth, figure.clientWidth); }
    part.style.height = 'auto';
    part.style.top = within(middle[1], part.offsetHeight, figure.clientHeight);
    part.classList.add('is-grown');
    const room = part.getBoundingClientRect();
    const covers = (place: DOMRect) => clear.some(shape => meet(place, shape.getBoundingClientRect()));
    if (covers(room)) return false;
    const beside = least * LABEL_GROUND, wider = new DOMRect(room.x - beside, room.y, room.width + 2 * beside, room.height + beside);
    part.classList.toggle('is-over', !covers(wider) && shapes.filter(shape => !shape.style.getPropertyValue('--fill')).map(shape => shape.getBoundingClientRect())
      .some(outline => meet(wider, outline) && [outline.left, outline.right].some(side => side > wider.left && side < wider.right)));
  }
  for (const [part, box] of held) {
    const own = wordsOf(part), room = box.getBoundingClientRect();
    if (own.left < room.left + LABEL_ROOM || own.right > room.right - LABEL_ROOM) return false;
  }
  const edge = figure.getBoundingClientRect(), rooms = words.map(wordsOf);
  return !rooms.some((a, i) => a.left < edge.left - 1 || a.right > edge.right + 1 || a.top < edge.top + air - 1 || a.bottom > edge.bottom - air + 1 || rooms.some((b, j) => j > i && meet(a, b)));
}

/**
 * Finds the drawing in a part the room it needs: inside the column's margins, or else nearly to its edges, or else with
 * its small words set larger. A drawing of nothing but boxes, lines and words, such as a table, may grow taller for
 * them. Says whether its words can then be read.
 */
function fitDrawing(node: HTMLElement, least: number): boolean {
  const figure = node.querySelector<HTMLElement>('.figure');
  if (!figure) return false;
  const parts = [...figure.children] as HTMLElement[], words = parts.filter(part => part.textContent?.trim());
  const sizes = () => words.map(part => Math.min(...[...part.querySelectorAll('p,li,h2,h3')].map(entry => parseFloat(getComputedStyle(entry).fontSize))));
  const upright = parts.every(part => part.matches('.o-text,.shape-rectangle,.shape-rounded,.shape-line'));
  figure.style.removeProperty('--tall');
  figure.classList.remove('is-taller');
  for (const part of words) { part.classList.remove('is-grown', 'is-over'); for (const name of GROWN) part.style.removeProperty(name); }
  const tallest = DRAWN_HEIGHT * parseFloat(getComputedStyle(document.documentElement).fontSize);
  if (upright && node.classList.contains('is-across') && figure.clientHeight > tallest) figure.style.setProperty('--tall', String(tallest / figure.clientHeight));
  for (const bleeds of [false, true]) {
    node.classList.toggle('is-bled', bleeds);
    if (sizes().every(size => size > least - .01)) return true;
  }
  const small = words.filter((_, i) => sizes()[i] <= least - .01);
  const fits = (upright ? [1, 1.25, 1.5, 1.75, 2] : [1]).some(tall => {
    figure.style.setProperty('--tall', String(tall));
    figure.classList.toggle('is-taller', tall > 1);
    return growWords(figure, words, small, least, upright ? least / 2 : 0);
  });
  node.classList.toggle('is-bled', fits);
  return fits;
}

/** How large the first words of a part look: their size in pixels, and more where they are bold. */
function loudness(part: HTMLElement): number {
  const words = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    if (!words.currentNode.nodeValue?.trim()) continue;
    const look = getComputedStyle(words.currentNode.parentElement as HTMLElement);
    return parseFloat(look.fontSize) * (Number(look.fontWeight) >= 600 ? 1.3 : 1);
  }
  return 0;
}

/**
 * Lays the column out. Each drawing is drawn as wide as there is room for, or else its description stands there in
 * words. Then every part on show says how it joins the one before it: "start" opens another field, "next" follows in
 * the same one, "near" belongs to the words just before it, and "rule" is another of the same kind. The first two in a
 * field tell which belong together: a loud line with quieter ones under it, a quiet line that announces a loud one, or,
 * where they are as loud as each other, none.
 */
function layColumn(stage: HTMLElement, slide: LearnerSlide): void {
  if (!stage.classList.contains('is-reading')) {
    for (const figure of stage.querySelectorAll('.figure')) figure.remove();
    for (const node of stage.querySelectorAll('.is-drawn,.is-heard,.is-bled')) node.classList.remove('is-drawn', 'is-heard', 'is-bled');
    return;
  }
  const body = parseFloat(getComputedStyle(stage).fontSize);
  for (const drawing of slide.objects.filter(isDrawing)) {
    const node = stage.querySelector<HTMLElement>(`:scope > [data-object="${drawing.id}"]:not(.decor)`);
    if (!node) continue;
    if (!node.querySelector('.figure')) drawAgain(stage, node, drawing, slide);
    node.classList.toggle('is-drawn', Boolean(node.querySelector('.figure')));
    if (!fitDrawing(node, body * DRAWN_WORDS)) node.classList.remove('is-drawn');
    for (const other of stage.querySelectorAll(`[data-drawn-in="${drawing.id}"]`)) other.classList.toggle('is-heard', node.classList.contains('is-drawn'));
  }
  let before: HTMLElement | null = null, firstPair = 1;
  for (const part of [...stage.children] as HTMLElement[]) {
    if (part.matches('.decor,.is-heard,dialog:not([open])') || part.hidden) continue;
    if (part.matches('.panel')) part.dataset.on = before?.dataset.on ?? slide.background;
    const plain = [before, part].every(entry => entry?.matches('.o-text,.o-shape:not(.is-boxed,[role="img"])'));
    const louder = plain && before ? loudness(part) / loudness(before) : 1;
    if (before?.dataset.join === 'start' || before?.dataset.join === 'next') firstPair = louder;
    part.dataset.join = !before || before.dataset.on !== part.dataset.on || before.matches('.is-wide,.is-across.is-drawn,.o-question') || part.matches('.is-across.is-drawn') ? 'start'
      : !plain ? 'next'
      : (firstPair > 1.05 && louder > 1.05) || (firstPair < .95 && louder < .95) ? 'near' : 'rule';
    before = part;
  }
}

/**
 * Draws one slide into `container` and returns its stage. Objects are drawn in reading order, decorative ones first;
 * a panel's objects come straight after the button that opens it. A slide whose design shows no title still has its
 * title as a heading, read by screen readers and shown in reading view.
 */
function drawSlide(container: HTMLElement, slide: LearnerSlide, options: DrawOptions = {}): HTMLElement {
  const course = options.course ?? window.SLIDE_COURSE;
  const context: DrawContext = {
    course, slide,
    visit: options.visit ?? newVisit(course),
    place: options.place,
    marks: options.marks ?? new Set(),
    media: new Map(course.media.map(item => [item.id, item])),
    site: options.site ?? '',
    inert: Boolean(options.inert),
  };
  const stage = make('section', {
    class: `stage bg-${slide.background} title-${slide.titleBar}${options.view === 'reading' ? ' is-reading' : ''}`,
    'data-slide': slide.id, 'data-design': slide.design, 'aria-labelledby': 'slide-title',
  });
  const order = new Set(slide.order);
  const panelOf = new Map<string, LearnerPanel>();
  for (const panel of slide.panels) for (const object of panel.objects) panelOf.set(object.id, panel);

  for (const object of slide.objects) if (!order.has(object.id)) stage.append(decorative(drawObject(object, context, 2)));
  const title = slide.objects.find(object => object.kind === 'title' && order.has(object.id));
  if (!title) stage.append(make('h1', { class: 'o o-title is-unseen', tabindex: '-1', id: 'slide-title' }, slide.title));
  const drawn = new Set<string>();
  const base = new Map(slide.objects.map(object => [object.id, object]));
  for (const id of slide.order) {
    const object = base.get(id);
    if (object) { stage.append(drawObject(object, context, 2)); continue; }
    const panel = panelOf.get(id);
    if (panel && !drawn.has(panel.id)) {
      drawn.add(panel.id);
      stage.append(drawPanel(panel, context, slide.order.filter(entry => panelOf.get(entry) === panel)));
    }
  }
  for (const panel of slide.panels) if (!drawn.has(panel.id)) stage.append(drawPanel(panel, context, slide.order.filter(entry => panelOf.get(entry) === panel)));
  // A practice slide says so in its title bar. The question or the cards carry the same words for screen readers, so
  // the tag itself is for the eye only.
  if (slide.design === 'practice' && title) {
    stage.style.setProperty('--title-h', String(title.box.h));
    stage.classList.add('has-practice-tag');
    stage.querySelector('#slide-title')?.after(make('p', { class: 'practice-tag', 'aria-hidden': 'true' }, make('span', {}, WORDS.practice)));
  }
  stackObjects(stage, slide);
  groundObjects(stage, slide);
  if (context.inert) stage.inert = true;
  container.replaceChildren(stage);
  // Words are measured in the course's own letters: once more, if these were still on their way.
  fitWords(stage, slide);
  if (document.fonts.status === 'loading') void document.fonts.ready.then(() => { if (stage.isConnected) fitWords(stage, slide); });
  return stage;
}

window.SlidePlayer = { drawSlide, newVisit };

// ---------------------------------------------------------------------------------------------------------------
// The player

function readSettings(storage: Storage | null): PlayerSettings {
  try {
    const saved = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? '{}') as Partial<PlayerSettings>;
    const settings = { ...DEFAULT_SETTINGS };
    if ([100, 125, 150, 200].includes(Number(saved.textSize))) settings.textSize = Number(saved.textSize) as PlayerSettings['textSize'];
    if (saved.reading === 'auto' || saved.reading === 'on') settings.reading = saved.reading;
    for (const key of ['narrateEach', 'captions', 'reduceMotion'] as const) if (typeof saved[key] === 'boolean') settings[key] = saved[key];
    if (saved.captionSize === 'normal' || saved.captionSize === 'large' || saved.captionSize === 'larger') settings.captionSize = saved.captionSize;
    return settings;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function startPlayer(): void {
  const course = window.SLIDE_COURSE;
  const root = document.documentElement;
  const site = root.dataset.site ?? '';
  // The owner's preview (the Slide builder): nothing is kept past the visit, not even settings, and it opens at the
  // slide and in the view the owner chose.
  const preview = root.hasAttribute('data-preview');
  let storage: Storage | null = null;
  if (!preview) try { storage = window.localStorage; } catch { storage = null; }

  const order = courseOrder(course);
  const entries: { slide: LearnerSlide; section: LearnerSection }[] = [];
  for (const section of course.sections) for (const slide of section.slides) entries.push({ slide, section });
  const media = new Map(course.media.map(item => [item.id, item]));
  const index = courseIndex(course);
  const { store, notRecording } = openStore(window, course.id, preview);
  const progress = readProgress(store, course, index);
  const settings = readSettings(storage);
  if (preview && root.dataset.view === 'reading') settings.reading = 'on';
  const visit = newVisit(course);
  for (const id of progress.viewed) visit.viewed.add(id);

  let screen: 'start' | 'slide' | 'end' = 'start';
  let current = 0;
  let returnTo: string | null = null;
  // The button that went to this slide, so "Back to" can put the focus on it again.
  let returnButton: { slide: string; button: string } | null = null;
  let narrationChosen = false;
  let revealAll = false;
  let overflowing = false;
  let stage: HTMLElement | null = null;
  let narrating: { kind: 'slide' } | { kind: 'panel'; panel: string } = { kind: 'slide' };
  const openers = new Map<string, HTMLElement>();
  const inertUnder = new Map<string, HTMLElement[]>();
  let finished = false;

  // The page: header (written by scripts/slides/page.ts), the course bar, the slide, captions and controls.
  const main = document.getElementById('main') as HTMLElement;
  const notice = document.getElementById('copy-notice');
  const exitButton = document.getElementById('exit-course') as HTMLButtonElement | null;
  const status = make('p', { class: 'sr-only', role: 'status', id: 'player-status' });
  /**
   * Says words to screen readers: in the player's status line, or, while a modal dialog is open (where screen readers
   * hear only the dialog), in that dialog's own status line.
   */
  const say = (words: string) => {
    const modal = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].reverse().find(node => {
      try { return node.matches(':modal'); } catch { return false; }
    });
    const region = modal?.querySelector<HTMLElement>('.dialog-status') ?? status;
    region.textContent = '';
    window.setTimeout(() => { region.textContent = words; }, 50);
  };

  const button = (label: string, attributes: Attributes = {}) => make('button', { type: 'button', class: 'button secondary', ...attributes }, label);
  const quiet = (label: string, attributes: Attributes = {}) => button(label, { class: 'button quiet', ...attributes });
  const contentsButton = quiet(WORDS.contents, { id: 'open-contents', 'aria-haspopup': 'dialog' });
  const slideTextButton = quiet(WORDS.slideText, { id: 'open-slide-text', 'aria-haspopup': 'dialog' });
  const viewButton = quiet(WORDS.readingView, { id: 'view-toggle' });
  const settingsButton = quiet(WORDS.settings, { id: 'open-settings', 'aria-haspopup': 'dialog' });
  const moreButton = quiet(WORDS.more, { id: 'open-more', 'aria-haspopup': 'dialog' });
  // Above the slide: the course, and what a learner can open at any time.
  const bar = make('div', { class: 'player-bar' },
    make('p', { class: 'player-course' }, course.shortTitle ?? course.title),
    make('div', { class: 'player-tools' }, contentsButton, slideTextButton, viewButton, settingsButton, moreButton));

  // The slide and, joined to it, one line that says where the learner is. Captions take that line's place while a
  // recording plays, so nothing under the slide is ever empty and nothing moves when a caption comes.
  const area = make('div', { class: 'slide-area', id: 'slide-area' });
  const frame = make('div', { class: 'frame' });
  const sectionName = make('p', { class: 'player-section', id: 'player-section' });
  const captionBand = make('div', { class: `caption-band size-${settings.captionSize}`, id: 'caption-band', hidden: true });
  const counter = make('p', { class: 'slide-count', id: 'slide-count' });
  const progressLine = make('span', { class: 'section-progress', 'aria-hidden': 'true' }, make('span', {}));
  const under = make('div', { class: 'under', hidden: true }, progressLine, sectionName, captionBand, counter);
  area.append(frame, under);

  // Under the slide: the recording's controls where the slide has one, then Previous and Next.
  const previousButton = button(WORDS.previous, { id: 'previous' });
  const nextButton = button(WORDS.next, { id: 'next', class: 'button primary' });
  const backButton = button('', { id: 'back-to', hidden: true });
  const playButton = button(WORDS.play, { id: 'play' });
  const restartButton = quiet(WORDS.restart, { id: 'restart' });
  const position = make('input', { type: 'range', id: 'position', min: '0', max: '1', step: '1', value: '0' });
  const timeText = make('span', { class: 'time', 'aria-hidden': 'true' });
  const captionsButton = quiet(WORDS.captions, { id: 'captions-toggle', 'aria-pressed': String(settings.captions) });
  const everythingButton = button(WORDS.showEverything, { id: 'show-everything', hidden: true });
  const narrationRow = make('div', { class: 'controls-row narration-row', hidden: true },
    playButton, restartButton,
    make('span', { class: 'position' }, make('label', { class: 'sr-only', for: 'position' }, WORDS.position), position, timeText),
    captionsButton, everythingButton);
  const controls = make('div', { class: 'controls', role: 'group', 'aria-label': WORDS.slideControls },
    narrationRow,
    make('div', { class: 'controls-row nav-row' }, backButton, previousButton, nextButton));
  const audio = make('audio', { preload: 'none' });
  main.replaceChildren(bar, area, controls, status, audio);
  const narrator = makeNarrator(audio);

  // Dialogs: Contents, Settings, More and Slide text. Focus goes to the heading and back to the opener on close.
  const dialogs = new Map<string, { node: HTMLDialogElement; body: HTMLElement; heading: HTMLElement }>();
  const dialog = (id: string, title: string) => {
    const heading = make('h2', { id: `${id}-heading`, tabindex: '-1' }, title);
    const body = make('div', { class: 'dialog-body' });
    const node = make('dialog', { class: 'player-dialog', id, 'aria-labelledby': `${id}-heading` },
      make('div', { class: 'dialog-head' }, heading, make('button', { type: 'button', class: 'button secondary dialog-close' }, WORDS.close)),
      body, make('p', { class: 'sr-only dialog-status', role: 'status' }));
    node.querySelector('.dialog-close')!.addEventListener('click', () => node.close());
    document.body.append(node);
    dialogs.set(id, { node, body, heading });
    return { node, body, heading };
  };
  let dialogOpener: HTMLElement | null = null;
  const openDialog = (id: string, opener: HTMLElement) => {
    const entry = dialogs.get(id)!;
    dialogOpener = opener;
    entry.node.showModal();
    entry.heading.focus();
  };
  for (const [, entry] of [['', dialog('contents', WORDS.contents)], ['', dialog('settings', WORDS.settings)], ['', dialog('more', WORDS.more)], ['', dialog('slide-text', WORDS.slideText)]] as const) {
    entry.node.addEventListener('close', () => { if (dialogOpener?.isConnected) dialogOpener.focus(); dialogOpener = null; });
  }

  // ----- Views -----

  const textLarger = () => settings.textSize > 100;
  /** The width the stage could have: the page's column, whichever view is showing. */
  const available = () => {
    const style = getComputedStyle(main);
    return main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  };
  const narrow = () => available() > 0 && available() < READING_BELOW;
  const readingWanted = () => settings.reading === 'on' || textLarger() || narrow() || overflowing;

  function applySettings(): void {
    root.style.fontSize = settings.textSize === 100 ? '' : `${settings.textSize}%`;
    root.classList.toggle('reduce-motion', settings.reduceMotion);
    captionBand.className = `caption-band size-${settings.captionSize}`;
    captionsButton.setAttribute('aria-pressed', String(settings.captions));
    try { storage?.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* kept for this visit */ }
  }

  /**
   * Gives the stage its width. In slide view that is the room across or the room the window's height leaves between
   * the bar above the slide and the controls under it, whichever is less, so the slide and its controls show
   * together. It is never narrower than the width reading view starts at: a shorter window scrolls instead.
   */
  let underRoom = 0;
  function fitStage(): void {
    if (screen !== 'slide' || !stage || stage.classList.contains('is-reading')) { main.style.removeProperty('--stage-px'); return; }
    const across = available();
    if (!(across > 0)) return;
    // The line under the slide keeps the most room it has needed on this slide, so a long caption never resizes the slide twice.
    underRoom = Math.max(underRoom, under.offsetHeight);
    const top = frame.getBoundingClientRect().top;
    const below = main.getBoundingClientRect().bottom - under.getBoundingClientRect().bottom + underRoom;
    const room = window.innerHeight - (top + window.scrollY) - below - 1;
    const byHeight = Math.floor(room * STAGE_UNITS.width / STAGE_UNITS.height);
    const width = Math.max(Math.min(across, READING_BELOW), Math.min(across, STAGE_MAX, byHeight));
    main.style.setProperty('--stage-px', `${Math.floor(width)}px`);
    // Words are measured for the slide's size. Where their size on the screen changes, so can the best place to break a
    // line, and whether they all fit.
    if (measuredAt.get(stage) !== stage.clientWidth) {
      fitWords(stage, slideNow());
      window.requestAnimationFrame(checkFit);
    }
  }

  /** Puts the stage in the view it should have now. Returns true when the view changed. */
  function applyView(): boolean {
    if (!stage) return false;
    const reading = readingWanted();
    const changed = stage.classList.contains('is-reading') !== reading;
    stage.classList.toggle('is-reading', reading);
    document.body.classList.toggle('reading', reading);
    // Slide view is only offered where it can be shown.
    viewButton.hidden = !reading ? false : (textLarger() || narrow() || overflowing) && settings.reading !== 'on';
    viewButton.textContent = reading ? WORDS.slideView : WORDS.readingView;
    // Words are measured for the slide, and left to the browser in a column.
    if (changed) measuredAt.delete(stage);
    fitStage();
    if (!measuredAt.has(stage)) fitWords(stage, slideNow());
    if (reading || changed) layColumn(stage, slideNow());
    if (changed) refreshPanels();
    return changed;
  }

  /** In slide view, objects whose words run past their box send the slide to reading view. */
  function checkFit(): void {
    if (!stage || screen !== 'slide' || settings.reading === 'on' || textLarger() || narrow()) return;
    if (overflowing) return;
    // Until the course's own letters arrive the browser shows others, and those say nothing about the room the words need.
    if (document.fonts.status === 'loading') { void document.fonts.ready.then(() => window.requestAnimationFrame(checkFit)); return; }
    // Titles are left out: a title's box is drawn by its design, and a long title shows in full in reading view.
    const over = [...stage.querySelectorAll<HTMLElement>('.o:not(.decor):not([hidden]):not(.o-title)')].some(node =>
      node.scrollHeight > node.clientHeight + 2 || node.scrollWidth > node.clientWidth + 2);
    if (over) {
      overflowing = true;
      if (applyView()) say(WORDS.readingFits);
    }
  }

  new ResizeObserver(() => { if (applyView()) say(stage?.classList.contains('is-reading') ? WORDS.readingOn : WORDS.slideOn); }).observe(main);
  window.addEventListener('resize', fitStage);

  // ----- Drawing a screen -----

  const place = (): Place => ({ slides: order.slides, index: current, cameFrom: returnTo });
  const slideNow = () => entries[current]?.slide;

  function drawCurrent(): void {
    const slide = slideNow();
    overflowing = false;
    revealAll = false;
    underRoom = 0;
    openers.clear();
    inertUnder.clear();
    stage = drawSlide(frame, slide, { course, visit, place: place(), marks: progress.marks, site, view: readingWanted() ? 'reading' : 'slide' });
    for (const video of stage.querySelectorAll<HTMLVideoElement>('video')) {
      const object = slide.objects.find(entry => entry.id === video.parentElement?.dataset.object);
      const item = object?.kind === 'video' ? media.get(object.media) : undefined;
      const captions = item?.captions ? media.get(item.captions)?.cues : undefined;
      if (captions) addVideoCaptions(video, captions, settings.captions);
    }
    applyView();
    window.requestAnimationFrame(checkFit);
  }

  /** Where a slide is: its section, its place in the section, and how many slides the section has. */
  const placeIn = (at: number) => {
    const section = entries[at].section;
    return { section, n: section.slides.indexOf(entries[at].slide) + 1, of: section.slides.length };
  };

  function updateCounter(): void {
    const onSlide = screen === 'slide';
    // A learner reads where they are in the lesson, not in the whole course: "Slide 3 of 16", with the lesson named.
    const here = onSlide ? placeIn(current) : null;
    const sections = course.sections.length > 1;
    counter.textContent = here ? (sections ? WORDS.slideOf(here.n, here.of) : WORDS.slideOf(current + 1, entries.length)) : '';
    counter.hidden = !onSlide;
    sectionName.textContent = here && sections ? here.section.title : '';
    (progressLine.firstElementChild as HTMLElement).style.width = here ? `${(sections ? here.n / here.of : (current + 1) / entries.length) * 100}%` : '0';
    under.hidden = !onSlide;
    controls.hidden = screen === 'start';
    previousButton.hidden = screen === 'start';
    nextButton.hidden = screen === 'end';
    nextButton.textContent = screen === 'start' ? WORDS.begin : current === entries.length - 1 ? WORDS.finish : WORDS.next;
    const back = returnTo ? entries.find(entry => entry.slide.id === returnTo) : undefined;
    backButton.hidden = !(onSlide && back);
    if (back) backButton.textContent = WORDS.backTo(back.slide.title);
    slideTextButton.hidden = !onSlide;
    viewButton.hidden = viewButton.hidden || !onSlide;
  }

  function save(): boolean {
    if (finished) return false;
    const narration = narrating.kind === 'slide' ? narrator.state() : null;
    const slide = slideNow();
    if (screen === 'slide' && slide && narration?.ready) {
      if (narration.time > 0.5 && narration.time < narration.duration - 1) progress.places.set(slide.id, narration.time);
      else progress.places.delete(slide.id);
    }
    progress.at = screen === 'slide' ? slide.id : '';
    for (const id of visit.viewed) progress.viewed.add(id);
    return store.write(progress.at, packProgress(progress, index), allViewed(order.main, progress.viewed));
  }

  function showSlide(target: number, options: { from?: string | null; focus?: boolean } = {}): void {
    if (screen === 'slide') save();
    closeAllPanels(false);
    screen = 'slide';
    current = Math.max(0, Math.min(entries.length - 1, target));
    returnTo = options.from ?? null;
    const slide = slideNow();
    visit.viewed.add(slide.id);
    document.body.dataset.screen = 'slide';
    document.title = `${slide.title} - ${course.title}`;
    drawCurrent();
    loadNarration();
    updateCounter();
    fitStage();
    save();
    if (options.focus !== false) (stage?.querySelector<HTMLElement>('#slide-title'))?.focus();
    if (narrationChosen && settings.narrateEach) void narrator.play();
  }

  function showStart(): void {
    if (screen === 'slide') save();
    closeAllPanels(false);
    narrator.load(undefined, undefined, undefined);
    screen = 'start';
    stage = null;
    document.body.dataset.screen = 'start';
    document.body.classList.remove('reading');
    document.title = course.title;
    const cover = course.cover ? media.get(course.cover.media) : undefined;
    const anyRecording = course.sections.some(section => section.slides.some(slide => slide.narration?.media));
    const page = make('section', { class: 'page start-page', 'aria-labelledby': 'slide-title' });
    const savedAt = course.resume === 'offer' && progress.at ? entries.findIndex(entry => entry.slide.id === progress.at) : -1;
    if (savedAt >= 0) {
      const banner = make('div', { class: 'resume' },
        make('p', {}, course.sections.length > 1
          ? WORDS.welcomeBackIn(placeIn(savedAt).section.title, placeIn(savedAt).n, entries[savedAt].slide.title)
          : WORDS.welcomeBack(savedAt + 1, entries[savedAt].slide.title)),
        make('div', { class: 'button-row' },
          button(WORDS.continue, { class: 'button primary', 'data-start': 'continue' }),
          button(WORDS.startOver, { 'data-start': 'over' })));
      page.append(banner);
    }
    if (cover?.src) page.append(make('img', { class: 'cover', src: cover.src, alt: course.cover?.alt ?? cover.alt ?? '', width: cover.width ? String(cover.width) : undefined, height: cover.height ? String(cover.height) : undefined }));
    const words = make('div', { class: 'start-words' }, make('h1', { id: 'slide-title', tabindex: '-1' }, course.title), make('p', { class: 'summary' }, course.summary));
    const begin = make('div', { class: 'start-begin' });
    if (course.minutes) begin.append(make('p', { class: 'minutes' }, WORDS.minutes(course.minutes)));
    begin.append(make('div', { class: 'button-row begin' },
      ...(anyRecording
        ? [button(WORDS.beginNarration, { class: 'button primary', 'data-start': 'narration' }), button(WORDS.beginQuiet, { 'data-start': 'quiet' })]
        : [button(WORDS.begin, { class: 'button primary', 'data-start': 'quiet' })])));
    page.append(make('div', { class: 'start-body' }, words, begin));
    frame.replaceChildren(page);
    narrationRow.hidden = true;
    captionBand.hidden = true;
    everythingButton.hidden = true;
    updateCounter();
    fitStage();
    page.querySelector<HTMLElement>('h1')!.focus();
  }

  function showEnd(): void {
    save();
    closeAllPanels(false);
    narrator.load(undefined, undefined, undefined);
    screen = 'end';
    stage = null;
    returnTo = null;
    document.body.dataset.screen = 'end';
    document.body.classList.remove('reading');
    document.title = `${WORDS.endTitle} - ${course.title}`;
    const page = make('section', { class: 'page end-page', 'aria-labelledby': 'slide-title' },
      make('h1', { id: 'slide-title', tabindex: '-1' }, WORDS.endTitle),
      make('p', {}, WORDS.endText));
    const missing = entries.filter(entry => !entry.slide.extra && !visit.viewed.has(entry.slide.id));
    if (missing.length) {
      page.append(make('p', {}, WORDS.notOpened), make('ul', { class: 'not-opened' },
        ...missing.map(entry => make('li', {}, button(entry.slide.title, { class: 'button link', 'data-go': entry.slide.id })))));
    }
    page.append(make('div', { class: 'button-row' }, button(WORDS.lastSlide, { 'data-go': entries[entries.length - 1].slide.id })));
    frame.replaceChildren(page);
    narrationRow.hidden = true;
    captionBand.hidden = true;
    everythingButton.hidden = true;
    updateCounter();
    fitStage();
    page.querySelector<HTMLElement>('h1')!.focus();
  }

  const goTo = (id: string, from: string | null = null) => {
    const target = entries.findIndex(entry => entry.slide.id === id);
    if (target >= 0) showSlide(target, { from });
  };

  // ----- Narration -----

  function captionsFor(narration: LearnerNarration | undefined): readonly Cue[] | undefined {
    return narration?.captions ? media.get(narration.captions)?.cues : undefined;
  }

  function loadNarration(): void {
    const slide = slideNow();
    narrating = { kind: 'slide' };
    const narration = slide.narration;
    const recording = narration?.media ? media.get(narration.media) : undefined;
    narrator.load(narration, recording, captionsFor(narration), progress.places.get(slide.id) ?? 0);
    narrationRow.hidden = !recording?.src;
    showNarration(narrator.state());
  }

  function timedObjects(): HTMLElement[] {
    return stage ? [...stage.querySelectorAll<HTMLElement>('[data-cue]')] : [];
  }

  /** Captions, controls and timed objects follow the recording. Timed objects wait for their sentence only while it plays. */
  function showNarration(state: NarrationState): void {
    if (screen !== 'slide') return;
    playButton.textContent = state.playing ? (narrating.kind === 'panel' ? WORDS.pausePanelNarration : WORDS.pause) : WORDS.play;
    const duration = Math.max(1, Math.ceil(state.duration));
    position.max = String(duration);
    position.value = String(Math.floor(state.time));
    const valueText = WORDS.positionText(clock(state.time), clock(state.duration));
    position.setAttribute('aria-valuetext', valueText);
    timeText.textContent = valueText;
    const narration = narrating.kind === 'slide' ? slideNow().narration : slideNow().panels.find(panel => narrating.kind === 'panel' && panel.id === narrating.panel)?.narration;
    const cues = captionsFor(narration);
    captionBand.hidden = !(settings.captions && state.ready && cues?.length);
    // A caption shows once the recording has started, and stays while it is paused. Until then, and between
    // captions, the line under the slide says where the learner is.
    const text = state.playing || state.time > 0 ? state.cue?.text ?? '' : '';
    if (captionBand.dataset.text !== text) {
      captionBand.dataset.text = text;
      captionBand.replaceChildren(...text.split('\n').flatMap((line, i) => (i ? [make('span', { class: 'caption-break' }, ' '), line] : [line])));
    }
    const captioned = !captionBand.hidden && text !== '';
    if (under.classList.contains('has-caption') !== captioned) {
      under.classList.toggle('has-caption', captioned);
      fitStage();
    }
    let waiting = 0;
    const following = state.playing && narrating.kind === 'slide' && !revealAll && !stage?.classList.contains('is-reading');
    for (const node of timedObjects()) {
      const wait = following && Number(node.dataset.cue) - 1 > state.sentence;
      node.classList.toggle('is-waiting', wait);
      if (wait) waiting++;
    }
    everythingButton.hidden = waiting === 0;
    if (state.failed) say(WORDS.narrationUnavailable);
  }
  narrator.onChange(showNarration);

  async function playOrPause(): Promise<void> {
    const state = narrator.state();
    if (state.playing) {
      narrator.pause();
      if (narrating.kind === 'slide') narrationChosen = false;
      return;
    }
    narrationChosen = true;
    await narrator.play();
  }

  function playPanelNarration(panelId: string): void {
    const panel = slideNow().panels.find(entry => entry.id === panelId);
    const narration = panel?.narration;
    const recording = narration?.media ? media.get(narration.media) : undefined;
    if (!panel || !recording) { say(WORDS.noRecording); return; }
    if (narrating.kind === 'panel' && narrating.panel === panelId && narrator.state().playing) { narrator.pause(); return; }
    save();
    narrating = { kind: 'panel', panel: panelId };
    narrator.load(narration, recording, captionsFor(narration));
    narrationRow.hidden = false;
    void narrator.play();
  }

  /** "Play narration" on a button: the narration of the panel the button is in, when it has one, or else the slide's. */
  function playNarrationFor(node: HTMLElement): void {
    const panelId = node.closest<HTMLElement>('.panel')?.dataset.panel;
    const panel = panelId ? slideNow().panels.find(entry => entry.id === panelId) : undefined;
    if (panel?.narration) {
      if (narrating.kind === 'panel' && narrating.panel === panel.id) { void narrator.play(); return; }
      playPanelNarration(panel.id);
      return;
    }
    narrationChosen = true;
    if (narrating.kind !== 'slide') loadNarration();
    void narrator.play();
  }

  // ----- Panels and dialogs on the slide -----

  const objectOnSlide = (id: string): SlideObject | undefined => {
    const slide = slideNow();
    return slide.objects.find(object => object.id === id) ?? slide.panels.flatMap(panel => panel.objects).find(object => object.id === id);
  };

  /** A panel open on the stage covers the objects beneath it; they are set aside until it closes. */
  function refreshPanels(): void {
    if (!stage) return;
    const reading = stage.classList.contains('is-reading');
    for (const nodes of inertUnder.values()) for (const node of nodes) node.inert = false;
    inertUnder.clear();
    const unit = frame.clientWidth / STAGE_UNITS.width;
    for (const node of stage.querySelectorAll<HTMLElement>('.panel')) {
      const panel = slideNow().panels.find(entry => entry.id === node.dataset.panel);
      if (!panel) continue;
      const open = node instanceof HTMLDialogElement ? node.open : !node.hidden;
      if (node instanceof HTMLDialogElement && node.open) {
        // A dialog's size follows the stage it belongs to, in pixels, since it is drawn above the page.
        node.style.setProperty('--unit', `${unit}px`);
        const modal = node.matches(':modal');
        if (reading === modal) {
          // The view changed while it was open: open it again the way this view shows it.
          node.close();
          if (reading) node.show(); else node.showModal();
          node.querySelector<HTMLElement>('.panel-heading')?.focus();
        }
      }
      if (!open || reading || node instanceof HTMLDialogElement) continue;
      const covered = [...stage.children].filter((child): child is HTMLElement => {
        if (!(child instanceof HTMLElement) || child === node || child.classList.contains('panel') || child === openers.get(panel.id)) return false;
        const object = objectOnSlide(child.dataset.object ?? '');
        return Boolean(object && boxesMeet(object.box, panel.area));
      });
      for (const child of covered) child.inert = true;
      inertUnder.set(panel.id, covered);
    }
    if (reading) layColumn(stage, slideNow());
  }

  function openPanel(panelId: string, opener: HTMLElement): void {
    if (!stage) return;
    const node = stage.querySelector<HTMLElement>(`[data-panel="${panelId}"]`);
    if (!node) return;
    closeAllPanels(false, panelId);
    openers.set(panelId, opener);
    if (node instanceof HTMLDialogElement) {
      node.style.setProperty('--unit', `${frame.clientWidth / STAGE_UNITS.width}px`);
      if (stage.classList.contains('is-reading')) node.show(); else node.showModal();
    } else {
      node.hidden = false;
      opener.setAttribute('aria-expanded', 'true');
    }
    refreshPanels();
    node.querySelector<HTMLElement>('.panel-heading')?.focus();
    window.requestAnimationFrame(checkFit);
  }

  function closePanel(node: HTMLElement, returnFocus = true): void {
    const panelId = node.dataset.panel ?? '';
    if (node instanceof HTMLDialogElement) { if (node.open) node.close(); }
    else node.hidden = true;
    const opener = openers.get(panelId);
    opener?.setAttribute('aria-expanded', opener.hasAttribute('aria-expanded') ? 'false' : '');
    if (opener && !opener.hasAttribute('aria-haspopup') && opener.getAttribute('aria-expanded') === '') opener.removeAttribute('aria-expanded');
    if (narrating.kind === 'panel' && narrating.panel === panelId) loadNarration();
    refreshPanels();
    if (returnFocus && opener?.isConnected) opener.focus();
  }

  /** The panels and dialogs open on the slide now. A closed dialog has no hidden attribute, so each is asked. */
  function openPanels(): HTMLElement[] {
    return stage ? [...stage.querySelectorAll<HTMLElement>('.panel')].filter(node => (node instanceof HTMLDialogElement ? node.open : !node.hidden)) : [];
  }

  function closeAllPanels(returnFocus: boolean, except?: string): void {
    if (!stage) return;
    for (const node of stage.querySelectorAll<HTMLElement>('.panel')) {
      if (node.dataset.panel === except) continue;
      const open = node instanceof HTMLDialogElement ? node.open : !node.hidden;
      if (open) closePanel(node, returnFocus);
    }
  }

  // ----- What the learner does on a slide -----

  function redrawObject(id: string): void {
    if (!stage) return;
    const node = stage.querySelector<HTMLElement>(`[data-object="${id}"]`);
    const object = objectOnSlide(id);
    if (!node || !object) return;
    const inPanel = Boolean(node.closest('.panel'));
    const context: DrawContext = { course, slide: slideNow(), visit, place: place(), marks: progress.marks, media, site, inert: false };
    fillObject(node, object, context, inPanel ? 3 : 2);
    breakLines(stage, [node]);
  }

  function redrawValues(): void {
    if (!stage) return;
    for (const node of stage.querySelectorAll<HTMLElement>('[data-value]')) {
      const data = valueOf(visit, node.dataset.value ?? '', place());
      if (data !== undefined) node.textContent = valueWords(data);
    }
  }

  /** A file's title and what it is, which tells two files of one title apart: "Planning sheet (Word)", or with its size, "Planning sheet (Word, 164 KB)". */
  const fileWords = (download: LearnerCourse['downloads'][number], withSize = false) => {
    const item = media.get(download.media), about = item ? [WORDS.fileKinds[item.type], withSize ? WORDS.fileSize(item.bytes) : ''].filter(Boolean).join(', ') : '';
    return about ? `${download.title} (${about})` : download.title;
  };

  /**
   * The link that gives a learner one of the course's files, under the file's own name. Where a browser shows a file
   * rather than saving it, as with a PDF in a copy opened from a folder, it opens beside the course, never over it.
   */
  const fileLink = (download: LearnerCourse['downloads'][number]) =>
    make('a', { href: media.get(download.media)?.src ?? '', download: download.fileName, target: '_blank', rel: 'noopener' }, fileWords(download, true));

  /** A button's download: the same as choosing the file's link under More. A preview that saves nothing answers the click itself. */
  function handOver(id: string): void {
    const download = course.downloads.find(entry => entry.id === id);
    if (!download) return;
    const link = fileLink(download);
    link.hidden = true;
    document.body.append(link);
    if (link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))) say(WORDS.yourFile(fileWords(download)));
    link.remove();
  }

  function selectObjectButton(node: HTMLElement): void {
    const object = objectOnSlide(node.dataset.button ?? '');
    if (!object || object.kind !== 'button') return;
    const effects = selectButton(object, visit, place());
    if (marksViewed(object) && !progress.marks.has(object.id)) {
      progress.marks.add(object.id);
      redrawObject(object.id);
      save();
    }
    for (const effect of effects) {
      switch (effect.kind) {
        case 'open-panel': openPanel(effect.panel, node); break;
        case 'close-panel': { const panel = node.closest<HTMLElement>('.panel') ?? openPanels()[0]; if (panel) closePanel(panel); break; }
        case 'go-to': returnButton = { slide: slideNow().id, button: object.id }; goTo(effect.slide, slideNow().id); return;
        case 'end': showEnd(); return;
        case 'show': { const shown = stage?.querySelector<HTMLElement>(`[data-object="${effect.object}"]`); if (shown) shown.hidden = false; break; }
        case 'look': redrawObject(effect.object); break;
        case 'value': redrawValues(); break;
        case 'play-narration': playNarrationFor(node); break;
        case 'download': handOver(effect.file); break;
      }
    }
    if (stage) layColumn(stage, slideNow());
    window.requestAnimationFrame(checkFit);
  }

  /** Turns a card over in its own place, or back again. Both sides were measured when the slide was drawn, so nothing else moves. */
  function turnCard(node: HTMLButtonElement): void {
    const open = node.getAttribute('aria-expanded') !== 'true';
    node.setAttribute('aria-expanded', String(open));
    node.closest('.card')?.classList.toggle('is-turned', open);
    const id = node.dataset.card ?? '';
    if (open && !progress.marks.has(id)) {
      progress.marks.add(id);
      const mark = node.querySelector<HTMLElement>('.viewed-mark');
      if (mark) mark.hidden = false;
      save();
    }
  }

  // What checking said, gathered for one polite announcement.
  let spoken: string[] = [];
  function setFeedback(id: string, verdict: string, words: string | undefined, label?: string): void {
    const node = document.getElementById(`feedback-${id}`);
    if (!node) return;
    node.replaceChildren(...(verdict ? [make('strong', {}, `${verdict}.`), ' '] : []), words ?? '');
    node.hidden = !verdict && !words;
    const row = node.closest('li');
    if (row && verdict) row.dataset.verdict = verdict === WORDS.fits ? 'fits' : 'not-fit';
    else delete row?.dataset.verdict;
    if (label && (verdict || words)) spoken.push(`${label.trim().replace(/[.!?]+$/, '')}: ${verdict ? `${verdict}. ` : ''}${words ?? ''}`.trim());
  }

  /** Feedback in place, nothing scored: each answer says whether it fits and why. */
  function checkQuestion(node: HTMLElement, showAll: boolean): void {
    const object = objectOnSlide(node.dataset.question ?? '');
    if (!object || object.kind !== 'question') return;
    const question = object.question;
    const note = node.querySelector<HTMLElement>('.q-note')!;
    const showButton = node.querySelector<HTMLElement>('.q-show')!;
    let message = '';
    spoken = [];
    if (question.type === 'sort') {
      const answers = question.items.map(item => ({ item, group: node.querySelector<HTMLInputElement>(`input[name="item-${item.id}"]:checked`)?.value ?? '' }));
      if (!showAll && answers.every(answer => !answer.group)) { message = WORDS.sortFirst; }
      else {
        for (const { item, group } of answers) {
          const right = question.groups.find(entry => entry.id === item.group)?.name ?? '';
          const answer = node.querySelector<HTMLInputElement>(`input[name="item-${item.id}"][value="${item.group}"]`);
          if (showAll && answer) answer.checked = true;
          const chosen = showAll ? item.group : group, fits = chosen === item.group;
          // The table says it in the places themselves: whether the chosen one fits, and where the statement belongs.
          for (const cell of node.querySelectorAll<HTMLElement>(`li[data-item="${item.id}"] .q-cell`)) {
            const verdict = !chosen ? undefined : cell.dataset.group === chosen ? (fits ? 'fits' : 'not-fit') : !fits && cell.dataset.group === item.group ? 'here' : undefined;
            if (verdict) cell.dataset.verdict = verdict; else delete cell.dataset.verdict;
            cell.querySelector('.q-mark')!.textContent = verdict ? { fits: WORDS.fits, 'not-fit': WORDS.notFit, here: WORDS.belongsHere }[verdict] : '';
          }
          if (!chosen) setFeedback(item.id, '', undefined);
          else setFeedback(item.id, fits ? WORDS.fits : WORDS.notFit, [showAll || !fits ? WORDS.belongsIn(right) : '', item.feedback].filter(Boolean).join(' '), item.text);
        }
        showButton.hidden = showAll || answers.every(answer => answer.group === answer.item.group);
      }
    } else {
      const chosen = question.choices.filter(choice => node.querySelector<HTMLInputElement>(`input[value="${choice.id}"]`)?.checked);
      const anyFit = question.choices.some(choice => choice.fits);
      if (!showAll && !chosen.length) { message = WORDS.chooseFirst; }
      else {
        for (const choice of question.choices) {
          const picked = chosen.includes(choice);
          if (showAll && choice.fits) {
            const input = node.querySelector<HTMLInputElement>(`input[value="${choice.id}"]`);
            if (input) input.checked = true;
            setFeedback(choice.id, WORDS.fits, choice.feedback, choice.text);
          } else if (picked) setFeedback(choice.id, anyFit ? (choice.fits ? WORDS.fits : WORDS.notFit) : '', choice.feedback, choice.text);
          else if (!showAll) setFeedback(choice.id, '', undefined);
        }
        const missed = question.choices.some(choice => choice.fits && !chosen.includes(choice));
        showButton.hidden = showAll || !anyFit || !missed;
        if (!showAll && question.type === 'choose-all' && missed && chosen.some(choice => choice.fits)) message = WORDS.alsoFits;
      }
    }
    note.textContent = message;
    note.hidden = !message;
    // Said politely while the focus stays on "Check my answer": each answer's verdict and feedback, then any note.
    const heard = [showAll ? `${WORDS.theAnswer}.` : '', ...spoken, message].filter(Boolean).join(' ');
    say(heard || WORDS.check);
    // "Show the answer" goes once it is pressed: the focus moves to the answer.
    if (showAll) node.querySelector<HTMLElement>('input:checked')?.focus();
    window.requestAnimationFrame(checkFit);
  }

  area.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button');
    if (!target || !area.contains(target)) return;
    if (target.dataset.start) {
      const choice = target.dataset.start;
      if (choice === 'narration') narrationChosen = true;
      if (choice === 'over') { progress.at = ''; showSlide(0); return; }
      if (choice === 'continue') { const saved = entries.findIndex(entry => entry.slide.id === progress.at); showSlide(Math.max(0, saved)); return; }
      showSlide(0);
      return;
    }
    if (target.dataset.go) { goTo(target.dataset.go); return; }
    if (target.dataset.button) { selectObjectButton(target); return; }
    if (target.dataset.card) { turnCard(target as HTMLButtonElement); return; }
    if (target.dataset.close) { const panel = target.closest<HTMLElement>('.panel'); if (panel) closePanel(panel); return; }
    if (target.dataset.panelPlay) { playPanelNarration(target.dataset.panelPlay); return; }
    if (target.classList.contains('q-check')) { checkQuestion(target.closest<HTMLElement>('.o-question')!, false); return; }
    if (target.classList.contains('q-show')) { checkQuestion(target.closest<HTMLElement>('.o-question')!, true); return; }
  });

  // Esc closes the panel the focus is in, and a dialog's own Esc returns focus to its opener.
  area.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const panel = (event.target as HTMLElement).closest<HTMLElement>('.panel');
    if (!panel) return;
    event.preventDefault();
    closePanel(panel);
  });
  area.addEventListener('cancel', event => {
    const panel = (event.target as HTMLElement).closest?.('.panel') as HTMLElement | null;
    if (!panel) return;
    event.preventDefault();
    closePanel(panel);
  }, true);

  // ----- Controls -----

  previousButton.addEventListener('click', () => {
    if (screen === 'end') { showSlide(entries.length - 1); return; }
    if (screen === 'slide' && current === 0) { showStart(); return; }
    showSlide(current - 1);
  });
  nextButton.addEventListener('click', () => {
    if (screen === 'start') { showSlide(0); return; }
    if (current >= entries.length - 1) { showEnd(); return; }
    showSlide(current + 1);
  });
  backButton.addEventListener('click', () => {
    if (!returnTo) return;
    const button = returnButton?.slide === returnTo ? returnButton.button : null;
    const target = entries.findIndex(entry => entry.slide.id === returnTo);
    if (target < 0) return;
    showSlide(target, { focus: !button });
    if (button) (stage?.querySelector<HTMLElement>(`[data-button="${button}"]`) ?? stage?.querySelector<HTMLElement>('#slide-title'))?.focus();
  });
  playButton.addEventListener('click', () => { void playOrPause(); });
  restartButton.addEventListener('click', () => { narrationChosen = true; narrator.restart(); });
  position.addEventListener('input', () => narrator.seek(Number(position.value)));
  captionsButton.addEventListener('click', () => {
    settings.captions = !settings.captions;
    applySettings();
    for (const video of stage?.querySelectorAll('video') ?? []) for (const track of video.textTracks) track.mode = settings.captions ? 'showing' : 'hidden';
    showNarration(narrator.state());
    say(settings.captions ? WORDS.captionsOn : WORDS.captionsOff);
  });
  everythingButton.addEventListener('click', () => {
    revealAll = true;
    showNarration(narrator.state());
    stage?.querySelector<HTMLElement>('#slide-title')?.focus();
  });
  viewButton.addEventListener('click', () => {
    const reading = stage?.classList.contains('is-reading');
    settings.reading = reading ? 'auto' : 'on';
    if (reading) overflowing = false;
    applySettings();
    applyView();
    say(stage?.classList.contains('is-reading') ? WORDS.readingOn : WORDS.slideOn);
    window.requestAnimationFrame(checkFit);
  });

  // Contents: every slide by section, the current one marked, viewed ones saying so.
  contentsButton.addEventListener('click', () => {
    const { body } = dialogs.get('contents')!;
    const nav = make('nav', { 'aria-label': WORDS.contents });
    for (const section of course.sections) {
      nav.append(make('h3', {}, section.title), make('ol', { class: 'contents-list' }, ...section.slides.map((slide, n) => {
        const at = entries.findIndex(entry => entry.slide === slide);
        const here = screen === 'slide' && at === current;
        // Numbered within the section, as the line under the slide counts them.
        return make('li', {}, make('button', { type: 'button', class: 'contents-item', 'data-contents': slide.id, 'aria-current': here ? 'page' : undefined },
          make('span', { class: 'contents-number' }, `${course.sections.length > 1 ? n + 1 : at + 1}.`), ' ', make('span', {}, slide.title),
          visit.viewed.has(slide.id) ? make('span', { class: 'viewed-mark' }, WORDS.viewed) : ''));
      })));
    }
    body.replaceChildren(nav);
    openDialog('contents', contentsButton);
  });
  dialogs.get('contents')!.body.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-contents]');
    if (!target) return;
    // The slide chosen takes focus (its title), not the Contents button.
    dialogOpener = null;
    dialogs.get('contents')!.node.close();
    goTo(target.dataset.contents ?? '');
  });

  // Settings: changes apply at once and are kept in this browser.
  settingsButton.addEventListener('click', () => {
    const { body } = dialogs.get('settings')!;
    const radios = (name: string, legend: string, options: [string, string][], current: string, hint?: string) => make('fieldset', { class: 'setting' },
      make('legend', {}, legend),
      hint ? make('p', { class: 'hint', id: `${name}-hint` }, hint) : '',
      ...options.map(([value, label]) => make('div', { class: 'choice' },
        make('input', { type: 'radio', name, id: `${name}-${value}`, value, checked: value === current, 'aria-describedby': hint ? `${name}-hint` : undefined }),
        make('label', { for: `${name}-${value}` }, label))));
    const box = (name: keyof PlayerSettings, label: string) => make('div', { class: 'choice' },
      make('input', { type: 'checkbox', id: `setting-${name}`, name, checked: Boolean(settings[name]) }),
      make('label', { for: `setting-${name}` }, label));
    body.replaceChildren(make('form', { class: 'settings-form' },
      radios('textSize', WORDS.textSize, [['100', '100%'], ['125', '125%'], ['150', '150%'], ['200', '200%']], String(settings.textSize), WORDS.textSizeHint),
      radios('reading', WORDS.readingSetting, [['auto', WORDS.automatic], ['on', WORDS.on]], settings.reading),
      make('fieldset', { class: 'setting' }, make('legend', {}, WORDS.narration), box('narrateEach', WORDS.narrateEach), box('captions', WORDS.captionsSetting), box('reduceMotion', WORDS.reduceMotion)),
      radios('captionSize', WORDS.captionSize, (['normal', 'large', 'larger'] as const).map(size => [size, WORDS.captionSizes[size]]), settings.captionSize)));
    openDialog('settings', settingsButton);
  });
  dialogs.get('settings')!.body.addEventListener('change', event => {
    const input = event.target as HTMLInputElement;
    if (input.name === 'textSize') settings.textSize = Number(input.value) as PlayerSettings['textSize'];
    else if (input.name === 'reading') settings.reading = input.value === 'on' ? 'on' : 'auto';
    else if (input.name === 'captionSize') settings.captionSize = input.value as PlayerSettings['captionSize'];
    else if (input.name === 'narrateEach' || input.name === 'captions' || input.name === 'reduceMotion') settings[input.name] = input.checked;
    applySettings();
    overflowing = false;
    if (applyView()) say(stage?.classList.contains('is-reading') ? WORDS.readingOn : WORDS.slideOn);
    if (input.name === 'captions') showNarration(narrator.state());
    window.requestAnimationFrame(checkFit);
  });

  // More: downloads, and every slide's narration as text.
  moreButton.addEventListener('click', () => {
    const { body } = dialogs.get('more')!;
    const downloads = course.downloads.map(download => make('li', {}, fileLink(download)));
    const transcripts = make('details', { class: 'transcripts' }, make('summary', {}, WORDS.transcripts),
      ...course.sections.flatMap(section => [make('h4', {}, section.title), ...section.slides.filter(slide => slide.narration).map(slide =>
        make('div', { class: 'transcript' }, make('h5', {}, slide.title), ...slide.narration!.script.split(/\n\s*\n/).map(text => make('p', {}, text))))]));
    body.replaceChildren(
      make('h3', {}, WORDS.downloads),
      downloads.length ? make('ul', { class: 'downloads' }, ...downloads) : make('p', {}, WORDS.noDownloads),
      transcripts);
    openDialog('more', moreButton);
  });

  // Slide text: the whole narration script for this slide, its panels and its clips.
  slideTextButton.addEventListener('click', () => {
    const { body, heading } = dialogs.get('slide-text')!;
    const slide = slideNow();
    heading.textContent = WORDS.slideTextOf(slide.title);
    const paragraphs = (script: string) => script.split(/\n\s*\n/).map(text => make('p', {}, text));
    const parts: Node[] = [];
    if (slide.narration) parts.push(...paragraphs(slide.narration.script), ...(slide.narration.note ? [make('p', { class: 'note' }, slide.narration.note)] : []));
    for (const panel of slide.panels) if (panel.narration) parts.push(make('h3', {}, panel.heading), ...paragraphs(panel.narration.script));
    for (const object of slide.objects) {
      const item = object.kind === 'video' ? media.get(object.media) : undefined;
      if (item?.transcript) parts.push(make('h3', {}, WORDS.clipWords), ...item.transcript.map(text => make('p', {}, text)));
    }
    body.replaceChildren(...(parts.length ? parts : [make('p', {}, WORDS.wordsForSlide)]));
    openDialog('slide-text', slideTextButton);
  });

  // ----- Leaving -----

  if (notRecording && notice) { notice.textContent = WORDS.notRecording; notice.hidden = false; }
  if (exitButton && store.kind === 'learning-system') {
    exitButton.hidden = false;
    exitButton.addEventListener('click', () => {
      narrator.pause();
      save();
      const confirmed = store.finish();
      finished = true;
      exitButton.hidden = true;
      for (const [, entry] of dialogs) if (entry.node.open) entry.node.close();
      main.replaceChildren(make('section', { class: 'page exit-page', 'aria-labelledby': 'exit-heading' },
        make('h1', { id: 'exit-heading', tabindex: '-1' }, confirmed ? WORDS.savedTitle : WORDS.unsavedTitle),
        make('p', {}, confirmed ? WORDS.savedText : WORDS.unsavedText)));
      main.querySelector<HTMLElement>('h1')!.focus();
    });
  }
  window.addEventListener('pagehide', () => { save(); if (!finished && store.kind === 'learning-system') { finished = true; store.finish(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

  applySettings();
  const startAt = preview && root.dataset.start ? entries.findIndex(entry => entry.slide.id === root.dataset.start) : -1;
  // The preview is part of the builder's page, which has the keyboard: a slide that has loaded there does not take it.
  if (startAt >= 0) showSlide(startAt, { focus: false });
  else showStart();
}

if (document.body?.hasAttribute('data-slide-player') && window.SLIDE_COURSE) startPlayer();
