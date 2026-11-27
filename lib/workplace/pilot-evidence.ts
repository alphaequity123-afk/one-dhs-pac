import { pilotBody } from "./pilot-content";
import pilot from './practice-pilot.json';
import type { ResourceRow } from '../kb/resources';

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export function pilotResource(slug: string): ResourceRow | undefined {
  const index = pilot.pilots.findIndex(item => `workplace-explore-${item.id}` === slug);
  if (index < 0) return;
  const item = pilot.pilots[index];
  const body = pilotBody(item);
  return { id: `00000000-d5d2-4000-8000-${String(index + 1).padStart(12, '0')}`, slug,
    kind: 'reflection', title: item.title, summary: item.purpose, body,
    collection_id: null, collection_title: 'One DSD Workplace', parent_id: null, parent_slug: null, parent_title: null,
    tier: null, outcome_area_id: null, outcome_title: null, audience: ['all-staff'],
    source_url: null, source_name: 'One DSD original program reflection', status: 'published',
    updated_at: new Date('2026-11-26T12:00:00Z'), legacy_id: null,
    legacy_href: `/one-dsd/workplace/explore#${item.id}`, origin_unit: 'dsd' };
}

/** Named tool requests share the page's approved content; unrelated questions keep normal retrieval. */
export function pilotEvidence(question: string) {
  const text = normalize(question);
  return pilot.pilots.flatMap((item, index) => {
    if (!text.includes(normalize(item.title))) return [];
    const resource = pilotResource(`workplace-explore-${item.id}`)!;
    return [{ passageId: -(5201 + index), resourceId: resource.id, slug: resource.slug, title: resource.title,
      kind: resource.kind, tier: null, collection: 'One DSD Workplace', parentTitle: null, sourceUrl: null,
      heading: `Original program reflection · ${item.topic_ids.join(', ')}`, content: resource.body,
      score: 1, keywordRank: 1, semanticRank: null }];
  });
}
