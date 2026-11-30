import { HubConsultativeStrip } from "@/components/hub-consultative-strip";
import { PageBand } from "@/components/page-band";
import Link from 'next/link';
import {DiscoveryDirectory} from '@/components/discovery-directory';
import './discovery.css';
export const metadata={title:'Topics A–Z',description:'Find a topic, understand the idea and choose a useful way to explore it.'};
export default function TopicsPage(){return <div className="shell discovery-page"><PageBand title={"Topics A–Z"} lead="Start with a topic, then choose how you want to explore it." image="/images/trainings/psychological-safety.png"><p>You do not need the exact title of a course. Start with a topic that matters to your work, then choose a reading, practice tool, course or available recording.</p></PageBand><header className="discovery-hero"><nav className="discovery-switch" aria-label="Ways to explore"><Link href="/glossary">Understand a term in the glossary</Link><Link href="/library">Browse the Library</Link><Link href="/ask">Ask in your own words</Link></nav></header><DiscoveryDirectory mode="topics"/>    <HubConsultativeStrip
      eyebrow="Put any topic to work"
      title="Move from exploring a topic to practicing it"
      guidance="After you look up a topic or term, test how it plays out in real Minnesota human services conversations or turn it into a working draft for your next meeting or review."
      actions={[
        { label: "12 Intercultural Practice Scenarios", href: "/practice-tracks#scenarios", note: "Explore person-centered planning, language access, supervision, and policy handoffs." },
        { label: "Work Packets & My Work Folio", href: "/work-packets", note: "Build and save voluntary drafts privately in your own browser." },
        { label: "Four-Level Practice Tracks", href: "/practice-tracks", note: "Choose the developmental level that fits your work today." },
      ]}
    />
</div>}
