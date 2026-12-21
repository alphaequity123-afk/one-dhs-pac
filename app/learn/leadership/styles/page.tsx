import { permanentRedirect } from "next/navigation";

/** The sixteen styles are listed on the Leadership page; this address leads there instead of a missing page (2026-12-21). */
export default function LeadershipStylesIndex() {
  permanentRedirect("/learn/leadership?full=1#find-a-style");
}
