/**
 * The preview the builder shows: the application's own course player (public/equity-toolkit-player/), given the
 * course being written instead of the published one. The player's page, style and script are used as they are, so
 * a lesson in the preview is drawn by the same code a learner's lesson is.
 *
 * Three things are added around the player, none of them inside it:
 * - the course comes from the builder page that frames this one (`window.parent.courseBuilderPreview()`);
 * - the player's saved progress is kept in this page's memory, so previewing never touches a person's own place in
 *   the published course;
 * - what the format has no place for is applied after the player draws: block backgrounds, the cover photograph,
 *   and the course's own title where the player's page names the Equity Analysis Toolkit.
 * With ?measure=1 the page also opens everything a block can hide and measures the contrast of the words on
 * coloured blocks, and tells the builder what it found (the checks list).
 */
import { backgroundCss } from "./look";

const HEADER = /<header class="top">[\s\S]*?<\/header>/;
const SCRIPTS = /<script src="\/equity-toolkit-player\/course-data\.js"><\/script>[\s\S]*?<script src="\/equity-toolkit-player\/app\.js"><\/script>/;

/** Runs before the player: gives it the course and a place for its progress that is this page only. */
const BEFORE = `(()=>{"use strict";
const give=window.parent!==window&&typeof window.parent.courseBuilderPreview==="function"?window.parent.courseBuilderPreview():null;
if(!give){document.getElementById("view").innerHTML='<div class="wrap"><h1>Preview</h1><p>This page shows a course while it is being written. Open it from the course builder.</p><p><a href="/learn/course-builder">Open the course builder</a></p></div>';return}
const KEY="dhs-toolkit-player-v1";let kept=null;const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
Storage.prototype.getItem=function(k){return k===KEY?kept:get.call(this,k)};
Storage.prototype.setItem=function(k,v){if(k===KEY){kept=String(v);return}set.call(this,k,v)};
// The player moves focus to itself when it draws. Inside the builder that would take an author's typing away, so it waits until somebody uses this page.
const focus=HTMLElement.prototype.focus;let used=false;for(const type of ["pointerdown","keydown"])addEventListener(type,()=>{used=true},{capture:true,once:true});
HTMLElement.prototype.focus=function(o){if(used)focus.call(this,o)};
const none={id:"none",title:"",version:"",authorityNote:"",preparationIntro:"",preparation:[],stages:[]};
window.COURSE=Object.assign({full:none,scan:none,mapping:[]},give.course);
window.BRIEFS=[];
window.PREVIEW=give;
const here=()=>/^#lesson-\\d+$/.test(location.hash)||location.hash==="#overview"||location.hash===""||location.hash==="#main";
let last=here()?location.hash:"#overview";if(!here())history.replaceState(null,"",last);
// Links to the analysis tool and the cultural briefs belong to the published course; the preview stays in the course.
addEventListener("hashchange",e=>{if(here()){last=location.hash;return}e.stopImmediatePropagation();history.replaceState(null,"",last);
const note=document.getElementById("preview-note");if(note)note.textContent="That link opens another part of the application in the published course. The preview stays in the course."});
const s=document.createElement("script");s.src="/equity-toolkit-player/app.js";s.onload=()=>window.dispatchEvent(new Event("preview-ready"));document.body.append(s);
})();`;

/** Runs after the player has drawn: backgrounds, cover and title, and the contrast measurement. */
const AFTER = `(()=>{"use strict";
const view=document.getElementById("view"),measure=new URLSearchParams(location.search).has("measure");
function dress(){
const give=window.PREVIEW;if(!give)return;
const course=give.course,m=location.hash.match(/^#lesson-(\\d+)$/),lesson=m?course.lessons[Math.min(course.lessons.length,Math.max(1,+m[1]))-1]:null;
document.title=(lesson?lesson.title+" | ":"")+course.title+" | Preview";
const label=view.querySelector(".sidelabel");if(label&&label.firstChild&&label.firstChild.nodeType===3)label.firstChild.textContent=course.title;
const h1=view.querySelector(".cover h1");if(h1)h1.textContent=course.title;
const hero=view.querySelector("img.hero");
if(hero){const c=give.look.cover;if(c){hero.src=c.base+"-1600.webp";hero.alt=c.alt;hero.width=c.width;hero.height=c.height;if(c.focus)hero.style.objectPosition=c.focus}else hero.remove()}
view.querySelector(".resources")?.remove();
if(lesson){const tones=give.look.backgrounds[lesson.id]||[];
view.querySelectorAll(".reading > .learning-block").forEach((el,i)=>{const tone=tones[i];if(tone&&tone!=="white")el.classList.add("bg-"+tone)})}
if(measure&&lesson)setTimeout(()=>report(lesson),60);
}
const rgb=c=>{const m=c.match(/[\\d.]+/g)||[];return {r:+m[0],g:+m[1],b:+m[2],a:m.length>3?+m[3]:1}};
const lum=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
function behind(el){for(let at=el;at;at=at.parentElement){const c=rgb(getComputedStyle(at).backgroundColor);if(c.a>.99)return c}return {r:255,g:255,b:255,a:1}}
function report(lesson){
const failures=[];
view.querySelectorAll(".reading > .learning-block").forEach((block,i)=>{
if(!block.matches(".bg-blue,.bg-navy"))return;
block.querySelectorAll("[hidden]").forEach(el=>el.removeAttribute("hidden"));block.querySelectorAll("details").forEach(el=>el.open=true);
const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT);const seen=new Set();
for(let node=walker.nextNode();node;node=walker.nextNode()){
const text=node.textContent.replace(/\\s+/g," ").trim(),el=node.parentElement;if(!text||!el||el.closest("audio,option,script,style"))continue;
const style=getComputedStyle(el);if(style.visibility==="hidden"||style.display==="none")continue;
const fg=rgb(style.color),bg=behind(el),a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
const size=parseFloat(style.fontSize),large=size>=24||(size>=18.66&&+style.fontWeight>=700),needs=large?3:4.5;
if(ratio<needs&&!seen.has(text)){seen.add(text);failures.push({block:i,text:text.slice(0,60),ratio:Math.round(ratio*100)/100,needs})}}});
window.parent.postMessage({type:"course-builder-contrast",lesson:lesson.id,token:new URLSearchParams(location.search).get("measure"),failures},location.origin);
}
new MutationObserver(dress).observe(view,{childList:true});
addEventListener("preview-ready",dress);
})();`;

/** The preview page, made from the player's own page (public/equity-toolkit-player/index.html). */
export function previewDocument(playerPage: string): string {
  const header = `<header class="top"><div class="topin"><span class="brand"><img src="/equity-toolkit-player/logo-3x.webp" alt="Minnesota Department of Human Services"><span><b>Preview</b><small>As a learner sees it</small></span></span></div></header><p id="preview-note" role="status" class="muted" style="margin:0;padding:0 var(--gutter)"></p>`;
  if (!HEADER.test(playerPage) || !SCRIPTS.test(playerPage)) throw new Error("The player's page has changed. Update lib/courses/builder/preview.ts to match public/equity-toolkit-player/index.html.");
  return playerPage
    .replace("<title>DHS Equity Analysis Toolkit</title>", "<title>Preview</title>")
    .replace("</head>", `<style>${backgroundCss()}</style></head>`)
    .replace(HEADER, header)
    .replace(SCRIPTS, `<script>${BEFORE}</script><script>${AFTER}</script>`);
}
