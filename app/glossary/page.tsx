import {discoverySources} from '@/lib/discovery/sources';
import {glossary} from '@/lib/discovery/catalog';
export const dynamic='force-dynamic';
import Link from 'next/link';
import {DiscoveryDirectory} from '@/components/discovery-directory';
import '../topics/discovery.css';
export const metadata={title:'Glossary',description:'Plain-language learning definitions, examples, sources and connected topics.'};
export default async function GlossaryPage(){const sources=await discoverySources(glossary.map(term=>term.source));return <div className="shell discovery-page"><header className="discovery-hero"><p className="meta">Shared words, clearer understanding</p><h1>Glossary</h1><p>Explore a word, see an everyday example and follow it into the resources. These are program learning definitions. Where a term has a legal, clinical or policy meaning, use the applicable original guidance for that decision.</p><nav className="discovery-switch" aria-label="Ways to explore"><Link href="/topics">Explore Topics A–Z</Link><Link href="/ask">Talk through a question with Ask</Link></nav></header><DiscoveryDirectory mode="glossary" sources={sources}/></div>}
