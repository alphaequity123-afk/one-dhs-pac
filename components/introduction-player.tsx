"use client";
import { useRef } from "react";
import { CaptionsBelow } from "@/components/captions-below";
import { MediaFailure } from "@/components/media-failure";

/** The introduction video with its captions in a panel under the picture, never over the people (owner, 2026-11-29). */
export function IntroductionPlayer({ media }: { media: string }) {
  const video = useRef<HTMLVideoElement>(null);
  return <>
    <MediaFailure transcript={`${media}/transcript.txt`}><video ref={video} controls playsInline preload="none" poster={`${media}/poster.jpg`} aria-label="Introduction to People, Access and Culture">
      <source src={`${media}/lesson.mp4`} type="video/mp4" />
      <track kind="captions" src={`${media}/captions.vtt`} srcLang="en" label="English" default />
      Your browser cannot play this video. The transcript has every word.
    </video></MediaFailure>
    <CaptionsBelow media={video} label="Introduction" />
  </>;
}
