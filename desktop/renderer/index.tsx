/**
 * The page of the desktop application: the same builder the tests draw (components/course-builder), given the desktop
 * host. Bundled into static files by scripts/build.mjs; nothing here runs on a server.
 */
import { createRoot } from "react-dom/client";
import { CourseBuilder } from "@/components/course-builder/builder";
import type { Media } from "@/lib/courses/builder/checks";
import { GLOBAL, type PageBridge } from "../shared/bridge";
import { desktopHost } from "./host";
import { keepInSight } from "./in-sight";
import "./desktop.css";

async function show() {
  const root = document.getElementById("root")!;
  const bridge = (window as unknown as Record<string, PageBridge | undefined>)[GLOBAL];
  if (!bridge) { root.textContent = "Course Builder opens as an application of its own. Start it from its icon."; return; }
  // The program's own photographs, recordings and documents, listed when the application was built.
  const media = await (await fetch("/media.json")).json() as Media;
  keepInSight();
  createRoot(root).render(<CourseBuilder media={media} host={desktopHost(bridge)} />);
}
void show();
