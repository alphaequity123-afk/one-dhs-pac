/**
 * The two pages Slide Builder shows in frames: the page its canvas draws a slide in (slide-canvas.html) and the
 * owner's preview (slide-preview.html). Both are files of the program, written by the build from the learner
 * player's own page (lib/slides/preview.ts; desktop/scripts/slide-kit.ts). This says which files they are, the policy
 * they are served with, and where a frame of the builder's page may go. Nothing here touches the disk.
 *
 * Slide Builder's handler (scheme.ts, beside this file) calls it in two places. Written as Course Builder's handler
 * is written, they are:
 *
 *   import { isSlideFrame, slidePolicy } from "./slide-pages";
 *
 *   export const policyFor = (file: string) => slidePolicy(file) ?? PAGE_POLICY;
 *
 *   and the last line of mayShow():
 *   return top ? [...TOP_PAGES, ...alsoTop].includes(url.pathname) : isSlideFrame(url.pathname);
 *
 * The main process needs nothing more for this, so long as it asks mayShow() before any frame goes anywhere and gives
 * the bridge to the window's own page only, as Course Builder's does: then neither framed page can reach the disk.
 *
 * Why the policy matters here. The canvas page is drawn in by the builder's page, so it has to come from the same
 * place as that page, and a script running in it could reach the builder's page. So no script, style or handler
 * written inside these pages may run: every script and style they have is a file of the program, and words an
 * author typed are only ever placed as text.
 */
import { SLIDE_PAGES } from "../../../lib/slides/preview";

/**
 * What a framed slide page may load: the program's own files and nothing else. No script or style written inside
 * the page, no handler written on a tag, nothing from outside the program, nothing sent anywhere. The player
 * sets a few styles on single tags (where a picture or a shape is placed), which is all `style-src-attr` allows.
 * The same policy, word for word, as Course Builder's preview is served with (PREVIEW_POLICY in desktop/main/scheme.ts).
 */
export const SLIDE_PAGE_POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; worker-src 'none'";

const PAGES: readonly string[] = [SLIDE_PAGES.canvas, SLIDE_PAGES.preview];

/**
 * Whether a file of the program, named as the handler names it ("slide-canvas.html"), is one of the two pages.
 * Capital letters make no difference: a Windows disk gives the same file for SLIDE-CANVAS.HTML, so the page keeps its
 * policy however its name is spelled.
 */
export const isSlidePage = (file: string): boolean => PAGES.includes(file.toLowerCase());

/** The policy one of the two pages is served with; nothing for any other file, whose policy is the handler's to say. */
export const slidePolicy = (file: string): string | undefined => isSlidePage(file) ? SLIDE_PAGE_POLICY : undefined;

/**
 * Whether a frame may go to this path of the program's own address: exactly "/slide-canvas.html" or
 * "/slide-preview.html", as the builder's page writes them. What follows a "?" is not part of a path, so the preview
 * can be asked for a slide and a view.
 */
export const isSlideFrame = (pathname: string): boolean => PAGES.some(page => pathname === `/${page}`);
