"use client";

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useFlowStep } from "@/components/use-flow-step";
import { formatTime } from "@/lib/media/player";

type Place = { position: number[]; detail: string };
type Course = { resume: number[] | null; save: (place: Place) => void };
const CourseContext = createContext<Course | null>(null);

/** One place per course, even when the lesson, recording and practice share a page. */
export function CourseFlow({ title, children }: { title: string; children: ReactNode }) {
  const [place, save] = useState<Place | null>(null);
  const [resume, restore] = useState<number[] | null>(null);
  useFlowStep({
    kind: "course",
    position: place?.position ?? [0],
    detail: (place ? `${place.detail} · ${title}` : title).slice(0, 114),
    restore: pos => {
      if (pos.length === 1 && pos[0] === 0) {
        save(null);
        const heading = document.querySelector<HTMLElement>("main h1");
        if (heading) {
          heading.tabIndex = -1;
          focusCourseItem(heading, "start");
        }
      } else restore(pos);
    },
  });
  const value = useMemo(() => ({ resume, save }), [resume]);
  return <CourseContext.Provider value={value}>{children}</CourseContext.Provider>;
}

/** Section numbers are local to a page. Only authored labels and positions leave a player. */
export function useCourseSection(section: number, restore: (position: number[]) => void) {
  const course = useContext(CourseContext);
  const resume = course?.resume;
  const save = course?.save;
  const apply = useEffectEvent(restore);
  useEffect(() => {
    if (resume?.[0] === section) apply(resume.slice(1));
  }, [resume, section]);
  return useCallback((position: number[], detail: string) => {
    save?.({ position: [section, ...position], detail: detail.slice(0, 114) });
  }, [save, section]);
}

export function focusCourseItem(item: HTMLElement | null, block: ScrollLogicalPosition = "center") {
  if (!item?.isConnected) return;
  for (let parent = item.parentElement; parent; parent = parent.parentElement) {
    if (parent instanceof HTMLDetailsElement) parent.open = true;
  }
  item.focus({ preventScroll: true });
  item.scrollIntoView({ block, behavior: "instant" });
}

/** Seek only after metadata is available. Loading a saved place never starts playback. */
export function resumeRecording(media: HTMLMediaElement, second: number) {
  if (!Number.isSafeInteger(second) || second < 0 || second > 86400) return;
  function seek() {
    if (Number.isFinite(media.duration) && second < media.duration) media.currentTime = second;
  }
  media.pause();
  focusCourseItem(media);
  if (media.readyState >= 1) seek();
  else if (second > 0) {
    media.addEventListener("loadedmetadata", seek, { once: true });
    media.preload = "metadata";
    media.load();
  }
}

/** Checkpoint while playing, and keep the exact second when paused or moved. */
export function useRecordingPosition(section: number, ref: RefObject<HTMLMediaElement | null>, title: string) {
  const save = useCourseSection(section, pos => {
    if (ref.current && pos.length === 1 && Number.isSafeInteger(pos[0]) && pos[0] >= 0 && pos[0] <= 86400) {
      resumeRecording(ref.current, pos[0]);
      save(pos, `${formatTime(pos[0])} · ${title}`);
    }
  });
  const previous = useRef(-1);
  function remember(exact: boolean) {
    const media = ref.current;
    if (!media || media.readyState < 1 || !media.isConnected) return;
    const second = Math.floor(media.currentTime);
    if (!Number.isSafeInteger(second) || second < 0 || (!exact && (second === 0 || Math.abs(second - previous.current) < 5))) return;
    previous.current = second;
    save([second], `${formatTime(second)} · ${title}`);
  }
  return {
    onTimeUpdate: () => remember(false),
    onPause: () => remember(true),
    onSeeked: () => remember(true),
  };
}

/** A return to a practice section deliberately excludes choices, branches and notes. */
export function useCourseHeading(section: number, id: string, detail: string) {
  const save = useCourseSection(section, pos => {
    if (pos.length !== 0) return;
    const heading = document.getElementById(id);
    if (!heading) return;
    heading.tabIndex = -1;
    focusCourseItem(heading, "start");
  });
  return () => save([], detail);
}
