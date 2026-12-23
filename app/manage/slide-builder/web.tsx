"use client";

/**
 * The slide builder's screens on the website. Each of the three pages here reads its course on the server and hands
 * it to one of these, which gives the screen the website's host (lib/slides/web-host.ts): the addresses under
 * /manage/slide-builder, and the site's own router for moving between the pages.
 *
 * The screens themselves (components/slide-builder/) know nothing of the website, so they also run in a plain page
 * and in the desktop application.
 */
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CourseList } from "@/components/slide-builder/course-list";
import { SlideEditor } from "@/components/slide-builder/editor";
import { SlidePreview } from "@/components/slide-builder/preview";
import type { ListedCourse } from "@/lib/slides/host";
import { webHost, type WebHost } from "@/lib/slides/web-host";

/** The website's host, made once for the page. It moves between pages with the router the page has now. */
function useWebHost(uploads = false): WebHost {
  const router = useRouter();
  const now = useRef(router);
  now.current = router;
  const [host] = useState(() => webHost({ push: address => now.current.push(address), uploads }));
  return host;
}

export function WebCourseList({ courses, deleted }: { courses: ListedCourse[]; deleted: ListedCourse[] }) {
  const host = useWebHost();
  const [initial] = useState({ courses, deleted });
  return <CourseList host={host} initial={initial} />;
}

/** The editor, opened on the course file and the revision the page's server read. */
export function WebSlideEditor({ courseId, file, revision, uploads, start }: { courseId: string; file: string; revision: number; uploads: boolean; start?: string }) {
  const host = useWebHost(uploads);
  const [store] = useState(() => host.opened(courseId, file, revision));
  return <SlideEditor host={host} store={store} start={start} />;
}

export function WebSlidePreview({ course, start }: { course: { id: string; title: string; slides: { id: string; title: string }[] }; start: string }) {
  const host = useWebHost();
  return <SlidePreview host={host} course={course} start={start} />;
}
