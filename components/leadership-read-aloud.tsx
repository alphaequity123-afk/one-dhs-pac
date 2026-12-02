"use client";
import { useEffect, useRef, useState } from "react";
import { KellySpeaker } from "@/components/ask-speech";

/**
 * Reads the core teaching aloud in John's voice (owner, 2026-12-02). This used to use the browser's own speech,
 * which reads in whatever robotic voice the phone or computer has. John is one of the program's approved voices and
 * is asked for by name through the program's voice route. If he cannot be reached the page says so; it never falls
 * back to the device voice. The buttons are the ones the page always had.
 */
type Reading = "Stopped" | "Starting" | "Reading" | "Paused" | "Unavailable";

export function LeadershipReadAloud({ text }: { text: string }) {
  const [state, setState] = useState<Reading>("Stopped");
  const speaker = useRef<KellySpeaker | null>(null);

  useEffect(() => {
    speaker.current = new KellySpeaker(
      speaking => setState(was => (speaking ? "Starting" : was === "Unavailable" ? was : "Stopped")),
      () => setState("Unavailable"),
      "john",
      () => setState(was => (was === "Starting" ? "Reading" : was)),
    );
    return () => { speaker.current?.stop(); speaker.current = null; };
  }, []);

  function play() {
    const voice = speaker.current;
    if (!voice) return;
    document.querySelectorAll<HTMLMediaElement>("audio,video").forEach(media => media.pause());
    // A reading is something the person asked to hear, so a phone's ringer switch does not silence it.
    try { const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (session) session.type = "playback"; } catch { /* not offered here */ }
    voice.unlock();
    setState("Starting");
    void voice.speak(text);
  }
  function pauseOrResume() {
    if (state === "Paused") { speaker.current?.resume(); setState("Reading"); }
    else { speaker.current?.pause(); setState("Paused"); }
  }
  function stop() { speaker.current?.stop(); setState("Stopped"); }

  return <div>
    <p>Hear the core teaching read aloud. The text below is the same teaching.</p>
    <div className="development-actions development-voice">
      <button type="button" onClick={play}>Listen</button>
      <button type="button" disabled={state !== "Reading" && state !== "Paused"} onClick={pauseOrResume}>{state === "Paused" ? "Resume" : "Pause"}</button>
      <button type="button" onClick={stop}>Stop</button>
    </div>
    <p role="status" className="development-voice-status">{state === "Unavailable" ? "Reading unavailable. The full text is below." : state}</p>
  </div>;
}
