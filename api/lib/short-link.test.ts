import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { safeShortLinkTarget, resetShortLinkCache, shortLinkApp } from './short-link';

const upstream = vi.fn();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  resetShortLinkCache();
  vi.stubGlobal('fetch', upstream);
  upstream.mockReset().mockResolvedValue(json({ url: 'https://royalhome.tj/listing/120' }));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('short link target allowlist', () => {
  it('accepts only https URLs on the exact allowed hosts', () => {
    expect(safeShortLinkTarget('https://royalhome.tj/x?a=1')).toBe('https://royalhome.tj/x?a=1');
    expect(safeShortLinkTarget('https://crm.royalhome.tj/p/1')).toBeTruthy();
    expect(safeShortLinkTarget('https://t.me/royalhome_bot')).toBeTruthy();
    for (const bad of ['http://royalhome.tj/', 'https://evil.com/', 'https://royalhome.tj.evil.com/',
      'https://evilroyalhome.tj/', 'https://royalhome.tj@evil.com/', 'https://user:pw@royalhome.tj/',
      'https://royalhome.tj:8443/', 'javascript:alert(1)', '//evil.com', '/relative', 'https://royalhome.tj/a b',
      'https://royalhome.tj/\n', '', null, 42, undefined, 'https://royalhome.tj/' + 'a'.repeat(2100)]) {
      expect(safeShortLinkTarget(bad), String(bad)).toBeNull();
    }
  });
});

describe('GET /s/:code', () => {
  it('redirects with 302 to the CRM target, short-lived cache, noindex, fixed upstream path', async () => {
    const res = await shortLinkApp.request('/s/Ab3_-xyz', { headers: { cookie: 'private=1', authorization: 'Bearer x' } });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://royalhome.tj/listing/120');
    expect(res.headers.get('cache-control')).toBe('private, max-age=60');
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
    expect(upstream.mock.calls[0][0]).toBe('https://crm.royalhome.tj/api/v1/public/s/Ab3_-xyz');
    expect(upstream.mock.calls[0][1].redirect).toBe('manual');
    expect(Object.keys(upstream.mock.calls[0][1].headers)).toEqual(['accept']);
  });
  it('uses the internal CRM route when enabled and forwards only a validated client IP when asked', async () => {
    vi.stubEnv('SHORT_LINK_LOCAL_SOURCE', '1');
    vi.stubEnv('SHORT_LINK_FORWARD_CLIENT_IP', '1');
    await shortLinkApp.request('/s/abcd1234', { headers: { 'cf-connecting-ip': '203.0.113.7' } });
    expect(upstream.mock.calls[0][0]).toBe('http://royalhome-crm-api-1:4000/api/v1/public/s/abcd1234');
    expect(upstream.mock.calls[0][1].headers['x-forwarded-for']).toBe('203.0.113.7');
    resetShortLinkCache();
    await shortLinkApp.request('/s/abcd1235', { headers: { 'cf-connecting-ip': '1.2.3.4, <script>' } });
    expect(upstream.mock.calls[1][1].headers['x-forwarded-for']).toBeUndefined();
  });
  it('rejects malformed codes without calling CRM', async () => {
    for (const code of ['abc', 'a'.repeat(33), 'ab%20cd12', 'ab.cd12', 'ab$cd12', '..%2Fapi']) {
      const res = await shortLinkApp.request('/s/' + code);
      expect(res.status, code).toBe(404);
    }
    expect(upstream).not.toHaveBeenCalled();
  });
  it('shows the invalid-link page (ru + tj, noindex, no-store, no CRM host) for not found / failures / foreign targets', async () => {
    const cases: Array<() => Promise<Response>> = [
      async () => json({ error: 'nf' }, 404), async () => json({}, 410), async () => json({ url: 'https://evil.com/' }),
      async () => json({ url: 'javascript:alert(1)' }), async () => new Response('not json', { status: 200 }),
      async () => json({}, 429), async () => json({}, 500), async () => new Response(null, { status: 302, headers: { location: 'https://evil.com' } }),
      async () => { throw new DOMException('timeout', 'TimeoutError'); },
    ];
    for (const [i, make] of cases.entries()) {
      resetShortLinkCache();
      upstream.mockImplementationOnce(make);
      const res = await shortLinkApp.request('/s/code' + i + 'xx');
      const html = await res.text();
      expect(res.status, String(i)).toBe(404);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('x-robots-tag')).toContain('noindex');
      expect(res.headers.get('location')).toBeNull();
      expect(html).toContain('Ссылка недействительна');
      expect(html).toContain('Истинод эътибор надорад');
      expect(html).toContain('noindex');
      expect(html).not.toContain('royalhome.tj/api');
      expect(html).not.toContain('crm.royalhome.tj');
    }
  });
  it('puts Tajik first for Tajik browsers and supports HEAD', async () => {
    upstream.mockResolvedValueOnce(json({}, 404));
    const tg = await shortLinkApp.request('/s/zzzz1111', { headers: { 'accept-language': 'tg-TJ,tg;q=0.9' } });
    expect(tg.status).toBe(404);
    expect(await tg.text()).toMatch(/<html lang="tg">[\s\S]*<h1>Истинод эътибор надорад<\/h1>/);
    resetShortLinkCache();
    upstream.mockResolvedValueOnce(json({}, 404));
    const head = await shortLinkApp.request('/s/zzzz1112', { method: 'HEAD' });
    expect(head.status).toBe(404);
    expect(await head.text()).toBe('');
  });
  it('caches successful lookups briefly and coalesces concurrent requests; failures are not cached', async () => {
    await Promise.all([shortLinkApp.request('/s/same1234'), shortLinkApp.request('/s/same1234')]);
    await shortLinkApp.request('/s/same1234');
    expect(upstream).toHaveBeenCalledTimes(1);
    upstream.mockResolvedValueOnce(json({}, 500)).mockResolvedValueOnce(json({ url: 'https://t.me/royal' }));
    expect((await shortLinkApp.request('/s/flaky123')).status).toBe(404);
    expect((await shortLinkApp.request('/s/flaky123')).status).toBe(302);
  });
  it('does not answer other methods', async () => {
    expect((await shortLinkApp.request('/s/abcd1234', { method: 'POST' })).status).toBe(404);
  });
});
