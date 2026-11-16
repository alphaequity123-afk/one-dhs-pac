import Link from "next/link";

export const metadata = { title: "How to use One DHS" };

export default function UserGuide() {
  return <div className="shell reading">
    <p className="crumbs"><Link href="/">One DHS</Link></p>
    <h1>How to use One DHS</h1>
    <p>You don’t need to know the name of a course or tool to begin. Bring a question, a responsibility or something you’d like to understand better. One DHS People, Access and Culture offers several ways to find support for your work.</p>
    <h2>Find a useful starting point</h2>
    <p>If you need something for a task today, choose a task on the home page or search the <Link href="/library">Library</Link>. If you’re working through a question, try <Link href="/ask">Ask</Link>. Its answers link to resources you can read for context, evidence and applicable requirements.</p>
    <h2>Explore through your work</h2>
    <p>In <Link href="/work">Your work</Link>, choose the group closest to your responsibilities to find relevant learning and tools. You can explore other roles whenever they’re useful. Visit <Link href="/areas">Across DHS</Link> to see resources connected to different administrations and divisions.</p>
    <h2>Learn and practice</h2>
    <p>Visit <Link href="/learn">Learn</Link> when you want to build your understanding or practice a skill. Start with your role, a work task or a topic that interests you. Suggested paths connect a few courses with a practical way to try the ideas. You can begin at any step and learn at your own pace.</p>
    <p>Cultural Humility and Psychological Safety also offer situations for different job families. Choose the version closest to your work, or explore another perspective.</p>
    <h2>Explore the DSD example</h2>
    <p>The <Link href="/areas/dsd">Disability Services Division</Link> sits within Aging and Disability Services. Its program provides a developed example that leaders in other areas can examine and adapt to their own responsibilities.</p>
  </div>;
}
