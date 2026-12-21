"use client";
import { useEffect, useRef, useState } from "react";
import { KellySpeaker } from "@/components/ask-speech";

/**
 * Reads the core teaching aloud in Kelly's voice (owner, 2026-12-20: Kelly reads trainings and every read-aloud
 * outside Ask and the cultural briefs; see lib/voice-areas.ts). She is asked for by name through the program's
 * voice route. If she cannot be reached the page says so; it never falls back to another voice or the device voice. The buttons are the ones the page always had.
 *
 * When the page has Kelly's finished recording of these exact words (lib/kelly-readings.ts), Listen plays that
 * recording, which needs no voice service. If the recording cannot be loaded, her live voice is asked instead.
 */
type Reading = "Stopped" | "Starting" | "Reading" | "Paused" | "Unavailable";

export function LeadershipReadAloud({ text, recording }: { text: string; recording?: string | null }) {
  const [state, setState] = useState<Reading>("Stopped");
  const speaker = useRef<KellySpeaker | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  // True while the recording is what is playing; false while Kelly's live voice is.
  const recorded = useRef(false);

  useEffect(() => {
    speaker.current = new KellySpeaker(
      speaking => setState(was => (speaking ? "Starting" : was === "Unavailable" ? was : "Stopped")),
      () => setState("Unavailable"),
      "general",
      () => setState(was => (was === "Starting" ? "Reading" : was)),
    );
    return () => {
      speaker.current?.stop(); speaker.current = null;
      const audio = player.current;
      if (audio) { audio.onplaying = audio.onended = audio.onerror = null; audio.pause(); audio.removeAttribute("src"); player.current = null; }
    };
  }, []);

  function live() {
    const voice = speaker.current;
    if (!voice) { setState("Unavailable"); return; }
    recorded.current = false;
    setState("Starting");
    void voice.speak(text);
  }

  function play() {
    const voice = speaker.current;
    if (!voice) return;
    document.querySelectorAll<HTMLMediaElement>("audio,video").forEach(media => media.pause());
    // A reading is something the person asked to hear, so a phone's ringer switch does not silence it.
    try { const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (session) session.type = "playback"; } catch { /* not offered here */ }
    voice.unlock();
    voice.stop();
    if (!recording) { live(); return; }
    const audio = player.current ?? (player.current = new Audio());
    recorded.current = true;
    audio.onplaying = () => setState("Reading");
    audio.onended = () => setState("Stopped");
    // A recording that cannot be loaded or played hands over to Kelly's live voice, once.
    audio.onerror = () => { if (recorded.current) live(); };
    audio.preload = "auto";
    audio.src = recording;
    audio.currentTime = 0;
    setState("Starting");
    audio.play().catch(error => { if (recorded.current && (error as { name?: string } | null)?.name !== "AbortError") live(); });
  }
  function pauseOrResume() {
    const audio = recorded.current ? player.current : null;
    if (state === "Paused") { if (audio) void audio.play(); else speaker.current?.resume(); setState("Reading"); }
    else { if (audio) audio.pause(); else speaker.current?.pause(); setState("Paused"); }
  }
  function stop() {
    const audio = player.current;
    if (audio) { recorded.current = false; audio.pause(); audio.currentTime = 0; }
    speaker.current?.stop();
    setState("Stopped");
  }

  return <div>
    <p>Listen to the core teaching. The text below is the same teaching.</p>
    <div className="development-actions development-voice">
      <button type="button" onClick={play}>Listen</button>
      <button type="button" disabled={state !== "Reading" && state !== "Paused"} onClick={pauseOrResume}>{state === "Paused" ? "Resume" : "Pause"}</button>
      <button type="button" onClick={stop}>Stop</button>
    </div>
    <p role="status" className="development-voice-status" data-state={state}>{state === "Unavailable" ? "Reading unavailable. The full text is below." : state}</p>
  </div>;
}
