import { useEffect } from 'react';
import { PlayCircle, BookOpen } from 'lucide-react';
import { ACADEMY_COPY, ACADEMY_CRM_URL, ACADEMY_HOME_URL, ACADEMY_PATHS, type AcademyLocale } from '@contracts/academy-page';
import { useLocale } from '@/hooks/useLocale';

/**
 * Страница-визитка Академии. Её ссылку присылают в Telegram-группы: карточку с картинкой
 * собирает сервер (api/lib/academy-head.ts), здесь только сам экран. Шапку и подвал сайта не показываем:
 * у страницы одна цель — открыть Академию.
 */
export default function AcademyPage() {
  const { locale: current } = useLocale();
  const locale: AcademyLocale = current === 'tg' ? 'tg' : 'ru';
  const copy = ACADEMY_COPY[locale];
  useEffect(() => { document.title = copy.title; document.documentElement.lang = locale; }, [copy.title, locale]);
  const other: AcademyLocale = locale === 'ru' ? 'tg' : 'ru';
  return (
    <div className="academy-page min-h-screen bg-white text-gray-900 flex flex-col">
      <header className="mx-auto w-full max-w-3xl px-5 pt-6 flex items-center justify-between">
        <a href={locale === 'tg' ? '/tg' : '/'} className="text-sm font-bold tracking-wide text-gray-600 hover:text-gray-900">ROYAL HOME</a>
        <a href={ACADEMY_PATHS[other]} hrefLang={other} className="text-sm font-semibold text-[#2f66ff] hover:underline underline-offset-4">
          {other === 'tg' ? 'Тоҷикӣ' : 'Русский'}
        </a>
      </header>
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10 sm:py-16 grid items-center">
        <div>
          <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#2f66ff] text-white" aria-hidden>
            <PlayCircle className="h-9 w-9" strokeWidth={1.75} />
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold leading-[1.05] tracking-tight">{copy.heading}</h1>
          <p className="mt-5 max-w-xl text-lg sm:text-xl leading-relaxed text-gray-600">{copy.lead}</p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <a href={ACADEMY_HOME_URL} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#2f66ff] px-8 text-lg font-bold text-white shadow-[0_8px_24px_rgba(47,102,255,0.3)] transition hover:bg-[#2457e6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f66ff]">
              <PlayCircle className="h-5 w-5" aria-hidden /> {copy.openLabel}
            </a>
            <a href={ACADEMY_CRM_URL} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#2f66ff]/25 bg-white px-8 text-lg font-bold text-[#2f66ff] transition hover:bg-[#2f66ff]/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f66ff]">
              <BookOpen className="h-5 w-5" aria-hidden /> {copy.crmLabel}
            </a>
          </div>
          <p className="mt-4 text-sm text-gray-500">{copy.note}</p>
        </div>
      </main>
    </div>
  );
}
