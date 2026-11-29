import {
  ACADEMY_COPY, ACADEMY_CRM_URL, ACADEMY_HOME_URL, ACADEMY_IMAGE_HEIGHT, ACADEMY_IMAGE_PATH, ACADEMY_IMAGE_WIDTH,
  ACADEMY_PATHS, type AcademyLocale,
} from '@contracts/academy-page';
import type { LocaleAlternate, PublicLocale } from '@contracts/public-i18n';
import type { Head } from './prerenderSeo';

/**
 * Серверная голова страницы /academy (русская и таджикская версии).
 * Она не зависит от словарей переводов в базе: тексты лежат в contracts/academy-page.ts,
 * поэтому ссылка в Telegram получает карточку с картинкой сразу, без отдельной публикации перевода.
 */
const ORIGIN = 'https://royalhome.tj';
const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const ACADEMY_ALTERNATES: LocaleAlternate[] = [
  { language: 'ru', path: ACADEMY_PATHS.ru },
  { language: 'tg', path: ACADEMY_PATHS.tg },
];

export function isAcademyLocale(locale: PublicLocale): locale is AcademyLocale { return locale === 'ru' || locale === 'tg'; }

/** null — для языка без страницы (английский): вызывающий отдаёт обычный 404. */
export function academyHead(locale: PublicLocale): Head | null {
  if (!isAcademyLocale(locale)) return null;
  const copy = ACADEMY_COPY[locale];
  const path = ACADEMY_PATHS[locale];
  const url = `${ORIGIN}${path}`;
  return {
    title: copy.title,
    description: copy.description,
    image: `${ORIGIN}${ACADEMY_IMAGE_PATH}`,
    url,
    type: 'website',
    language: locale,
    alternates: ACADEMY_ALTERNATES,
    noindex: false,
    status: 200,
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: copy.heading, description: copy.description,
      url, inLanguage: locale, publisher: { '@type': 'Organization', name: 'ROYAL HOME', '@id': `${ORIGIN}/#organization` } },
    body: `<main><h1>${esc(copy.heading)}</h1><p>${esc(copy.lead)}</p>` +
      `<p><a href="${esc(ACADEMY_HOME_URL)}">${esc(copy.openLabel)}</a> · <a href="${esc(ACADEMY_CRM_URL)}">${esc(copy.crmLabel)}</a></p>` +
      `<p>${esc(copy.invite)}</p><p><a href="${locale === 'tg' ? '/tg' : '/'}">${esc(copy.homeLabel)}</a></p></main>`,
  };
}

function setMeta(html: string, key: string, value: string): string {
  const re = new RegExp(`(<meta property="${key}" content=")[^"]*(")`, 'i');
  if (re.test(html)) return html.replace(re, (_m, a: string, b: string) => `${a}${value}${b}`);
  return html.replace('</head>', () => `    <meta property="${key}" content="${value}" />\n  </head>`);
}

/** Размер картинки-превью; идемпотентно, не зависит от общей инъекции SEO. */
export function withAcademyImageSize(html: string, head: Head): string {
  if (head.image !== `${ORIGIN}${ACADEMY_IMAGE_PATH}` || (head.status ?? 200) !== 200) return html;
  let out = setMeta(html, 'og:image:width', String(ACADEMY_IMAGE_WIDTH));
  out = setMeta(out, 'og:image:height', String(ACADEMY_IMAGE_HEIGHT));
  out = setMeta(out, 'og:image:type', 'image/jpeg');
  return out;
}
