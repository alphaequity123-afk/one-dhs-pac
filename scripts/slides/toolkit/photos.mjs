/**
 * The photographs of the Toolkit slide course: what each one shows, and where its people are, so no one is cut at the
 * edge when a photograph is trimmed to its place on a slide.
 *
 * `heads` is where each person's head is, hair and all: [left, right, top, bottom] as shares of the photograph. People
 * out of focus in the background are not listed. `shape` is the photograph's width over its height. `alt` describes the
 * whole photograph; a slide that shows a part of it says what is in view there. The files are the page course's own, in
 * public/equity-toolkit-player/.
 */
const LESSON = { shape: 2560 / 1707, width: 2560, height: 1707 };
const WIDE = { shape: 16 / 9, width: 2560, height: 1440 };
const LARGE = { shape: 16 / 9, width: 3840, height: 2160 };

const lesson = (n, alt, heads) => ({ id: `picphoto${n}`, src: `/equity-toolkit-player/photos/lesson-${n}-2560.webp`, alt, heads, ...LESSON });
/**
 * A lesson's photograph without a strip at its sides, where its own edge runs through a lamp or a person far behind:
 * `from` and `to` are the columns of the photograph that are left. The page course keeps the whole one.
 */
const trimmed = (n, alt, heads, from, to) => {
  const width = to - from, moved = share => (share * LESSON.width - from) / width;
  return { ...lesson(n, alt, heads.map(([left, right, ...rows]) => [moved(left), moved(right), ...rows])), src: `/equity-toolkit-player/photos/lesson-${n}-trimmed.webp`, shape: width / LESSON.height, width };
};
/** A second or third photograph of a lesson, made for one of its slides. */
const second = (n, alt, heads, letter = "b") => ({ id: `picphoto${n}${letter}`, src: `/equity-toolkit-player/photos/lesson-${n}-${letter}.webp`, alt, heads, ...WIDE });
/**
 * A photograph from the course's people library: used for what the people in it are doing, never to stand for a group.
 * Its id is a number, because a package names the picture's file by it.
 */
let numbered = 0;
const people = (name, alt, heads) => ({ id: `picpeople${String(++numbered).padStart(2, "0")}`, src: `/equity-toolkit-player/people/${name}.webp`, alt, heads, ...LARGE });

export const COVER = { id: "piccover01", src: "/equity-toolkit-player/images/cover.webp", alt: "A woman leads a meeting at the head of a conference table. The whiteboard reads “Nothing about us without us.”", width: 3840, height: 1748, shape: 3840 / 1748, heads: [[0.02, 0.14, 0.4, 0.61], [0.2, 0.29, 0.4, 0.58], [0.3, 0.37, 0.4, 0.58], [0.475, 0.55, 0.21, 0.38], [0.665, 0.74, 0.39, 0.55], [0.75, 0.86, 0.45, 0.66], [0.88, 1, 0.4, 0.64]] };

import { COMMUNITY_PHOTOS } from "./community-photos.mjs";

export const PHOTOS = {
  ...COMMUNITY_PHOTOS,
  "01": lesson("01", "Three colleagues talk through a proposal at a table with a laptop.", [[0.05, 0.285, 0.17, 0.5], [0.39, 0.535, 0.255, 0.55], [0.68, 0.865, 0.225, 0.53]]),
  "02": lesson("02", "Two colleagues work through a document together.", [[0.28, 0.45, 0.08, 0.45], [0.55, 0.755, 0.13, 0.52]]),
  "03": trimmed("03", "Three colleagues plan an analysis around a laptop.", [[0.09, 0.285, 0.17, 0.5], [0.35, 0.51, 0.19, 0.5], [0.725, 0.9, 0.23, 0.53]], 0, 2504),
  "04": lesson("04", "Two colleagues write a list together at a table.", [[0.285, 0.45, 0.08, 0.46], [0.615, 0.805, 0.14, 0.5]]),
  "05": lesson("05", "A presenter points to bar charts on a screen while two colleagues take notes.", [[0, 0.2, 0.01, 0.29], [0.16, 0.305, 0.155, 0.4], [0.44, 0.57, 0.115, 0.36]]),
  "06": lesson("06", "Two people smile and talk in a community kitchen.", [[0.22, 0.47, 0.05, 0.49], [0.625, 0.8, 0.15, 0.5]]),
  "07": trimmed("07", "Three colleagues compare options together at a table.", [[0.07, 0.265, 0.085, 0.46], [0.355, 0.515, 0.185, 0.5], [0.695, 0.85, 0.14, 0.5]], 124, 2470),
  "08": lesson("08", "Three colleagues talk at a table with a laptop and notebooks.", [[0.045, 0.2, 0.145, 0.45], [0.4, 0.55, 0.105, 0.4], [0.725, 0.885, 0.19, 0.46]]),
  "09": lesson("09", "Two colleagues work together at a laptop.", [[0.25, 0.46, 0.03, 0.49], [0.53, 0.71, 0.15, 0.56]]),
  "10": lesson("10", "Two colleagues review notes together at a desk.", [[0.28, 0.475, 0.14, 0.56], [0.595, 0.79, 0.07, 0.48]]),
  "11": lesson("11", "Two colleagues review a printed chart at a table.", [[0.3, 0.46, 0.04, 0.37], [0.7, 0.925, 0.14, 0.46]]),
  "12": lesson("12", "Three colleagues talk around a table with a laptop.", [[0.05, 0.22, 0.18, 0.5], [0.325, 0.5, 0.22, 0.52], [0.695, 0.885, 0.18, 0.48]]),
  "13": lesson("13", "Two colleagues plan next steps together at a table.", [[0.14, 0.47, 0.07, 0.52], [0.6, 0.785, 0.17, 0.57]]),
  "14": { ...lesson("14", "Three colleagues lay a row of folders along a meeting table.", [[0.33, 0.445, 0.15, 0.41], [0.605, 0.77, 0.2, 0.44], [0.815, 0.955, 0.22, 0.47]]), ...WIDE },
  "01b": second("01", "Two people talk at a table while a form on a clipboard lies pushed aside.", [[0.42, 0.6, 0.155, 0.5], [0.78, 1, 0.04, 0.52]]),
  "02b": second("02", "A staff member speaks to a laptop in a room of empty chairs.", [[0.17, 0.29, 0.13, 0.4]]),
  "03b": second("03", "A call-taker with a headset explains the work to a colleague at a desk.", [[0.07, 0.24, 0.155, 0.42], [0.41, 0.525, 0.05, 0.4]]),
  "04b": second("04", "Two people talk over tea at a kitchen table during a home visit.", [[0.49, 0.625, 0.145, 0.46], [0.775, 0.955, 0.145, 0.46]]),
  "05b": second("05", "Two colleagues sort cards into groups on a big table.", [[0.155, 0.28, 0.045, 0.34], [0.37, 0.525, 0.055, 0.36]]),
  "05c": second("05", "A man listens to a young woman who has a tablet in front of her.", [[0.505, 0.65, 0.16, 0.46], [0.775, 0.96, 0.025, 0.44]], "c"),
  "06b": second("06", "An older woman talks with two people in a community room in the evening.", [[0.035, 0.23, 0.05, 0.42], [0.245, 0.38, 0.14, 0.4], [0.5, 0.64, 0.105, 0.42]]),
  "06c": second("06", "A man makes a point with both hands while two people listen at an evening meeting.", [[0.3, 0.45, 0.09, 0.41], [0.66, 0.79, 0.115, 0.39], [0.79, 0.955, 0.055, 0.44]], "c"),
  "07b": second("07", "Two people talk while they wait at a bus stop in winter.", [[0.43, 0.57, 0.375, 0.6], [0.655, 0.82, 0.09, 0.38]]),
  "08b": second("08", "Two colleagues go over a one-page draft at a desk.", [[0.15, 0.3, 0.125, 0.5], [0.38, 0.515, 0.155, 0.49]]),
  "09b": second("09", "Three colleagues sort notes into columns on a wall.", [[0.485, 0.59, 0.035, 0.31], [0.7, 0.84, 0.125, 0.4], [0.82, 0.985, 0.29, 0.57]]),
  "10b": second("10", "Two colleagues talk over coffee by a library window.", [[0.135, 0.275, 0.125, 0.42], [0.51, 0.625, 0.13, 0.42]]),
  "10c": second("10", "A man in headphones and a colleague talk while he works at a laptop.", [[0.53, 0.685, 0.07, 0.38], [0.71, 0.93, 0.065, 0.4]], "c"),
  "11b": second("11", "Two colleagues work through one page of a plan at a table.", [[0.49, 0.655, 0.11, 0.42], [0.755, 0.975, 0.06, 0.4]]),
  "12b": second("12", "A staff member talks with two people on a sofa in their living room.", [[0.065, 0.25, 0, 0.33], [0.395, 0.515, 0.13, 0.41], [0.58, 0.7, 0.18, 0.4]]),
  "13b": second("13", "A staff member makes a call while a visitor points to a letter.", [[0.52, 0.66, 0.155, 0.46], [0.72, 0.885, 0.04, 0.41]]),
  "14b": second("14", "Three colleagues laugh together as they leave a building in the snow.", [[0.45, 0.545, 0.08, 0.28], [0.65, 0.75, 0.12, 0.3], [0.82, 0.905, 0.11, 0.34]]),
  "map": people("minnesota", "Three people talk over a map at a table.", [[0.175, 0.335, 0.155, 0.42], [0.445, 0.59, 0.16, 0.42], [0.755, 0.91, 0.08, 0.41]]),
  "two pages": people("ethiopian", "Two colleagues compare two pages at a desk.", [[0.28, 0.44, 0.08, 0.45], [0.625, 0.8, 0.12, 0.5]]),
  "three talk": people("american", "Three colleagues talk at a table with notebooks.", [[0.125, 0.3, 0.15, 0.49], [0.5, 0.64, 0.25, 0.55], [0.745, 0.99, 0.225, 0.6]]),
  "three laptop": people("tribal-nations", "Three colleagues talk at a table with a laptop.", [[0.035, 0.25, 0.09, 0.5], [0.395, 0.54, 0.13, 0.47], [0.815, 0.97, 0.13, 0.47]]),
  "calendar": people("mexican", "Two colleagues plan over a calendar.", [[0.24, 0.41, 0.06, 0.42], [0.61, 0.775, 0.06, 0.44]]),
  "notebook": people("hmong", "Two colleagues look at a planning notebook together.", [[0.285, 0.475, 0.07, 0.5], [0.655, 0.855, 0.095, 0.48]]),
  "figures": people("thai", "Two colleagues check figures on a page with a calculator.", [[0.235, 0.43, 0.09, 0.44], [0.58, 0.765, 0, 0.38]]),
  "listening": people("bosnian", "One person explains while another listens and takes notes.", [[0.1, 0.33, 0.155, 0.53], [0.725, 0.93, 0.14, 0.57]]),
  "documents": people("nigerian", "Two colleagues compare documents at a desk.", [[0.11, 0.35, 0.05, 0.51], [0.69, 0.855, 0.105, 0.44]]),
  "folder": people("puerto-rican", "Two people read a folder together.", [[0.23, 0.45, 0.15, 0.5], [0.555, 0.695, 0.05, 0.39]]),
  "writing": people("khmer", "Two people look at a page together, and one of them holds a pen.", [[0.2, 0.42, 0.145, 0.55], [0.53, 0.75, 0.05, 0.5]]),
  "explaining": people("indian", "One colleague explains a point to another at a desk.", [[0.2, 0.37, 0.105, 0.42], [0.65, 0.825, 0.1, 0.42]]),
  "hallway": people("liberian", "Two colleagues talk by an elevator, one with a folder.", [[0.245, 0.41, 0.055, 0.42], [0.665, 0.85, 0.165, 0.52]]),
  "page": people("somali", "Two colleagues work through a page together.", [[0.21, 0.375, 0.05, 0.42], [0.63, 0.855, 0.11, 0.5]]),
  "notes": people("african-american", "One person talks over a map while a colleague takes notes.", [[0.15, 0.375, 0.075, 0.42], [0.67, 0.845, 0.1, 0.42]]),
  "reading": people("chinese", "Two people read a page together.", [[0.25, 0.455, 0.05, 0.45], [0.555, 0.74, 0.07, 0.5]]),
  "report": people("arabic-speaking", "One colleague shares a page with another.", [[0.145, 0.4, 0.065, 0.47], [0.715, 0.97, 0.165, 0.58]]),
  "card": people("kenyan", "One person hands another a card across a desk.", [[0.13, 0.325, 0.05, 0.42], [0.72, 0.955, 0.04, 0.47]]),
  "copier": people("ukrainian", "Two colleagues check a page beside a copier.", [[0.2, 0.385, 0.14, 0.5], [0.515, 0.66, 0.015, 0.36]]),
  "leaflet": people("latino", "Three people read a leaflet together.", [[0.2, 0.4, 0.1, 0.42], [0.475, 0.61, 0.02, 0.3], [0.705, 0.875, 0.15, 0.47]]),
  "planner": people("alaska-native", "Two colleagues go over a planning calendar together.", [[0.18, 0.42, 0.11, 0.55], [0.52, 0.75, 0.135, 0.52]]),
  "one page": people("oromo", "Two colleagues talk over a page at a desk.", [[0.16, 0.385, 0.12, 0.5], [0.635, 0.825, 0.115, 0.5]]),
  "leaflets": people("french", "Two people read a leaflet together beside a rack of leaflets.", [[0.3, 0.485, 0.055, 0.4], [0.628, 0.77, 0.13, 0.44]]),
  "going over": people("ecuadorian", "Two people go over a page together at a desk.", [[0.22, 0.44, 0.13, 0.52], [0.565, 0.72, 0.155, 0.48]]),
  "talking": people("lebanese", "One colleague explains a point while another listens.", [[0.17, 0.417, 0.05, 0.42], [0.652, 0.977, 0.075, 0.5]]),
  "front desk": people("guatemalan", "A visitor asks about a page at a front desk.", [[0.2, 0.4, 0.07, 0.46], [0.745, 0.93, 0.3, 0.61]]),
};

/** The planning sheet's four pages, as pictures of the file a learner downloads. */
export const SHEET = [
  ["the decision, preparation and step 1", 1224, 1584],
  ["steps 1 to 4", 816, 1056],
  ["steps 4 to 6", 816, 1056],
  ["the impact summary, alignment, making it last and a next step", 816, 1056],
].map(([parts, width, height], i) => ({ id: `picsheet0${i + 1}`, src: `/equity-toolkit-player/images/planning-sheet-page-${i + 1}.webp`, alt: `Page ${i + 1} of the planning sheet, with questions and empty boxes for notes: ${parts}.`, width, height }));

/** How close to a trimmed edge a head may come, as a share of the photograph. */
const AIR = 0.008;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/**
 * What a place `w` wide and `h` tall shows of a photograph: `focus`, where the player holds it ("50% 12%"); `people`,
 * how many are in view with their whole head; `cut`, how many heads an edge runs through; and `shown`, how much of the
 * photograph is left.
 *
 * A place wider than the photograph trims its height: the heads then sit a little above the middle of what is left,
 * with some room over the highest. A taller place trims its width: around `at`, a share of the width, or, where a slide
 * names none, around the most people it can show whole.
 */
export function viewOf({ heads, shape }, w, h, at) {
  // The player holds a photograph in whole hundredths, so what is in view is worked out from those.
  const percent = (from, shown) => (shown >= 0.999 ? 50 : Math.round((from / (1 - shown)) * 100));
  if (w / h >= shape) {
    const shown = (h / w) * shape;
    const top = Math.min(...heads.map(head => head[2])), bottom = Math.max(...heads.map(head => head[3]));
    const held = percent(clamp(Math.min(top - 0.015, (top + bottom) / 2 - shown * 0.46), 0, 1 - shown), shown);
    const from = (held / 100) * (1 - shown);
    const cut = heads.filter(head => head[2] < from - 0.004 || head[3] > from + shown).length;
    return { focus: `50% ${held}%`, people: heads.length - cut, cut, shown };
  }
  const shown = (w / h) / shape;
  const seen = from => {
    const left = from > 0.001 ? from + AIR : -1, right = from + shown < 0.999 ? from + shown - AIR : 2;
    const whole = heads.filter(head => head[0] >= left && head[1] <= right);
    return { whole, cut: heads.filter(head => !whole.includes(head) && head[1] > from && head[0] < from + shown).length };
  };
  let from = at === undefined ? undefined : clamp(at - shown / 2, 0, 1 - shown);
  if (from === undefined) {
    let best = null;
    // Every place the player can hold it in, one whole hundredth after another.
    for (let step = 0; step <= 100; step++) {
      const left = (step / 100) * (1 - shown), { whole, cut } = seen(left);
      const middle = whole.length ? (Math.min(...whole.map(head => head[0])) + Math.max(...whole.map(head => head[1]))) / 2 : 0.5;
      const rank = [-cut, whole.length, -Math.abs(middle - left - shown / 2)];
      const better = best === null || rank.some((value, i) => value > best.rank[i] + 1e-9 && rank.slice(0, i).every((before, k) => Math.abs(before - best.rank[k]) < 1e-9));
      if (better) best = { rank, left };
    }
    from = best.left;
  }
  const held = percent(from, shown);
  const { whole, cut } = seen((held / 100) * (1 - shown));
  return { focus: `${held}% 50%`, people: whole.length, cut, shown };
}

/** How many people a description counts, where it says so plainly; undefined where it does not. */
export function counted(alt) {
  if (/^Two\b/.test(alt)) return 2;
  if (/^Three\b/.test(alt)) return 3;
  if (/^(A|An) /.test(alt) && !/\b(another|colleagues?|visitor|two|three|people|someone|and an?|to an?|with an?) \b/.test(alt)) return 1;
  return undefined;
}
