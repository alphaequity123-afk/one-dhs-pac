/**
 * The page of Slide Builder: the slide builder the website draws (components/slide-builder), given the desktop host,
 * in the window of a program of its own. Bundled into static files by scripts/build.mjs; nothing here runs on a server.
 */
import { createRoot } from "react-dom/client";
import "@/components/slide-builder/slide-builder.css";
import { keepInSight } from "../../renderer/in-sight";
import { GLOBAL } from "../shared/bridge";
import { pageControl } from "./control";
import "./page.css";
import { SlideProgram } from "./program";
import type { DesktopBridge } from "./slide-host";
import { PAGE } from "./words";

const root = document.getElementById("root")!;
const bridge = (window as unknown as Record<string, DesktopBridge | undefined>)[GLOBAL];
if (bridge) {
  keepInSight();
  createRoot(root).render(<SlideProgram control={pageControl(bridge, { dialogOpen: () => document.querySelector("dialog[open]") !== null })} />);
} else root.textContent = PAGE.start;
