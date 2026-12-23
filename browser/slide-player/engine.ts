'use strict';
// What makes a slide respond: values, conditions and actions. Nothing here touches the page or a timer; app.ts draws
// what these functions decide, and tests/slides-engine.test.ts runs them on their own. Values, shown objects, changed
// looks, selected buttons and opened panels last for this visit only and are never saved. See docs/SLIDE-FORMAT.md.

/** Everything the learner has done in this visit that a condition can ask about. */
interface Visit {
  values: Map<string, ValueData>;
  /** Objects that started hidden and an action has shown. */
  shown: Set<string>;
  /** Object id to the custom look it has now. Absent: its normal look. */
  looks: Map<string, string>;
  /** Buttons selected in this visit. */
  selected: Set<string>;
  /** Panels and dialogs opened in this visit. */
  opened: Set<string>;
  /** Slides viewed, in this visit or before (from saved progress). */
  viewed: Set<string>;
}

/** Where the learner is, for the built-in values and for "go to the next slide". */
interface Place {
  /** Every slide id in course order. */
  slides: readonly string[];
  /** The current slide's place in `slides`. */
  index: number;
  /** The slide a "go to" action came from, for "go to previous". */
  cameFrom?: string | null;
}

/** What the page has to do after a button is selected, in order. Changes to values, looks and shown objects are already in the visit. */
type Effect =
  | { kind: 'open-panel'; panel: string }
  | { kind: 'close-panel' }
  | { kind: 'go-to'; slide: string }
  | { kind: 'end' }
  | { kind: 'show'; object: string }
  | { kind: 'look'; object: string }
  | { kind: 'value'; value: string }
  | { kind: 'play-narration' }
  | { kind: 'download'; file: string };

const BUILT_IN_VALUES = ['slidenumber', 'slidecount', 'slidesviewed'];

function newVisit(course: Pick<LearnerCourse, 'values'>): Visit {
  return {
    values: new Map(course.values.map(value => [value.id, value.start] as [string, ValueData])),
    shown: new Set(), looks: new Map(), selected: new Set(), opened: new Set(), viewed: new Set(),
  };
}

/** A value's current data. The built-in values count slides; a missing value reads as nothing. */
function valueOf(visit: Visit, id: string, place?: Place): ValueData | undefined {
  if (id === 'slidenumber') return place ? place.index + 1 : undefined;
  if (id === 'slidecount') return place ? place.slides.length : undefined;
  if (id === 'slidesviewed') return place ? place.slides.filter(slide => visit.viewed.has(slide)).length : visit.viewed.size;
  return visit.values.get(id);
}

/** A value as words on a slide: Yes or No, a number as people write it, or the text itself. */
function valueWords(value: ValueData | undefined): string {
  if (value === undefined) return '';
  if (typeof value === 'boolean') return value ? WORDS.yes : WORDS.no;
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
  return value;
}

function compare(value: ValueData | undefined, is: 'equal' | 'not-equal' | 'at-least' | 'at-most', to: ValueData): boolean {
  if (is === 'equal') return value === to;
  if (is === 'not-equal') return value !== to;
  if (typeof value === 'number' && typeof to === 'number') return is === 'at-least' ? value >= to : value <= to;
  if (typeof value === 'string' && typeof to === 'string') {
    const order = value.localeCompare(to);
    return is === 'at-least' ? order >= 0 : order <= 0;
  }
  return false;
}

function testPasses(test: ConditionTest, visit: Visit, place?: Place): boolean {
  if ('value' in test) return compare(valueOf(visit, test.value, place), test.is, test.to);
  if ('object' in test) return visit.selected.has(test.object);
  if ('panel' in test) return visit.opened.has(test.panel);
  return visit.viewed.has(test.slide);
}

function conditionHolds(condition: Condition | undefined, visit: Visit, place?: Place): boolean {
  if (!condition) return true;
  return 'all' in condition ? condition.all.every(test => testPasses(test, visit, place)) : condition.any.some(test => testPasses(test, visit, place));
}

/** The slide a "go to" action leads to, or "end" for the end page after the last slide. */
function goToTarget(target: string, place: Place): string {
  if (target === 'next') return place.slides[place.index + 1] ?? 'end';
  if (target === 'previous') return place.cameFrom ?? place.slides[Math.max(0, place.index - 1)];
  return target;
}

/** Applies one action to the visit and says what the page must do. */
function applyAction(action: SlideAction, visit: Visit, place: Place): Effect {
  switch (action.do) {
    case 'show-panel':
      visit.opened.add(action.panel);
      return { kind: 'open-panel', panel: action.panel };
    case 'close-panel':
      return { kind: 'close-panel' };
    case 'go-to': {
      const slide = goToTarget(action.slide, place);
      return slide === 'end' ? { kind: 'end' } : { kind: 'go-to', slide };
    }
    case 'show':
      visit.shown.add(action.object);
      return { kind: 'show', object: action.object };
    case 'change-look':
      if (action.look === 'normal') visit.looks.delete(action.object);
      else visit.looks.set(action.object, action.look);
      return { kind: 'look', object: action.object };
    case 'set-value':
      visit.values.set(action.value, action.to);
      return { kind: 'value', value: action.value };
    case 'add-to-value': {
      const now = visit.values.get(action.value);
      visit.values.set(action.value, (typeof now === 'number' ? now : 0) + action.amount);
      return { kind: 'value', value: action.value };
    }
    case 'switch-value':
      visit.values.set(action.value, !visit.values.get(action.value));
      return { kind: 'value', value: action.value };
    case 'play-narration':
      return { kind: 'play-narration' };
    case 'download':
      return { kind: 'download', file: action.file };
  }
}

/**
 * The learner selected a button: each rule runs its `then` actions when its condition holds, or its `otherwise`
 * actions. Every condition is read before the button's own actions change anything, and the button counts as
 * selected once its rules have run. A "go to" ends the button's work: actions after it are not run.
 */
function selectButton(button: { id: string; when: ActionRule[] }, visit: Visit, place: Place): Effect[] {
  const chosen = button.when.map(rule => (conditionHolds(rule.onlyIf, visit, place) ? rule.then : rule.otherwise ?? []));
  const effects: Effect[] = [];
  visit.selected.add(button.id);
  for (const actions of chosen) {
    for (const action of actions) {
      const effect = applyAction(action, visit, place);
      effects.push(effect);
      if (effect.kind === 'go-to' || effect.kind === 'end') return effects;
    }
  }
  return effects;
}

/** Whether an object shows now: objects that start hidden appear once an action shows them. */
function isShown(object: Pick<SlideObject, 'id' | 'startHidden'>, visit: Visit): boolean {
  return !object.startHidden || visit.shown.has(object.id);
}

/** The custom look an object has now, if any. */
function currentLook(object: Pick<SlideObject, 'id' | 'looks'>, visit: Visit): ObjectLook | undefined {
  const id = visit.looks.get(object.id);
  return id ? object.looks?.find(look => look.id === id) : undefined;
}

/**
 * Whether a button keeps a "Viewed" mark once selected: one that opens a panel or dialog, goes to another slide or
 * shows something. Buttons that only change words or values do not.
 */
function marksViewed(button: { when: ActionRule[] }): boolean {
  return button.when.some(rule => [...rule.then, ...(rule.otherwise ?? [])].some(action =>
    action.do === 'show-panel' || action.do === 'show' || (action.do === 'go-to' && action.slide !== 'next' && action.slide !== 'previous')));
}

/** Every button and reveal card that can carry a "Viewed" mark, in course order: the list saved marks count along. */
function markableIds(course: Pick<LearnerCourse, 'sections'>): string[] {
  const ids: string[] = [];
  const visitObject = (object: SlideObject) => {
    if (object.kind === 'button' && marksViewed(object)) ids.push(object.id);
    if (object.kind === 'cards') for (const card of object.cards) ids.push(card.id);
  };
  for (const section of course.sections) for (const slide of section.slides) {
    slide.objects.forEach(visitObject);
    for (const panel of slide.panels) panel.objects.forEach(visitObject);
  }
  return ids;
}

/** Every slide id in course order, and the slides on the main path (those a learner views to finish). */
function courseOrder(course: Pick<LearnerCourse, 'sections'>): { slides: string[]; main: string[]; numbers: Map<string, number> } {
  const slides: string[] = [], main: string[] = [];
  const numbers = new Map<string, number>();
  for (const section of course.sections) for (const slide of section.slides) {
    slides.push(slide.id);
    if (!slide.extra) main.push(slide.id);
    numbers.set(slide.id, slide.number);
  }
  return { slides, main, numbers };
}

/** Whether every slide on the main path has been viewed: the course is complete. */
function allViewed(main: readonly string[], viewed: ReadonlySet<string>): boolean {
  return main.every(slide => viewed.has(slide));
}
