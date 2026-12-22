import { NO_STORE, ownerRequest } from "@/lib/slides/server/guard";

/**
 * The page the editor's canvas draws slides in: the learner player's own style sheet and scripts, without a course.
 * The editor calls SlidePlayer.drawSlide() in it, so the canvas shows a slide exactly as learners see it. Kept in a
 * frame of its own, so the player's styles and the editor's never meet.
 */
const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>Slide drawing</title>
<link rel="stylesheet" href="/slide-player/style.css">
<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}.frame{max-width:none}.stage{border:0}.panel.is-shown,dialog.panel.is-shown{display:block!important}
.reading-number{position:absolute;z-index:5;display:flex;align-items:center;justify-content:center;min-width:calc(40 * var(--unit));height:calc(40 * var(--unit));padding:0 calc(6 * var(--unit));border-radius:calc(20 * var(--unit));background:#003865;color:#fff;font-weight:700;font-size:calc(24 * var(--unit));box-shadow:0 0 0 2px #fff}</style>
</head><body><div class="frame" id="frame"></div>
<script src="/slide-player/wording.js"></script><script src="/slide-player/engine.js"></script><script src="/slide-player/saving.js"></script><script src="/slide-player/media.js"></script><script src="/slide-player/app.js"></script>
</body></html>`;

export async function GET(request: Request) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  return new Response(PAGE, { headers: { ...NO_STORE, "Content-Type": "text/html; charset=utf-8", "X-Frame-Options": "SAMEORIGIN" } });
}
