/** An e-learning course shown one topic at a time, in the shape of the app's existing e-learning courses. */
export type CourseLink = { label: string; href: string; note?: string };
export type Feedback = { title: string; body: string };
export type ChoiceOption = { id: string; text: string; correct: boolean };
export type Topic =
  | { kind: "text"; title: string; paragraphs: string[]; points?: string[]; links?: CourseLink[] }
  | { kind: "cards"; title: string; intro?: string; cards: { title: string; body: string }[]; after?: string[] }
  | { kind: "tabs"; title: string; intro: string; tabs: { label: string; heading: string; body: string[] }[] }
  | { kind: "choice"; title: string; situation: string[]; prompt: string; options: ChoiceOption[]; right: Feedback; wrong: Feedback }
  | { kind: "truefalse"; title: string; statement: string; answer: boolean; right: Feedback; wrong: Feedback }
  | { kind: "resources"; title: string; columns: { heading: string; links?: CourseLink[]; items?: string[] }[]; closing?: string[] };
export type Module = {
  id: string;
  label: string;
  title: string;
  summary: string;
  minutes: number;
  objectives: string[];
  topics: Topic[];
};
export type Course = {
  id: string;
  basePath: string;
  eyebrow: string;
  title: string;
  summary: string;
  putToUse: string;
  practice: string[];
  outcomes: string[];
  modules: Module[];
  sources: CourseLink[];
  note?: string;
};
