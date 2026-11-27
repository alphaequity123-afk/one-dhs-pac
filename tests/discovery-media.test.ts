import { expect, it, vi } from 'vitest';
const { db } = vi.hoisted(() => ({ db: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../lib/db', () => ({ sql: () => db }));
import { topicResources } from '../lib/discovery/resources';

it('opens a role-specific recording at the real training player rather than a manifest ID', async () => {
  db.mockReturnValueOnce('predicate').mockResolvedValueOnce([{ n: 1 }]).mockResolvedValueOnce([{
    slug: 'training-cultural-humility-policy-program', title: 'Cultural Humility', summary: 'Practice', kind: 'course', source_url: null,
    legacy_id: 'training:cultural-humility:policy-program', legacy_href: '/trainings/cultural-humility?version=policy-program',
  }]);
  const result = await topicResources('cultural-humility-and-curiosity', 'media', 1);
  expect(result.resources[0].media_available).toBe(true);
  expect(result.resources[0].href).toBe('/trainings/cultural-humility?version=policy-program');
});
