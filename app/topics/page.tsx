import Link from 'next/link';
import {DiscoveryDirectory} from '@/components/discovery-directory';
import './discovery.css';
export const metadata={title:'Topics A–Z',description:'Find a topic, understand the idea and choose a useful way to explore it.'};
export default function TopicsPage(){return <div className="shell discovery-page"><header className="discovery-hero"><p className="meta">Explore the work from a word or an idea</p><h1>Topics A–Z</h1><p>You do not need the exact title of a course. Start with a topic that matters to your work, then choose a reading, practice tool, course or available recording.</p><nav className="discovery-switch" aria-label="Ways to explore"><Link href="/glossary">Understand a term in the glossary</Link><Link href="/library">Browse the Library</Link><Link href="/ask">Ask in your own words</Link></nav></header><DiscoveryDirectory mode="topics"/></div>}
