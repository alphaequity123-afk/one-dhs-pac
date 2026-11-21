import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
vi.mock('server-only', () => ({}));
const fixture = vi.hoisted(() => ({ cookie: '' }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: fixture.cookie }) }) }));
import { currentOwner, passwordMatches } from '../lib/auth';
import { familyFromCookieHeader } from '../lib/workforce/family';
import { areaFromCookieHeader } from '../lib/workforce/areas';
afterEach(() => { vi.unstubAllEnvs(); fixture.cookie = ''; });
describe('malformed and unavailable session state', () => {
  it('ignores malformed preference cookies', () => {
    expect(familyFromCookieHeader('job-family=%E0%A4%A')).toBeNull();
    expect(areaFromCookieHeader('work-area=%E0%A4%A')).toBeNull();
  });
  it('declines login when owner controls are not configured', () => {
    vi.stubEnv('SESSION_SECRET', '');
    expect(passwordMatches('anything')).toBe(false);
  });
  it('rejects a unicode signature without throwing', async () => {
    vi.stubEnv('OWNER_PASSWORD', 'test'); vi.stubEnv('SESSION_SECRET', 'isolated-test-secret');
    fixture.cookie = `owner.9999999999999.${'é'.repeat(64)}`;
    expect(await currentOwner()).toBeUndefined();
  });
  it('rejects invalid expiry even when the signature is valid', async () => {
    vi.stubEnv('OWNER_PASSWORD', 'test'); vi.stubEnv('SESSION_SECRET', 'isolated-test-secret');
    const value = 'b3duZXI.NaN';
    fixture.cookie = `${value}.${createHmac('sha256', 'isolated-test-secret').update(value).digest('hex')}`;
    expect(await currentOwner()).toBeUndefined();
  });
});
