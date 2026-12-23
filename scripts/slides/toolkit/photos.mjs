/**
 * The photographs of the Toolkit slide course: what each one shows, and where its people are, so no face is cut when a
 * photograph is trimmed to its place on a slide.
 *
 * `faces` is the band the faces take, from the top of the highest head to the lowest chin, as shares of the height.
 * `tall` is the share of the width to centre on when the photograph is trimmed to a tall shape. `shape` is its width
 * over its height. The files are the page course's own, in public/equity-toolkit-player/.
 */
const LESSON = { shape: 2560 / 1707, width: 2560, height: 1707 };
const WIDE = { shape: 16 / 9, width: 2560, height: 1440 };
const LARGE = { shape: 16 / 9, width: 3840, height: 2160 };

const lesson = (n, alt, faces, tall) => ({ id: `picphoto${n}`, src: `/equity-toolkit-player/photos/lesson-${n}-2560.webp`, alt, faces, tall, ...LESSON });
/** A second or third photograph of a lesson, made for one of its slides. */
const second = (n, alt, faces, tall, letter = "b") => ({ id: `picphoto${n}${letter}`, src: `/equity-toolkit-player/photos/lesson-${n}-${letter}.webp`, alt, faces, tall, ...WIDE });
/** A photograph from the course's people library: used for what the people in it are doing, never to stand for a group. */
const people = (name, alt, faces, tall) => ({ id: `picl${name.replaceAll("-", "")}`.slice(0, 16), src: `/equity-toolkit-player/people/${name}.webp`, alt, faces, tall, ...LARGE });

export const COVER = { id: "piccover01", src: "/equity-toolkit-player/images/cover.webp", alt: "A woman leads a meeting at the head of a conference table. The whiteboard reads “Nothing about us without us.”", width: 3840, height: 1748, shape: 3840 / 1748, faces: [0.1, 0.5], tall: 0.5 };

export const PHOTOS = {
  "01": lesson("01", "Three colleagues talk through a proposal at a table with a laptop.", [0.17, 0.53], 0.62),
  "02": lesson("02", "Two colleagues work through a document together.", [0.07, 0.48], 0.56),
  "03": lesson("03", "Three colleagues plan an analysis around a laptop.", [0.16, 0.56], 0.3),
  "04": lesson("04", "Two colleagues write a list together at a table.", [0.08, 0.44], 0.5),
  "05": lesson("05", "A presenter points to bar charts on a screen while two colleagues take notes.", [0.01, 0.38], 0.72),
  "06": lesson("06", "Two people smile and talk in a community kitchen.", [0.05, 0.5], 0.5),
  "07": lesson("07", "Three colleagues compare options together at a table.", [0.08, 0.48], 0.6),
  "08": lesson("08", "Three colleagues talk at a table with a laptop and notebooks.", [0.1, 0.5], 0.5),
  "09": lesson("09", "Two colleagues work together at a laptop.", [0.03, 0.54], 0.5),
  "10": lesson("10", "Two colleagues review notes together at a desk.", [0.07, 0.54], 0.52),
  "11": lesson("11", "Two colleagues review a printed chart at a table.", [0.04, 0.43], 0.5),
  "12": lesson("12", "Three colleagues talk around a table with a laptop.", [0.17, 0.53], 0.5),
  "13": lesson("13", "Two colleagues plan next steps together at a table.", [0.07, 0.53], 0.5),
  "14": { ...lesson("14", "Three colleagues lay a row of folders along a meeting table.", [0.15, 0.5], 0.64), ...WIDE },
  "01b": second("01", "Two people talk at a table while a form on a clipboard lies pushed aside.", [0.05, 0.5], 0.7),
  "02b": second("02", "A staff member speaks to a laptop in a room of empty chairs.", [0.13, 0.4], 0.28),
  "03b": second("03", "A call-taker with a headset explains the work to a colleague at a desk.", [0.05, 0.42], 0.32),
  "04b": second("04", "Two people talk over tea at a kitchen table during a home visit.", [0.13, 0.46], 0.72),
  "05b": second("05", "Two colleagues sort cards into groups on a big table.", [0.04, 0.36], 0.34),
  "05c": second("05", "A man listens to a young woman who has a tablet in front of her.", [0.02, 0.48], 0.73, "c"),
  "06b": second("06", "An older woman talks with two people in a community room in the evening.", [0.05, 0.46], 0.37),
  "06c": second("06", "A man makes a point with both hands while two people listen at an evening meeting.", [0.05, 0.42], 0.54, "c"),
  "07b": second("07", "Two people talk while they wait at a bus stop in winter.", [0.08, 0.6], 0.65),
  "08b": second("08", "Two colleagues go over a one-page draft at a desk.", [0.11, 0.48], 0.34),
  "09b": second("09", "Three colleagues sort notes into columns on a wall.", [0.03, 0.5], 0.735),
  "10b": second("10", "Two colleagues talk over coffee by a library window.", [0.12, 0.41], 0.38),
  "10c": second("10", "A man in headphones and a colleague talk while he works at a laptop.", [0.06, 0.42], 0.73, "c"),
  "11b": second("11", "Two colleagues work through one page of a plan at a table.", [0.06, 0.45], 0.73),
  "12b": second("12", "A staff member talks with two people on a sofa in their living room.", [0, 0.42], 0.43),
  "13b": second("13", "A staff member makes a call while a visitor points to a letter.", [0.04, 0.41], 0.72),
  "14b": second("14", "Three colleagues laugh together as they leave a building in the snow.", [0.08, 0.36], 0.69),
  "map": people("minnesota", "Three people talk over a map at a table.", [0.07, 0.45], 0.36),
  "two pages": people("ethiopian", "Two colleagues compare two pages at a desk.", [0.08, 0.52], 0.55),
  "three talk": people("american", "Three colleagues talk at a table with notebooks.", [0.15, 0.6], 0.5),
  "three laptop": people("tribal-nations", "Three colleagues talk at a table with a laptop.", [0.1, 0.55], 0.5),
  "calendar": people("mexican", "Two colleagues plan over a calendar.", [0.06, 0.5], 0.5),
  "notebook": people("hmong", "Two colleagues look at a planning notebook together.", [0.07, 0.5], 0.56),
  "figures": people("thai", "Two colleagues check figures on a page with a calculator.", [0.02, 0.45], 0.5),
  "listening": people("bosnian", "One person explains while another listens and takes notes.", [0.13, 0.6], 0.5),
  "documents": people("nigerian", "Two colleagues compare documents at a desk.", [0.04, 0.52], 0.48),
  "folder": people("puerto-rican", "Two people read a folder together.", [0.05, 0.5], 0.46),
  "writing": people("khmer", "Two people look at a page together, and one of them writes.", [0.05, 0.52], 0.5),
  "explaining": people("indian", "One colleague explains a point to another at a desk.", [0.1, 0.42], 0.5),
  "hallway": people("liberian", "Two colleagues talk by an elevator, one with a folder.", [0.05, 0.5], 0.57),
  "page": people("somali", "Two colleagues work through a page together.", [0.05, 0.47], 0.53),
  "notes": people("african-american", "One person talks over a map while a colleague takes notes.", [0.08, 0.43], 0.5),
  "reading": people("chinese", "Two people read a page together.", [0.06, 0.5], 0.5),
  "report": people("arabic-speaking", "One colleague shares a page with another.", [0.06, 0.58], 0.5),
  "card": people("kenyan", "One person hands another a card across a desk.", [0.05, 0.47], 0.5),
  "copier": people("ukrainian", "Two colleagues check a page beside a copier.", [0.02, 0.5], 0.44),
  "leaflet": people("latino", "Three people read a leaflet together.", [0.02, 0.43], 0.5),
  "front desk": people("guatemalan", "A visitor asks about a page at a front desk.", [0.06, 0.6], 0.5),
};

/**
 * Where to hold a photograph when it is trimmed to a place `w` wide and `h` tall, so its faces stay whole. A place
 * wider than the photograph trims its height: the band of faces then sits a little above the middle of what is left,
 * with some room over the highest head. A taller place trims its width, around `tall`, or around `at` when a slide
 * wants another part of it. Returns the picture's focus, such as "50% 12%".
 */
export function focusOf(photo, w, h, at = photo.tall) {
  const percent = (from, shown) => (shown >= 0.999 ? 50 : Math.round((Math.max(0, Math.min(1 - shown, from)) / (1 - shown)) * 100));
  if (w / h >= photo.shape) {
    const shown = (h / w) * photo.shape;
    const [top, bottom] = photo.faces;
    return `50% ${percent(Math.min(top - 0.015, (top + bottom) / 2 - shown * 0.46), shown)}%`;
  }
  const shown = (w / h) / photo.shape;
  return `${percent(at - shown / 2, shown)}% 50%`;
}
