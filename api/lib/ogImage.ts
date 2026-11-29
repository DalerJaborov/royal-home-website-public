/**
 * Превью-скрейперы мессенджеров (WhatsApp прежде всего, у Telegram/Facebook
 * поддержка лучше, но не гарантирована) массово не показывают og:image, если
 * файл — WebP: все фото объектов CRM хранит и раздаёт именно в этом формате
 * (см. apps/api/src/routes/properties.ts). Ссылка «Написать в WhatsApp об этом
 * объекте» (ListingDetailPage.tsx) до этого фикса открывала превью без фото.
 *
 * Решение — не менять формат хранения (WebP отлично подходит для обычного
 * показа на сайте), а конвертировать в JPEG на лету именно для og:image/
 * twitter:image через этот прокси-роут (см. boot.ts). Конвертированный файл
 * кешируется в памяти по имени исходника — скрейпер тянет одну и ту же ссылку
 * многократно (WhatsApp, Telegram, Facebook независимо), пересжимать каждый раз
 * незачем.
 */
import sharp from "sharp";

const SITE_ORIGIN = "https://royalhome.tj";
// /uploads/<uuid>.webp — как их формирует CRM (randomUUID() + ".webp").
const FILENAME_RE = /^[a-f0-9-]{10,80}\.webp$/i;

const cache = new Map<string, Buffer>();
const inflight = new Map<string, Promise<Buffer | null>>();
const MAX_CACHE_ENTRIES = 500;

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
// Маленькие фото увеличиваем не больше чем вдвое: дальше картинка мылится.
const MAX_UPSCALE = 2;

/** Холст ровно 1200×630 (рекомендация Open Graph): фото целиком по центру
 * (fit contain) поверх размытой и затемнённой копии того же фото (cover).
 * Маленький исходник не растягиваем на весь холст — только до MAX_UPSCALE. */
export async function renderOgCanvas(input: Buffer): Promise<Buffer> {
  // Один декодинг исходника: поворот по EXIF и уменьшение до 1200px в сырой
  // буфер (без промежуточного кодирования), дальше фон и фото берутся из него.
  const { data, info } = await sharp(input)
    .rotate()
    .resize(OG_WIDTH, OG_WIDTH, { fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const base = () => sharp(data, { raw: { width, height, channels: info.channels } });
  const background = await base()
    .resize(OG_WIDTH, OG_HEIGHT, { fit: "cover" })
    .blur(28)
    .modulate({ brightness: 0.55 })
    .png({ compressionLevel: 0 })
    .toBuffer();
  const scale = Math.min(OG_WIDTH / width, OG_HEIGHT / height, MAX_UPSCALE);
  const fgW = Math.max(1, Math.min(OG_WIDTH, Math.round(width * scale)));
  const fgH = Math.max(1, Math.min(OG_HEIGHT, Math.round(height * scale)));
  const foreground = await base().resize(fgW, fgH, { fit: "fill" }).png({ compressionLevel: 0 }).toBuffer();
  return sharp(background)
    .composite([{ input: foreground, left: Math.round((OG_WIDTH - fgW) / 2), top: Math.round((OG_HEIGHT - fgH) / 2) }])
    .jpeg({ quality: 85 })
    .toBuffer();
}

async function convert(filename: string): Promise<Buffer | null> {
  const res = await fetch(`${SITE_ORIGIN}/uploads/${filename}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return null;
  return renderOgCanvas(Buffer.from(await res.arrayBuffer()));
}

/** Отдаёt JPEG-версию фото объекта по имени файла (без /uploads/ и расширения
 * источника) либо null, если имя не похоже на фото CRM или конвертация не удалась.
 * Никогда не бросает исключение — вызывающий код (boot.ts) сам решает, что
 * ответить клиенту при null. */
export async function getOgImageJpeg(filename: string): Promise<Buffer | null> {
  if (!FILENAME_RE.test(filename)) return null;
  const cached = cache.get(filename);
  if (cached) return cached;
  // Параллельные скрейперы одного файла ждут одну и ту же отрисовку.
  const running = inflight.get(filename);
  if (running) return running;
  const job = (async () => {
    try {
      const buf = await convert(filename);
      if (!buf) return null;
      if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value as string);
      cache.set(filename, buf);
      return buf;
    } catch (err) {
      console.error(`[ogImage] Не удалось сконвертировать ${filename}:`, err);
      return null;
    } finally {
      inflight.delete(filename);
    }
  })();
  inflight.set(filename, job);
  return job;
}

/** Превращает абсолютную или относительную ссылку на /uploads/<uuid>.webp в
 * ссылку на JPEG-прокси для og:image/twitter:image (/api/og-image/<uuid>.jpg —
 * см. boot.ts). Не-WebP и посторонние URL (например DEFAULT_IMAGE) возвращает
 * как есть. */
export function ogImageUrl(url: string): string {
  const m = /\/uploads\/([a-f0-9-]{10,80})\.webp$/i.exec(url);
  // ?v=2: ответ прокси кэшируется как immutable на год; новая версия адреса
  // заставляет скрейперы и браузеры забыть старый маленький JPEG.
  return m ? `${SITE_ORIGIN}/api/og-image/${m[1]}.jpg?v=${OG_VERSION}` : url;
}

const OG_VERSION = 2;
const OG_PROXY_RE = /\/api\/og-image\/[a-f0-9-]{10,80}\.jpg(?:\?v=\d+)?$/i;

/** true, если картинка по этой ссылке заведомо 1200×630: прокси превью или
 * общая og-image.jpg. Для остальных (обложки блога не WebP) размеры не пишем. */
export function isOgSizedImage(url: string): boolean {
  return OG_PROXY_RE.test(url) || url === `${SITE_ORIGIN}/og-image.jpg`;
}

/** Обратное преобразование: ":id.jpg" из URL прокси → исходное имя файла
 * ("<uuid>.webp") на диске CRM. Возвращает null, если параметр не похож на id. */
export function ogImageParamToFilename(param: string): string | null {
  const m = /^([a-f0-9-]{10,80})\.jpg$/i.exec(param);
  return m ? `${m[1]}.webp` : null;
}
