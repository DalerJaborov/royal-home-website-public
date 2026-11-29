/**
 * Страница /academy: ссылку на неё скидывают в Telegram-группы, поэтому её
 * заголовок, описание и картинка-превью собираются на сервере (prerenderSeo).
 * Тексты живут здесь один раз: сервер и экран берут их отсюда.
 * Языки: русский (/academy) и таджикский (/tg/academy). Английской версии нет.
 */
export type AcademyLocale = 'ru' | 'tg';

export const ACADEMY_BOT_URL = 'https://t.me/royalhomeacademy_bot';
export const ACADEMY_HOME_URL = `${ACADEMY_BOT_URL}?startapp=home`;
export const ACADEMY_CRM_URL = `${ACADEMY_BOT_URL}?startapp=crm`;
/** Файл public/academy-og.jpg, ровно 1200x630. */
export const ACADEMY_IMAGE_PATH = '/academy-og.jpg';
export const ACADEMY_IMAGE_WIDTH = 1200;
export const ACADEMY_IMAGE_HEIGHT = 630;

export interface AcademyCopy {
  title: string;
  description: string;
  heading: string;
  lead: string;
  openLabel: string;
  crmLabel: string;
  note: string;
  invite: string;
  homeLabel: string;
}

export const ACADEMY_COPY: Record<AcademyLocale, AcademyCopy> = {
  ru: {
    title: 'Академия ROYAL HOME: видеоуроки по продажам недвижимости и CRM',
    description: 'Видеоуроки по продажам недвижимости и по CRM на русском и таджикском языках. Учитесь в удобное время, в Telegram.',
    heading: 'Академия ROYAL HOME',
    lead: 'Видеоуроки по продажам недвижимости и по CRM. На русском и таджикском языках. Учитесь в удобное время.',
    openLabel: 'Открыть Академию',
    crmLabel: 'Курс по CRM',
    note: 'Откроется в Telegram',
    invite: 'Доступ по приглашению: если вас ещё нет в списке, отправьте заявку внутри приложения.',
    homeLabel: 'На сайт ROYAL HOME',
  },
  tg: {
    title: 'Академияи ROYAL HOME: дарсҳои видеоӣ оид ба фурӯши амвол ва CRM',
    description: 'Дарсҳои видеоӣ оид ба фурӯши амвол ва CRM ба забонҳои русӣ ва тоҷикӣ. Ҳар вақти мувофиқ омӯзед, дар Telegram.',
    heading: 'Академияи ROYAL HOME',
    lead: 'Дарсҳои видеоӣ оид ба фурӯши амвол ва CRM. Ба забонҳои русӣ ва тоҷикӣ. Ҳар вақти барои шумо мувофиқ омӯзед.',
    openLabel: 'Академияро кушоед',
    crmLabel: 'Курси CRM',
    note: 'Дар Telegram кушода мешавад',
    invite: 'Дастрасӣ бо даъват: агар шумо ҳанӯз дар рӯйхат набошед, дар дохили барнома дархост фиристед.',
    homeLabel: 'Ба сайти ROYAL HOME',
  },
};

export const ACADEMY_PATHS: Record<AcademyLocale, string> = { ru: '/academy', tg: '/tg/academy' };
