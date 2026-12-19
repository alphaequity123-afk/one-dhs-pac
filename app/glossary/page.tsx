import {discoverySources} from '@/lib/discovery/sources';
import {glossary} from '@/lib/discovery/catalog';
export const dynamic='force-dynamic';
import Link from 'next/link';
import {DiscoveryDirectory} from '@/components/discovery-directory';
import '../topics/discovery.css';
export const metadata={title:'Glossary',description:'Plain-language learning definitions, examples, sources and connected topics.'};
export default async function GlossaryPage(){const sources=await discoverySources(glossary.map(term=>term.source));return <div className="shell discovery-page"><header className="discovery-hero"><h1>Glossary</h1><p>Look up a term and see how someone might use it at work. If a legal, clinical or policy definition affects your decision, check the original guidance.</p><nav className="discovery-switch" aria-label="Ways to explore"><Link href="/topics">Explore Topics A–Z</Link><Link href="/ask">Talk through a question with Ask</Link></nav></header><DiscoveryDirectory mode="glossary" sources={sources}/></div>}
