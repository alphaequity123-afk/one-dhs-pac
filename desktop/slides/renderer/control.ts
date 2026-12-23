/**
 * What Slide Builder's page does beside the builder's own screens: it finds the courses folder open, or says why it is
 * not; it hears the menu and the window; and it asks the person before work is left behind. It is plain code with no
 * React in it, so the tests join it straight to the main process's side (tests/unit/slides-page.test.tsx). program.tsx
 * draws what `now()` says.
 *
 * Sentences from the main process are kept here as text, and drawn as text.
 */
import type { BridgeEvent, FolderNote, MoveOffer, Trouble } from "../shared/bridge";
import { said, slideDesktopHost, type DesktopBridge, type NotKept } from "./slide-host";
import { PAGE, type Way } from "./words";

export type Panel =
  | { kind: "where"; where: { path: string; usual: boolean } | null; plan: MoveOffer | null; busy: boolean; said: string;
    /** Courses are moved only while none is open. */
    mayMove: boolean }
  | { kind: "about"; about: { name: string; version: string; parts: string[] } }
  /** Something to read and close: why a choice came to nothing, or what to know about a course file that was opened. */
  | { kind: "told"; title: string; lead: string; lines: string[] };

export type Asking = NotKept & {
  /** The changes are being tried once more. */
  trying: boolean;
  /** They were tried again, and still could not be saved. */
  again: boolean;
};

export type PageState = {
  folder: { is: "looking" } | { is: "open" } | { is: "closed"; trouble: Trouble | null; busy: boolean; said: string };
  /** What opening the courses folder found and put right, until the person goes to another screen. */
  found: string;
  /** The courses the last list could not read. */
  unread: FolderNote[];
  /** Whether the disk the courses are on has little room left. */
  short: boolean;
  /** The course file being opened, by its name. */
  opening: string;
  panel: Panel | null;
  asking: Asking | null;
  /** How often a new course was asked for from the menu. Each time, the list is shown with the keyboard in the title field. */
  wanted: number;
};

export type Control = ReturnType<typeof pageControl>;

/** @param options.dialogOpen Whether one of the builder's own dialogs is open: it is finished with before the menu starts a course. */
export function pageControl(bridge: DesktopBridge, options: { dialogOpen?: () => boolean } = {}) {
  let state: PageState = { folder: { is: "looking" }, found: "", unread: [], short: false, opening: "", panel: null, asking: null, wanted: 0 };
  const watching = new Set<() => void>();
  const set = (change: Partial<PageState>) => { state = { ...state, ...change }; for (const changed of [...watching]) changed(); };
  /** Changes the dialog about where courses are kept, while it is the one that is open. */
  const setWhere = (change: Partial<Extract<Panel, { kind: "where" }>>) => { if (state.panel?.kind === "where") set({ panel: { ...state.panel, ...change } }); };
  const tell = (title: string, lines: string[], lead = "") => set({ panel: { kind: "told", title, lead, lines } });

  let choose: ((choice: "stay" | "go" | "again") => void) | null = null;
  const host = slideDesktopHost(bridge, {
    ask: about => new Promise(resolve => {
      choose = resolve;
      set({ asking: { ...about, trying: false, again: state.asking !== null } });
    }),
    kept: () => set({ asking: null }),
    listed: read => { void (read ? learn() : lookOnce()); },
  });
  const { nav } = host;
  // What was said about the start is read once: it is gone when the person comes back to the list.
  nav.watch(() => { if (nav.place().screen !== "list" && state.found) set({ found: "" }); });

  /** What the list alone does not say: the courses it could not read, and a disk that is nearly full. */
  const learn = async () => {
    const [unread, room] = await Promise.all([bridge.slideUnread().catch(() => []), bridge.room().catch(() => ({ short: false }))]);
    set({ unread, short: room.short });
  };
  /** After a list that failed: whether the folder itself is the trouble. When it is not, the list says what went wrong. */
  const lookOnce = async () => {
    const trouble = await bridge.trouble().catch(() => null);
    if (trouble) set({ folder: { is: "closed", trouble, busy: false, said: "" } });
  };

  const look = async () => {
    let trouble: Trouble | null;
    try { trouble = await bridge.trouble(); } catch (error) { set({ folder: { is: "closed", trouble: null, busy: false, said: said(error) } }); return; }
    if (trouble) { set({ folder: { is: "closed", trouble, busy: false, said: "" } }); return; }
    const found = await bridge.opened().catch(() => "");
    set({ folder: { is: "open" }, found });
  };

  /** Takes a way on from a folder that is not open, then looks at the folder again. */
  const take = async (way: Way) => {
    if (state.folder.is !== "closed" || state.folder.busy) return;
    const { trouble } = state.folder, stopped = (words: string) => set({ folder: { is: "closed", trouble, busy: false, said: words } });
    set({ folder: { is: "closed", trouble, busy: true, said: PAGE.working } });
    try {
      if (way === "usual") await bridge.useUsual();
      else if (way === "last") await bridge.useLast();
      else if (way === "empty") await bridge.startEmpty();
      else if (way === "choose") {
        const offer = await bridge.planMove();
        if (!offer) return stopped(PAGE.noFolder);
        if (offer.problem) return stopped(offer.problem);
        await bridge.move(offer.grant, "use");
      }
    } catch (error) { return stopped(said(error)); }
    await look();
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Where courses are kept

  const whereKept = async () => {
    if (state.folder.is !== "open" || (state.panel?.kind === "where" && state.panel.busy)) return;
    set({ panel: { kind: "where", where: null, plan: null, busy: false, said: "", mayMove: nav.place().screen === "list" } });
    try { setWhere({ where: await bridge.where() }); } catch (error) { setWhere({ said: said(error) }); }
  };
  const openFolder = async () => { try { await bridge.openFolder(); setWhere({ said: "" }); } catch (error) { setWhere({ said: said(error) }); } };
  const plan = async () => {
    if (state.panel?.kind !== "where" || !state.panel.mayMove || state.panel.busy) return;
    setWhere({ busy: true, said: "" });
    try {
      const offer = await bridge.planMove();
      setWhere(offer ? { plan: offer, busy: false } : { busy: false, said: PAGE.noFolder });
    } catch (error) { setWhere({ busy: false, said: said(error) }); }
  };
  const move = async (how: "move" | "use") => {
    if (state.panel?.kind !== "where" || !state.panel.plan?.grant || state.panel.busy) return;
    const { grant, from } = state.panel.plan;
    setWhere({ busy: true, said: how === "move" ? PAGE.where.moving : PAGE.working });
    try {
      const { left } = await bridge.move(grant, how);
      const where = await bridge.where();
      setWhere({ where, plan: null, busy: false, said: `${PAGE.where.now}${left ? ` ${PAGE.where.spare(from)}` : ""}` });
      // The courses in the list are the ones in the folder used now.
      nav.go({ screen: "list" });
    } catch (error) {
      // The word for the folder is good once, so another try starts from choosing it again.
      setWhere({ plan: null, busy: false, said: said(error) });
      await lookOnce();
    }
  };

  // ---------------------------------------------------------------------------------------------------------------
  // The menu

  const newCourse = async () => {
    if (state.folder.is !== "open" || state.panel || state.asking || options.dialogOpen?.()) return;
    if (!(await host.leaveCourse())) return;
    if (nav.place().screen !== "list") nav.go({ screen: "list" });
    set({ wanted: state.wanted + 1 });
  };
  // Course files are opened one after another, and each says what became of it.
  let turn: Promise<void> = Promise.resolve();
  const openCourseFile = (token: string, name: string) => {
    if (state.asking) return tell(PAGE.fileRefused, [PAGE.answerFirst]);
    if (state.panel?.kind === "where" && state.panel.busy) return setWhere({ said: PAGE.moveFirst });
    set({ panel: null });
    turn = turn.then(() => openOne(token, name));
  };
  const openOne = async (token: string, name: string) => {
    if (!(await host.leaveCourse())) return;
    set({ opening: name });
    const answer = await host.openCourseFile(token);
    set({ opening: "" });
    if (answer.ok) {
      const { course, notes = [] } = answer;
      // The person may have gone on writing in the meantime.
      if (await host.leaveCourse()) {
        nav.go({ screen: "editor", course: course.id });
        if (notes.length) tell(PAGE.fileAdded, notes, PAGE.fileNotes(course.title));
      } else tell(PAGE.fileAdded, [PAGE.fileInList(course.title), ...notes]);
    } else if (!("canceled" in answer)) tell(PAGE.fileRefused, answer.problems);
  };
  const about = async () => { try { set({ panel: { kind: "about", about: await bridge.about() } }); } catch (error) { tell(PAGE.notDone, [said(error)]); } };

  const hear = (event: BridgeEvent) => {
    if (event.type === "new-course") void newCourse();
    else if (event.type === "course-file") openCourseFile(event.token, event.name);
    else if (event.type === "where-kept") void whereKept();
    else if (event.type === "about") void about();
    else if (event.type === "said") tell(PAGE.notDone, [event.words.replace(/^Refused: /, "")]);
    // "closing" is the host's: it keeps the open course first (slide-host.ts).
  };
  bridge.listen(hear);

  return {
    host,
    now: () => state,
    watch(changed: () => void) { watching.add(changed); return () => { watching.delete(changed); }; },
    look, take, whereKept, openFolder, plan, move,
    /** Lists the courses once more, after some could not be read. */
    again() { nav.go({ screen: "list" }); },
    /** Puts away the folder the person chose, and leaves the courses where they are. */
    forget() { if (state.panel?.kind === "where" && !state.panel.busy) setWhere({ plan: null, said: "" }); },
    /** Closes the dialog that is open. Nothing closes it while courses are being moved. */
    close() { if (!(state.panel?.kind === "where" && state.panel.busy)) set({ panel: null }); },
    /** The person's answer about changes that could not be saved. */
    answer(choice: "stay" | "go" | "again") {
      if (!state.asking || state.asking.trying || !choose) return;
      const answered = choose;
      choose = null;
      // The question stays while the changes are tried once more: it is asked again, or the work goes on without it.
      set({ asking: choice === "again" ? { ...state.asking, trying: true } : null });
      answered(choice);
    },
  };
}
