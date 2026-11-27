import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ configured: vi.fn(() => true), query: vi.fn<(parts: TemplateStringsArray, ...values: unknown[]) => Promise<Array<{ slug: string; title: string; legacy_href: string | null }>>>() }));
vi.mock('server-only', () => ({}));
vi.mock('../lib/db', () => ({ databaseConfigured: mocks.configured, sql: () => mocks.query }));
import { communityContextLinks, publishedCalendarCommunities } from '../lib/calendar-communities';

const hmong = { slug: 'community-hmong', title: 'Hmong Minnesotans', legacy_href: '/minnesota-communities/hmong' };
beforeEach(() => { mocks.configured.mockReturnValue(true); mocks.query.mockReset(); });

describe('calendar community context', () => {
  it('uses known source associations, exact reading identity and an existing community filter route', () => {
    const links = communityContextLinks(['hmong', 'hmong', '../unknown', 'somali'], [hmong]);
    expect(links).toEqual([{ id: 'hmong', title: 'Hmong Minnesotans', href: '/r/community-hmong', calendarHref: '/minnesota-communities/calendar?community=hmong' }]);
    expect(communityContextLinks(['hmong'], [{ ...hmong, legacy_href: '/community-outreach/other' }])).toEqual([]);
  });

  it('only requests published top-level briefs, and does not link absent records', async () => {
    mocks.query.mockResolvedValue([hmong]);
    const links = await publishedCalendarCommunities(['hmong', 'somali', 'unknown']);
    expect(links.map(link => link.id)).toEqual(['hmong']);
    const [parts, slugs] = mocks.query.mock.calls[0];
    expect(parts.join('?')).toContain("status = 'published'");
    expect(parts.join('?')).toContain('parent_id is null');
    expect(slugs).toEqual(['community-hmong', 'community-somali']);
  });

  it('leaves the observance page usable when the resource store is unavailable', async () => {
    mocks.configured.mockReturnValue(false);
    expect(await publishedCalendarCommunities(['hmong'])).toEqual([]);
    expect(mocks.query).not.toHaveBeenCalled();
    mocks.configured.mockReturnValue(true);
    mocks.query.mockRejectedValue(new Error('Resource store unavailable'));
    expect(await publishedCalendarCommunities(['hmong'])).toEqual([]);
  });
});
