import { Hono } from 'hono';

/**
 * Короткие ссылки из СМС: `royalhome.tj/s/<код>` → адрес, который знает CRM.
 *
 * CRM отдаёт `{url}` на публичном `GET /api/v1/public/s/:code` (только свои адреса,
 * лимит 60/мин с IP). Здесь мы:
 *  - принимаем только код вида [A-Za-z0-9_-]{4,32};
 *  - ходим в CRM с таймаутом 3 с, без редиректов и без чужих заголовков;
 *  - редиректим (302) ТОЛЬКО на https-адреса из allowlist (защита от open redirect,
 *    даже если ответ CRM когда-нибудь будет подменён);
 *  - на любой сбой показываем страницу «Ссылка недействительна» (404), не раскрывая
 *    адрес CRM, и не даём её индексировать.
 */
export const shortLinkApp = new Hono();

export const SHORT_CODE_RE = /^[A-Za-z0-9_-]{4,32}$/;
/** Строгий allowlist: точное совпадение хоста, без портов и логина/пароля. */
export const SHORT_LINK_ALLOWED_HOSTS = new Set(['royalhome.tj', 'crm.royalhome.tj', 't.me']);

const PUBLIC_CRM_BASE = 'https://crm.royalhome.tj';
const LOCAL_CRM_BASE = 'http://royalhome-crm-api-1:4000';
const UPSTREAM_TIMEOUT_MS = 3000;
const MAX_UPSTREAM_BYTES = 8 * 1024;
const MAX_TARGET_LENGTH = 2000;
const HIT_TTL_MS = 60_000;
const HIT_CACHE_LIMIT = 512;

/** Возвращает нормализованный адрес, только если он https и с разрешённого хоста. */
export function safeShortLinkTarget(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_TARGET_LENGTH || /[\s\p{Cc}]/u.test(value)) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  if (!SHORT_LINK_ALLOWED_HOSTS.has(url.hostname.toLowerCase())) return null;
  return url.toString();
}

type Resolution = { kind: 'ok'; url: string } | { kind: 'missing' } | { kind: 'error' };
type Source = { base: string; clientIp?: string };

async function readJsonLimited(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_UPSTREAM_BYTES) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function resolveUpstream(code: string, { base, clientIp }: Source): Promise<Resolution> {
  try {
    const headers: Record<string, string> = { accept: 'application/json' };
    if (clientIp) headers['x-forwarded-for'] = clientIp;
    const response = await fetch(`${base}/api/v1/public/s/${code}`, {
      method: 'GET', headers, redirect: 'manual', signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if ([400, 404, 410].includes(response.status)) { await response.body?.cancel(); return { kind: 'missing' }; }
    if (response.status !== 200) {
      await response.body?.cancel();
      console.warn(`[short-link] upstream status ${response.status}`);
      return { kind: 'error' };
    }
    const body = await readJsonLimited(response);
    const target = safeShortLinkTarget((body as { url?: unknown } | null)?.url);
    return target ? { kind: 'ok', url: target } : { kind: 'missing' };
  } catch (error) {
    console.warn('[short-link] upstream failed:', error instanceof Error ? error.name : 'error');
    return { kind: 'error' };
  }
}

/** Небольшой кэш удачных ответов + «один запрос на код»: лимит CRM — 60/мин с IP, а с
 * сайта в CRM ходит один адрес. Ошибки и «не найдено» не кэшируем — ссылка может
 * появиться/починиться, а отозванная живёт здесь не дольше минуты. */
const hits = new Map<string, { url: string; expires: number }>();
const pending = new Map<string, Promise<Resolution>>();

export async function resolveShortLink(code: string, source: Source, now = Date.now()): Promise<Resolution> {
  const hit = hits.get(code);
  if (hit && hit.expires > now) return { kind: 'ok', url: hit.url };
  hits.delete(code);
  const running = pending.get(code);
  if (running) return running;
  const work = resolveUpstream(code, source).then(result => {
    if (result.kind === 'ok') {
      hits.set(code, { url: result.url, expires: Date.now() + HIT_TTL_MS });
      while (hits.size > HIT_CACHE_LIMIT) hits.delete(hits.keys().next().value!);
    }
    return result;
  }).finally(() => pending.delete(code));
  pending.set(code, work);
  return work;
}

export function resetShortLinkCache() { hits.clear(); pending.clear(); }

/** Страница «Ссылка недействительна» — самодостаточный HTML (ru + tj), без обращения к CRM. */
function invalidPage(tajikFirst: boolean): string {
  const ru = { h: 'Ссылка недействительна', p: 'Ссылка неверна или срок её действия истёк. Откройте сайт или позвоните нам — поможем.', b: 'Перейти на сайт' };
  const tj = { h: 'Истинод эътибор надорад', p: 'Истинод нодуруст аст ё муҳлати он гузаштааст. Сайтро кушоед ё ба мо занг занед.', b: 'Ба сайт гузаштан' };
  const [first, second] = tajikFirst ? [tj, ru] : [ru, tj];
  const lang = tajikFirst ? 'tg' : 'ru';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<title>${first.h} | Royal Home</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f5f7f6;color:#111827;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px;box-sizing:border-box}
main{max-width:420px;text-align:center}
.code{font-size:72px;font-weight:900;line-height:1;background:linear-gradient(135deg,#1a4d3a,#6bbf9a);-webkit-background-clip:text;background-clip:text;color:transparent;margin-bottom:12px}
h1{font-size:24px;margin:0 0 8px}p{color:#6b7280;margin:0 0 20px;line-height:1.5}
.alt{margin-top:20px;padding-top:16px;border-top:1px solid #e5e7eb}.alt h2{font-size:16px;margin:0 0 4px}.alt p{font-size:14px;margin-bottom:0}
a.btn{display:inline-block;background:#1a4d3a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:16px;font-weight:600;font-size:14px}
</style></head><body><main>
<div class="code">404</div>
<h1>${first.h}</h1><p>${first.p}</p>
<a class="btn" href="/">${first.b}</a>
<div class="alt" lang="${tajikFirst ? 'ru' : 'tg'}"><h2>${second.h}</h2><p>${second.p}</p></div>
</main></body></html>`;
}

shortLinkApp.on(['GET', 'HEAD'], '/s/:code', async c => {
  c.header('X-Robots-Tag', 'noindex, nofollow');
  c.header('Referrer-Policy', 'no-referrer');
  const fail = () => {
    c.header('Cache-Control', 'no-store');
    c.header('Vary', 'Accept-Language');
    const tajikFirst = /^\s*(tg|tj)\b/i.test(c.req.header('accept-language') ?? '');
    return c.req.method === 'HEAD' ? c.body(null, 404) : c.html(invalidPage(tajikFirst), 404);
  };
  const code = c.req.param('code');
  if (!SHORT_CODE_RE.test(code)) return fail();
  const local = process.env.SHORT_LINK_LOCAL_SOURCE === '1';
  // Лимит CRM — по IP. Через внутреннюю сеть CRM видит один адрес на всех, поэтому
  // (по явному включению) передаём адрес посетителя от Cloudflare.
  const clientIp = process.env.SHORT_LINK_FORWARD_CLIENT_IP === '1' ? c.req.header('cf-connecting-ip')?.trim() : undefined;
  const result = await resolveShortLink(code, {
    base: local ? LOCAL_CRM_BASE : PUBLIC_CRM_BASE,
    clientIp: clientIp && /^[0-9a-fA-F:.]{3,45}$/.test(clientIp) ? clientIp : undefined,
  });
  if (result.kind !== 'ok') return fail();
  // 302, не 301: отозванную ссылку браузеры не должны помнить; кэш — не дольше минуты.
  c.header('Cache-Control', 'private, max-age=60');
  return c.redirect(result.url, 302);
});
