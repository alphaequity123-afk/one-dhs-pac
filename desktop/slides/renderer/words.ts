/**
 * What Slide Builder says as a program on a person's own computer: about the folder its courses are kept in, its
 * menu's choices, and work that could not be saved. The builder's own screens have their words in
 * lib/slides/builder-words.ts. Any sentence the main process gives is shown beside these as it is, as text.
 */
import { WORDS } from "@/lib/slides/builder-words";
import type { MoveOffer, Trouble } from "../shared/bridge";

/** A way on from a courses folder that is not open. Each is one checked call; none of them moves or removes a course. */
export type Way = "again" | "choose" | "usual" | "last" | "empty";
export type TroubleWords = { title: string; lines: string[]; ways: { how: Way; label: string }[] };

const courses = (n: number) => (n === 1 ? "1 course" : `${n} courses`);

/** Why the courses folder was not opened, in words, with the ways on. */
export function troubleWords(trouble: Trouble): TroubleWords {
  const { path, last, usualPath } = trouble;
  const again = { how: "again" as const, label: "Look again" };
  const choose = { how: "choose" as const, label: "Choose the folder your courses are in" };
  const usual = trouble.usual ? [] : [{ how: "usual" as const, label: `Use ${usualPath} again` }];
  const keep = last ? [{ how: "last" as const, label: `Keep using ${last}` }] : [];
  const empty = { how: "empty" as const, label: "Start with an empty courses folder there" };
  switch (trouble.kind) {
    case "missing": return {
      title: "The courses folder is not where it was",
      lines: [`Your courses were kept in ${path}. That folder is not there now, and Slide Builder has not made a new one in its place.`,
        "If it is on a drive that is not connected, or is still being synced, connect it or wait, then choose Look again. If the folder was renamed or moved, choose the folder your courses are in now."],
      ways: [again, choose, ...usual, empty],
    };
    case "elsewhere": return {
      title: "Your courses are in another folder",
      lines: [`The usual courses folder, ${path}, is new and holds no courses. The folder used last time still holds your courses: ${last}.`,
        "This happens when Windows changes where Documents is, for example when OneDrive starts or stops keeping it. You can go on using the folder used last time."],
      ways: [...keep, choose, empty],
    };
    case "program": return {
      title: "Courses cannot be kept in the folder Slide Builder is installed in",
      lines: [`The courses folder is set to ${path}, which is inside the folder Slide Builder is installed in. An update or a removal of Slide Builder replaces everything there.`,
        `Any courses there are as you left them. To go on with them, close Slide Builder and use File Explorer to move the folders named Slide courses and Published out of that folder, into ${usualPath} for example. Then open Slide Builder again and choose the folder you moved them into.`],
      ways: [choose, ...usual],
    };
    case "unfinished": return {
      title: "A move of your courses did not finish",
      lines: [`Slide Builder was moving your courses into ${path} and was stopped before it finished, so the courses in that folder are not complete.`,
        last ? `Your courses are still whole in the folder they were being moved from: ${last}. Keep using that folder. You can move them again from Where courses are kept.` : "Choose the folder your courses were being moved from."],
      ways: [...keep, choose],
    };
    case "other": return {
      title: "That folder belongs to another program",
      lines: [`The courses folder is set to ${path}.`, trouble.words, "Choose another folder for your slide courses."],
      ways: [{ ...choose, label: "Choose another folder" }, ...usual],
    };
    default: return {
      title: PAGE.notOpened,
      lines: [`Slide Builder could not open ${path}. Another program may be holding it, its drive may not be connected, or its files may be kept online only.`,
        "Nothing in it was changed. Try again in a moment, or choose another folder to keep courses in."],
      ways: [{ ...again, label: WORDS.shell.tryAgain }, choose, ...usual],
    };
  }
}

export const PAGE = {
  start: "Slide Builder opens as an application of its own. Start it from its icon.",
  looking: "Looking for your courses…",
  notOpened: "The courses folder could not be opened",
  tryAgain: WORDS.shell.tryAgain,
  working: "Working on it…",
  noFolder: "No folder was chosen.",
  close: "Close",

  // Beside the list of courses.
  unread: (n: number) => (n === 1 ? "One course could not be read" : `${n} courses could not be read`),
  unreadLead: (n: number) => (n === 1 ? "It is not in the list below, and its file is as it was:" : "They are not in the list below, and their files are as they were:"),
  short: "The disk your courses are on has little room left. Make room on it, so that your work can go on being saved.",
  openingFile: (name: string) => `Opening ${name}…`,

  // A choice from the menu that came to nothing, and what is said about a course file that was opened.
  notDone: "That could not be done",
  fileRefused: "The course file was not opened",
  fileAdded: "The course was added",
  fileInList: (title: string) => `“${title}” is in your list of courses.`,
  fileNotes: (title: string) => `Before you go on with “${title}”, this is what to know about its files:`,
  answerFirst: "Answer the question about the open course first. Then open the course file again.",
  moveFirst: "Your courses are being moved. Open the course file again when that is done.",

  about: (name: string) => `About ${name}`,
  version: (name: string, version: string) => `${name}, version ${version}`,
  aboutLead: "Write courses made of slides, and publish each one as a web copy and as a TrainLink file (SCORM 1.2). Your courses are files in your courses folder.",
  builtWith: (parts: string[]) => `Built with ${parts.join(", ")}.`,

  where: {
    title: "Where courses are kept",
    lead: (usual: boolean) => `Your courses are files in this folder on your computer${usual ? ", inside your Documents folder" : ""}:`,
    help: "Each course has a folder of its own under Slide courses, with its published versions and the pictures, recordings and documents you added. What you publish goes under Published.",
    open: "Open the courses folder",
    plan: "Move the courses to another place",
    closeFirst: "To move the courses to another place, close the open course first.",
    moving: "Moving your courses. This can take a few minutes…",
    from: "Kept now in",
    to: "The folder you chose",
    different: "Choose a different folder",
    leave: "Leave the courses where they are",
    use: "Keep courses in that folder",
    move: "Move the courses there",
    moveAgain: "Clear those copies and move the courses there",
    now: "Your courses are now kept in this folder.",
    spare: (from: string) => `Some of the old copies are still in ${from}. They are spare copies, and you can delete them there.`,
    /** What would happen, by what is in the folder the person chose. */
    planTitle: (plan: MoveOffer) => (plan.problem ? "That folder cannot be used" : plan.unfinished ? "An earlier move into that folder did not finish" : plan.there ? "That folder already holds courses" : plan.stuck ? "Keep courses in that folder?" : "Move the courses?"),
    planWords: (plan: MoveOffer) => (plan.problem
      || (plan.unfinished ? "Slide Builder was moving your courses into that folder before and was stopped part-way, so what is there is not complete. Your courses are still whole where they are kept now. Moving them again first clears away the copies the earlier move left there, and only those. Then every course is copied afresh, and each file is checked."
        : plan.there ? `It holds ${courses(plan.there)}. Slide Builder can keep courses there from now on and show those. Nothing is moved: ${plan.courses ? `your ${courses(plan.courses)} kept now` : "the folder used now"} will stay where ${plan.courses === 1 ? "it is" : "they are"}, and you can go back by choosing that folder again.`
        : plan.stuck ? "The folder used now cannot be opened, so nothing can be moved from it. Slide Builder can keep courses in the folder you chose from now on."
        : `${plan.courses ? `Your ${courses(plan.courses)}, with ${plan.courses === 1 ? "its" : "their"} versions and files, and everything you have published,` : "Everything in the courses folder"} will be copied to the folder you chose. Each file is checked after it is copied. Only then are the old copies removed. If anything goes wrong, your courses stay where they are.`)),
  },

  /** The question before changes that could not be saved are left behind. */
  leave: {
    title: { close: "Close without the last changes?", leave: "Leave without the last changes?" },
    notSaved: "The last changes to this course could not be saved.",
    stillNot: "The last changes to this course still could not be saved.",
    aside: "A copy of them is put aside on this computer. You are offered it the next time you open this course.",
    lost: "They are only in this window. If you go on without saving them, they are lost.",
    stay: "Stay with this course",
    again: "Try to save again",
    go: { close: "Close without saving", leave: "Leave without saving" },
    trying: "Saving…",
  },
};
