import chapters from "@/data/one-dhs-workflows-chapters.json";
import transcript from "@/data/one-dhs-workflows-transcript.json";

/**
 * The complete tutorial, written out. The narrated video with standing guides was taken out (owner, 2026-12-23); its
 * teaching points, words and practice prompts are here unchanged. `appName` is the application's short name.
 */
export function FullTutorial({ appName = "One DHS" }: { appName?: string }) {
  const file = `/guide-videos/${appName === "One DSD" ? "one-dsd" : "one-dhs"}-workflows`;
  return <article id="complete-orientation" style={{ marginBlock: "2.5rem", scrollMarginTop: "1rem" }}>
    <h3>Using {appName} in your work: three guided scenarios</h3>
    <p>Follow a supervisor, an analyst, and a public-service employee through three fictional work situations. Each includes short steps, a chance to practice and feedback to compare with your response.</p>
    <h4>After this tutorial, you can:</h4>
    <ul className="plain-list"><li>Frame a focused work question in Ask.</li><li>Review the answer, sources and important limits.</li><li>Find a relevant job family, pathway and guided practice.</li><li>Refine working notes and check the next step before applying it.</li></ul>
    {chapters.map((chapter, chapterIndex) => <details key={chapter.title} className="tutorial-transcript">
      <summary><h4 id={`tutorial-written-${chapterIndex}`}>{chapter.title}</h4></summary>
      {transcript.filter(scene => scene.chapter === chapter.title).map(scene => <section key={scene.title}>
        {/* Accessibility (WCAG 2.4.6): every chapter uses the same step names, so the chapter is named for
            screen readers. Nothing visible changes. */}
        <h5>{scene.title}<span className="sr-only">{`: ${chapter.title}`}</span></h5>
        <ul>{scene.bullets.map(point => <li key={point}>{point}</li>)}</ul>
        <p>{scene.narration.replaceAll("One DHS", appName)}</p>
        {scene.practice_seconds ? <p><strong>Time to reflect.</strong> Take as much time as you need, then continue.</p> : null}
      </section>)}
    </details>)}
    <p><a href={`${file}.txt`} download>Download the complete tutorial (plain text)</a></p>
  </article>;
}
