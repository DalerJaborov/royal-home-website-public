# Страница Академии /academy (29.11.2026)

Что: страница-визитка `/academy` (русская) и `/tg/academy` (таджикская). Одна главная кнопка «Открыть Академию» (t.me/royalhomeacademy_bot?startapp=home) и вторая «Курс по CRM» (?startapp=crm). Без шапки и подвала сайта, без выдуманных цифр.
Зачем: ссылку скидывают в Telegram-группы, нужна большая карточка с картинкой. Картинка `public/academy-og.jpg` (1200x630), og:image абсолютным адресом, og:image:width/height/type, og:title/description/url/type, twitter:card=summary_large_image, canonical, hreflang ru/tg.
Как: тексты в `contracts/academy-page.ts` (один источник для сервера и экрана); `api/lib/academy-head.ts` отдаёт голову из `headForPath` без словарей перевода из базы; размер картинки ставится отдельным шагом в `api/lib/vite.ts` (идемпотентно, `og:image:width` в общую injectSeo не трогали: её правит PR og-image). Английской версии нет: `/en/academy` отвечает 404. В sitemap добавлены обе версии с взаимными ссылками.
Проверено: tsc (app, server), eslint, полный vitest (кроме blog-scheduler-retry: падает только под нагрузкой, по одному проходит), npm run build, кадры ПК и телефон 390 в обоих языках без горизонтальной прокрутки.
Осталось: проверка на проде curl после выкатки; таджикский текст стоит показать носителю.
