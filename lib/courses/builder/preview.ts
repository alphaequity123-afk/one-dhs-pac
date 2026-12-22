/**
 * The preview the builder shows: the application's own course player (public/equity-toolkit-player/), given the
 * course being written instead of the published one. The player's page, style and script are used as they are, so
 * a lesson in the preview is drawn by the same code a learner's lesson is.
 *
 * Three things are added around the player, none of them inside it, as two fixed scripts and one style served as
 * files beside the page (`previewFiles`):
 * - the course comes from the builder page that frames this one (`window.parent.courseBuilderPreview()`), with its
 *   look (`window.COURSE_LOOK`), so the player draws the block backgrounds as the exported copies do (look.ts);
 * - the player's saved progress is kept in this page's memory, so previewing never touches a person's own place in
 *   the published course;
 * - after the player draws, the window's title says it is a preview, and the links to the application's other
 *   parts beside the course are left out; a download link says that it saves its file in the published course.
 * With ?measure=1 the page also opens everything a block can hide and measures the contrast of the words on
 * coloured blocks, and tells the builder what it found (the checks list).
 */
import { backgroundCss } from "./look";

const HEADER = /<header class="top">[\s\S]*?<\/header>/;
const SCRIPTS = /<script src="\/equity-toolkit-player\/course-data\.js"><\/script>[\s\S]*?<script src="\/equity-toolkit-player\/app\.js"><\/script>/;

/** Runs before the player: gives it the course and a place for its progress that is this page only. */
const BEFORE = `(()=>{"use strict";
const give=window.parent!==window&&typeof window.parent.courseBuilderPreview==="function"?window.parent.courseBuilderPreview():null;
if(!give){document.getElementById("view").innerHTML='<div class="wrap"><h1>Preview</h1><p>This page shows a course while it is being written. It opens inside Course Builder.</p></div>';return}
const KEY="dhs-toolkit-player-v1";let kept=null;const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
Storage.prototype.getItem=function(k){return k===KEY?kept:get.call(this,k)};
Storage.prototype.setItem=function(k,v){if(k===KEY){kept=String(v);return}set.call(this,k,v)};
// The player moves focus to itself when it draws. Inside the builder that would take an author's typing away, so it waits until somebody uses this page.
const focus=HTMLElement.prototype.focus;let used=false;for(const type of ["pointerdown","keydown"])addEventListener(type,()=>{used=true},{capture:true,once:true});
HTMLElement.prototype.focus=function(o){if(used)focus.call(this,o)};
// The course as it is: a course without the analysis tool's worksheet is drawn as its exported copy draws it.
window.COURSE=give.course;
window.BRIEFS=[];
window.COURSE_LOOK=give.look;
// Links to pages of the application the course is for open at that application's public address.
window.COURSE_SITE=give.site;
window.PREVIEW=give;
const here=()=>/^#lesson-\\d+$/.test(location.hash)||location.hash==="#overview"||location.hash===""||location.hash==="#main";
let last=here()?location.hash:"#overview";if(!here())history.replaceState(null,"",last);
// Links to the analysis tool and the cultural briefs belong to the published course; the preview stays in the course.
addEventListener("hashchange",e=>{if(here()){last=location.hash;return}e.stopImmediatePropagation();history.replaceState(null,"",last);
const note=document.getElementById("preview-note");if(note)note.textContent="That link opens another part of the application in the published course. The preview stays in the course."});
const s=document.createElement("script");s.src="/equity-toolkit-player/app.js";s.onload=()=>window.dispatchEvent(new Event("preview-ready"));document.body.append(s);
})();`;

/** Runs after the player has drawn: the window's title, and the contrast measurement. */
const AFTER = `(()=>{"use strict";
const view=document.getElementById("view"),measure=new URLSearchParams(location.search).has("measure");
function dress(){
const give=window.PREVIEW;if(!give)return;
const course=give.course,m=location.hash.match(/^#lesson-(\\d+)$/),lesson=m?course.lessons[Math.min(course.lessons.length,Math.max(1,+m[1]))-1]:null;
document.title=(lesson?lesson.title+" | ":"")+course.title+" | Preview";
const whose=document.querySelector(".brand small");if(whose)whose.textContent="As a learner sees it, for "+(course.application==="dhs"?"One DHS":"One DSD");
view.querySelector(".resources")?.remove();
if(measure&&lesson)setTimeout(()=>report(lesson),60);
}
const rgb=c=>{const m=c.match(/[\\d.]+/g)||[];return {r:+m[0],g:+m[1],b:+m[2],a:m.length>3?+m[3]:1}};
const lum=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
function behind(el){for(let at=el;at;at=at.parentElement){const c=rgb(getComputedStyle(at).backgroundColor);if(c.a>.99)return c}return {r:255,g:255,b:255,a:1}}
function report(lesson){
const failures=[];
view.querySelectorAll(".reading > .learning-block").forEach((block,i)=>{
if(!block.matches(".bg-blue,.bg-navy"))return;
block.querySelectorAll("[hidden]").forEach(el=>el.removeAttribute("hidden"));block.querySelectorAll("[data-shut]").forEach(el=>el.removeAttribute("data-shut"));block.querySelectorAll("details").forEach(el=>el.open=true);
const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT);const seen=new Set();
for(let node=walker.nextNode();node;node=walker.nextNode()){
const text=node.textContent.replace(/\\s+/g," ").trim(),el=node.parentElement;if(!text||!el||el.closest("audio,option,script,style"))continue;
const style=getComputedStyle(el);if(style.visibility==="hidden"||style.display==="none"||!el.getClientRects().length)continue;
const fg=rgb(el instanceof SVGElement?style.fill:style.color),bg=behind(el),a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
const size=parseFloat(style.fontSize),large=size>=24||(size>=18.66&&+style.fontWeight>=700),needs=large?3:4.5;
if(ratio<needs&&!seen.has(text)){seen.add(text);failures.push({block:i,text:text.slice(0,60),ratio:Math.round(ratio*100)/100,needs})}}
// A chart's bars, line and points are not text, and need a contrast of 3 to 1 with what is behind them.
for(const mark of block.querySelectorAll("[data-mark]")){if(!mark.getClientRects().length)continue;
const style=getComputedStyle(mark),paint=style.fill&&style.fill!=="none"?style.fill:style.stroke,a=lum(rgb(paint)),b=lum(behind(mark)),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),text=mark.dataset.mark==="bar"?"The bars of the chart":"The line of the chart";
if(ratio<3&&!seen.has(text)){seen.add(text);failures.push({block:i,text,ratio:Math.round(ratio*100)/100,needs:3})}}});
window.parent.postMessage({type:"course-builder-contrast",lesson:lesson.id,token:new URLSearchParams(location.search).get("measure"),failures},location.origin);
}
// A download link saves nothing here: Course Builder switches the browser engine's own downloads off. The author is told so, in the preview and in the builder's status line.
addEventListener("click",e=>{const link=e.target instanceof Element?e.target.closest("a[download]"):null;if(!link)return;e.preventDefault();
const words="A download link saves its file in the published course. The preview does not save files.";
const note=document.getElementById("preview-note");if(note){note.textContent="";setTimeout(()=>{note.textContent=words},30)}
window.parent.postMessage({type:"course-builder-preview-said",words},location.origin)});
new MutationObserver(dress).observe(view,{childList:true});
addEventListener("preview-ready",dress);
})();`;

/**
 * The two scripts and the style the preview adds, as files beside the page. They are files, never words written into
 * the page, so the page can be served with a policy that runs no script and reads no style written into a page: a
 * course is drawn from a file a person opened, and nothing in such a file is ever run as script.
 */
export const PREVIEW_FILES = { before: "preview-before.js", after: "preview-after.js", style: "preview.css" } as const;
export function previewFiles(): Record<string, string> {
  return { [PREVIEW_FILES.before]: `${BEFORE}\n`, [PREVIEW_FILES.after]: `${AFTER}\n`, [PREVIEW_FILES.style]: `${backgroundCss()}\n.preview-note{margin:0;padding:0 var(--gutter)}\n` };
}

/** The preview page, made from the player's own page (public/equity-toolkit-player/index.html). `previewFiles()` go beside it. */
export function previewDocument(playerPage: string): string {
  const header = `<header class="top"><div class="topin"><span class="brand"><img src="/equity-toolkit-player/logo-3x.webp" alt="Minnesota Department of Human Services"><span><b>Preview</b><small>As a learner sees it</small></span></span></div></header><p id="preview-note" role="status" class="muted preview-note"></p>`;
  if (!HEADER.test(playerPage) || !SCRIPTS.test(playerPage)) throw new Error("The player's page has changed. Update lib/courses/builder/preview.ts to match public/equity-toolkit-player/index.html.");
  return playerPage
    .replace("<title>DHS Equity Analysis Toolkit</title>", "<title>Preview</title>")
    .replace("</head>", `<link rel="stylesheet" href="/${PREVIEW_FILES.style}"></head>`)
    .replace(HEADER, header)
    .replace(SCRIPTS, `<script src="/${PREVIEW_FILES.before}"></script><script src="/${PREVIEW_FILES.after}"></script>`);
}
