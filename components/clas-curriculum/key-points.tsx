import type { ChapterKeyPoints } from "@/lib/clas-curriculum/curriculum";
import type { Chapter } from "@/lib/clas-curriculum/vtt";

/** Key points per video chapter, in chapter order, as a panel of its own (h2, then h3 per chapter). */
export function KeyPointsPanel({ keyPoints, chapters, title = "Key points from this lesson" }: { keyPoints: ChapterKeyPoints[]; chapters: Chapter[]; title?: string }) {
  if (!keyPoints.length) return null;
  const ordered = [
    ...chapters.map(chapter => keyPoints.find(item => item.chapter === chapter.title)).filter((item): item is ChapterKeyPoints => Boolean(item)),
    ...keyPoints.filter(item => !chapters.some(chapter => chapter.title === item.chapter)),
  ];
  return <div className="clas-keypoints" aria-labelledby="key-points" role="region">
    <h2 id="key-points">{title}</h2>
    {ordered.map(item => <div key={item.chapter}><h3>{item.chapter}</h3><ul>{item.points.map(point => <li key={point}>{point}</li>)}</ul></div>)}
  </div>;
}
