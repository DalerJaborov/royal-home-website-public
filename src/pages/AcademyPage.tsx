import { useEffect } from 'react';
import { PlayCircle, BookOpen } from 'lucide-react';
import { ACADEMY_COPY, ACADEMY_CRM_URL, ACADEMY_HOME_URL, ACADEMY_PATHS, type AcademyLocale } from '@contracts/academy-page';
import { useLocale } from '@/hooks/useLocale';
import NotFound from './NotFound';

/**
 * Страница-визитка Академии. Её ссылку присылают в Telegram-группы: карточку с картинкой
 * собирает сервер (api/lib/academy-head.ts), здесь только сам экран. Шапку и подвал сайта не показываем:
 * у страницы одна цель — открыть Академию. Главный элемент main уже есть в App.tsx, поэтому здесь div.
 * Английской версии нет: сервер отвечает 404, и экран показывает ту же страницу «не найдено».
 */
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#2f66ff]';

export default function AcademyPage() {
  const { locale: current } = useLocale();
  const locale: AcademyLocale = current === 'tg' ? 'tg' : 'ru';
  const copy = ACADEMY_COPY[locale];
  useEffect(() => {
    if (current === 'en') return;
    document.title = copy.title;
    document.documentElement.lang = locale;
  }, [copy.title, locale, current]);
  if (current === 'en') return <NotFound />;
  const other: AcademyLocale = locale === 'ru' ? 'tg' : 'ru';
  return (
    <div className="academy-page min-h-screen bg-white text-gray-900 flex flex-col">
      <div className="mx-auto w-full max-w-3xl px-5 pt-6 flex items-center justify-between">
        <a href={locale === 'tg' ? '/tg' : '/'} className={`rounded text-sm font-bold tracking-wide text-gray-600 hover:text-gray-900 ${FOCUS}`}>ROYAL HOME</a>
        <a href={ACADEMY_PATHS[other]} hrefLang={other} lang={other === 'tg' ? 'tg' : 'ru'}
          className={`rounded text-sm font-semibold text-[#2f66ff] hover:underline underline-offset-4 ${FOCUS}`}>
          {other === 'tg' ? 'Тоҷикӣ' : 'Русский'}
        </a>
      </div>
      <div className="flex-1 mx-auto w-full max-w-3xl px-5 py-10 sm:py-16 grid items-center">
        <div>
          <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#2f66ff] text-white" aria-hidden>
            <PlayCircle className="h-9 w-9" strokeWidth={1.75} />
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold leading-[1.05] tracking-tight">{copy.heading}</h1>
          <p className="mt-5 max-w-xl text-lg sm:text-xl leading-relaxed text-gray-600">{copy.lead}</p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <a href={ACADEMY_HOME_URL} target="_blank" rel="noopener noreferrer"
              className={`inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#2f66ff] px-8 text-lg font-bold text-white shadow-[0_8px_24px_rgba(47,102,255,0.3)] transition hover:bg-[#2457e6] ${FOCUS}`}>
              <PlayCircle className="h-5 w-5" aria-hidden /> {copy.openLabel}
            </a>
            <a href={ACADEMY_CRM_URL} target="_blank" rel="noopener noreferrer"
              className={`inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#2f66ff]/25 bg-white px-8 text-lg font-bold text-[#2f66ff] transition hover:bg-[#2f66ff]/5 ${FOCUS}`}>
              <BookOpen className="h-5 w-5" aria-hidden /> {copy.crmLabel}
            </a>
          </div>
          <p className="mt-4 text-sm text-gray-500">{copy.note}</p>
          <p className="mt-2 max-w-xl text-sm text-gray-500">{copy.invite}</p>
        </div>
      </div>
    </div>
  );
}
