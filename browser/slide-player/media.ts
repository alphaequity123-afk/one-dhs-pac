'use strict';
// Narration, captions and video. A recording never plays until the learner has chosen sound: "Begin with narration"
// on the start slide, or Play. Captions come from cues in the course data, so they also work when a web copy is
// opened from a folder. Timed objects follow the sentence being spoken only while narration plays.

/** The sentence being spoken at a time: the last whose start has passed. */
function sentenceAt(starts: readonly number[] | undefined, seconds: number): number {
  if (!starts?.length) return 0;
  let index = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= seconds + 0.05) index = i;
  return index;
}

/** The caption on screen at a time, if any. */
function cueAt(cues: readonly Cue[] | undefined, seconds: number): Cue | undefined {
  return cues?.find(cue => seconds >= cue.start && seconds < cue.end);
}

/** "1:05", "1:02:05": a time as people read it. */
function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const h = Math.floor(whole / 3600), m = Math.floor((whole % 3600) / 60), s = whole % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** What the narration controls show. */
interface NarrationState {
  /** A recording is loaded. */
  ready: boolean;
  playing: boolean;
  time: number;
  duration: number;
  /** The sentence being spoken: an index into the script's sentences. */
  sentence: number;
  cue: Cue | undefined;
  /** The recording could not be played. */
  failed: boolean;
}

interface Narrator {
  /** Loads a recording (or none) without playing it. `at` is where to start, in seconds. */
  load(narration: LearnerNarration | undefined, recording: LearnerMedia | undefined, captions: readonly Cue[] | undefined, at?: number): void;
  play(): Promise<boolean>;
  pause(): void;
  restart(): void;
  seek(seconds: number): void;
  state(): NarrationState;
  onChange(listener: (state: NarrationState) => void): void;
}

function makeNarrator(audio: HTMLAudioElement): Narrator {
  let narration: LearnerNarration | undefined, cues: readonly Cue[] | undefined, seconds = 0, failed = false;
  // A saved place to go to once the recording's length is known. Loading another recording first forgets it, so a
  // place saved for one slide never moves the next slide's recording.
  let pendingSeek: (() => void) | null = null;
  const listeners: ((state: NarrationState) => void)[] = [];
  const ready = () => Boolean(audio.getAttribute('src'));
  const state = (): NarrationState => {
    const time = audio.currentTime || 0;
    return {
      ready: ready(), playing: ready() && !audio.paused && !audio.ended, time,
      duration: Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds,
      sentence: sentenceAt(narration?.starts, time), cue: cueAt(cues, time), failed,
    };
  };
  const changed = () => { const now = state(); for (const listener of listeners) listener(now); };
  for (const type of ['play', 'pause', 'ended', 'timeupdate', 'seeked', 'loadedmetadata']) audio.addEventListener(type, changed);
  audio.addEventListener('error', () => { if (ready()) { failed = true; changed(); } });

  return {
    load(next, recording, captions, at = 0) {
      audio.pause();
      if (pendingSeek) { audio.removeEventListener('loadedmetadata', pendingSeek); pendingSeek = null; }
      narration = next; cues = captions; failed = false;
      seconds = recording?.seconds ?? captions?.at(-1)?.end ?? 0;
      if (recording?.src) {
        audio.src = recording.src;
        audio.preload = 'metadata';
        try { audio.currentTime = at; } catch { /* set once the recording's length is known */ }
        if (at) {
          const seek = () => { pendingSeek = null; audio.currentTime = Math.min(at, audio.duration || at); };
          pendingSeek = seek;
          audio.addEventListener('loadedmetadata', seek, { once: true });
        }
      } else {
        audio.removeAttribute('src');
        audio.load();
      }
      changed();
    },
    async play() {
      if (!ready()) return false;
      if (audio.ended) audio.currentTime = 0;
      try { await audio.play(); return true; } catch { failed = !audio.paused; changed(); return false; }
    },
    pause() { audio.pause(); },
    restart() { if (!ready()) return; audio.currentTime = 0; void this.play(); },
    seek(to) { if (ready()) { audio.currentTime = Math.max(0, Math.min(to, state().duration || to)); changed(); } },
    state,
    onChange(listener) { listeners.push(listener); },
  };
}

/** Gives a video its captions from cues, without loading a captions file. Returns the track to show or hide. */
function addVideoCaptions(video: HTMLVideoElement, cues: readonly Cue[], showing: boolean): TextTrack | null {
  if (typeof VTTCue !== 'function' || !video.addTextTrack) return null;
  const track = video.addTextTrack('captions', WORDS.captions, 'en');
  for (const cue of cues) track.addCue(new VTTCue(cue.start, cue.end, cue.text));
  track.mode = showing ? 'showing' : 'hidden';
  return track;
}
