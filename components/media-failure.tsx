"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Shown beside any recording that fails to load (accessibility: a failure is never silent). */
export const RECORDING_FAILED = "This recording could not be loaded. Read its transcript, or try again.";

/**
 * Wrap an <audio> or <video> (and nothing else that plays) to tell the person when it cannot be loaded.
 * The message appears under the player and is announced politely. `transcript` adds a link to the words
 * where they live at another address; where the words are already on the page, say where in `message`.
 * "Try again" reloads the recording and gives it one more chance to play.
 */
export function MediaFailure({ children, transcript, message = RECORDING_FAILED }: { children: ReactNode; transcript?: string; message?: string }) {
  const scope = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const media = () => scope.current?.querySelector<HTMLMediaElement>("audio, video") ?? null;
  useEffect(() => {
    const box = scope.current;
    if (!box) return;
    // Media errors do not bubble, so listen on the way down. A failed <source> reports on the source itself;
    // a failed caption track is not a failure to play.
    const fail = (event: Event) => { if (event.target instanceof HTMLMediaElement || event.target instanceof HTMLSourceElement) setFailed(true); };
    const recover = (event: Event) => { if (event.target instanceof HTMLMediaElement) setFailed(false); };
    box.addEventListener("error", fail, true);
    box.addEventListener("loadeddata", recover, true);
    box.addEventListener("playing", recover, true);
    // The recording may have failed before this code was ready.
    if (box.querySelector<HTMLMediaElement>("audio, video")?.error) setFailed(true);
    return () => { box.removeEventListener("error", fail, true); box.removeEventListener("loadeddata", recover, true); box.removeEventListener("playing", recover, true); };
  }, []);
  function retry() {
    const player = media();
    if (!player) return;
    setFailed(false);
    player.load();
    void player.play().catch(() => undefined);
  }
  return <div ref={scope} className="media-failure-scope">
    {children}
    <p role="status" aria-live="polite" className="media-failure">
      {failed ? <>{message}{transcript ? <> <a href={transcript}>Read the transcript</a></> : null} <button type="button" className="media-retry" onClick={retry}>Try again</button></> : null}
    </p>
  </div>;
}
