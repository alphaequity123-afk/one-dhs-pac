/**
 * Course Builder, the desktop application: one window that shows the builder's own pages from the application's own
 * address (scheme.ts), with no Node in the page, and a short list of checked calls for everything that touches the
 * computer (bridge.ts). It makes no network request of any kind. docs/COURSE-BUILDER-DESKTOP.md explains the design.
 *
 * The window, the session, the menu and the check the program makes of itself are in shell.ts, which Slide Builder
 * runs too; what is Course Builder's own is named here.
 */
import { CALLS, CHANNEL, EVENTS } from "../shared/bridge";
import { PAGE, RUN } from "../shared/self-check";
import { bridge } from "./bridge";
import { FOLDER_NAME } from "./move";
import { mayShow, respond, SCHEME } from "./scheme";
import { checkOnDisk } from "./self-check";
import { run, type Offered } from "./shell";

const COURSE_FILES: Offered = [{ name: "Course files", extensions: ["json"] }];

run({
  name: FOLDER_NAME,
  scheme: SCHEME,
  calls: CALLS,
  channel: CHANNEL,
  events: EVENTS,
  bridge,
  respond,
  mayShow,
  saveWindow: () => ({ title: "Save the course file", offered: COURSE_FILES }),
  courseFiles: COURSE_FILES,
  selfCheck: { page: PAGE, run: RUN, onDisk: checkOnDisk },
});
