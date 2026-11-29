import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../queries/listings", () => ({ findListingById: vi.fn(), findAllListings: vi.fn() }));
vi.mock("../queries/cms", () => ({ getCmsEntry: vi.fn() }));
vi.mock("../queries/articles", () => ({ findPublishedArticleBySlug: vi.fn(), findPublishedArticles: vi.fn() }));

import { readFileSync } from "node:fs";
import { findAllListings } from "../queries/listings";
import { getCmsEntry } from "../queries/cms";
import { findPublishedArticles } from "../queries/articles";
import { headForPath, injectSeo } from "./prerenderSeo";
import { withAcademyImageSize } from "./academy-head";
import { buildSitemapXml } from "./sitemap";
import { ACADEMY_CRM_URL, ACADEMY_HOME_URL } from "@contracts/academy-page";

const template = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const meta = (html: string, key: string) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1];
const render = async (path: string) => { const head = await headForPath(path); return { head, html: withAcademyImageSize(injectSeo(template, head), head) }; };

beforeEach(() => {
  vi.mocked(findAllListings).mockResolvedValue([] as Awaited<ReturnType<typeof findAllListings>>);
  vi.mocked(getCmsEntry).mockResolvedValue(undefined);
  vi.mocked(findPublishedArticles).mockResolvedValue({ items: [], total: 0 });
});

describe("страница Академии /academy", () => {
  it("русская версия отдаёт полную карточку для Telegram с абсолютной картинкой 1200x630", async () => {
    const { head, html } = await render("/academy?utm_source=telegram");
    expect(head.status ?? 200).toBe(200);
    expect(html).toContain("<title>Академия ROYAL HOME");
    expect(meta(html, "og:title")).toContain("Академия ROYAL HOME");
    expect(meta(html, "og:description")).toContain("Видеоуроки");
    expect(meta(html, "og:url")).toBe("https://royalhome.tj/academy");
    expect(meta(html, "og:type")).toBe("website");
    expect(meta(html, "og:image")).toBe("https://royalhome.tj/academy-og.jpg");
    expect(meta(html, "og:image:width")).toBe("1200");
    expect(meta(html, "og:image:height")).toBe("630");
    expect(meta(html, "twitter:card")).toBe("summary_large_image");
    expect(meta(html, "twitter:image")).toBe("https://royalhome.tj/academy-og.jpg");
    expect(html).toContain('<link rel="canonical" href="https://royalhome.tj/academy"');
    expect(meta(html, "robots")).toMatch(/^index/);
    expect(html).toContain('<html lang="ru">');
    expect(html).toContain(ACADEMY_HOME_URL);
    expect(html).toContain(ACADEMY_CRM_URL);
    expect(html).toContain("Доступ по приглашению");
  });

  it("таджикская версия: свой адрес, тексты и перекрёстные hreflang, без записи в базе переводов", async () => {
    const { head, html } = await render("/tg/academy");
    expect(head.status ?? 200).toBe(200);
    expect(html).toContain('<html lang="tg">');
    expect(meta(html, "og:url")).toBe("https://royalhome.tj/tg/academy");
    expect(meta(html, "og:image")).toBe("https://royalhome.tj/academy-og.jpg");
    expect(meta(html, "og:locale")).toBe("tg_TJ");
    expect(html).toContain("Академияи ROYAL HOME");
    expect(html).toContain("Дастрасӣ бо даъват");
    expect(html).not.toMatch(/қулай|кушодан/);
    expect(html).toContain('hreflang="ru" href="https://royalhome.tj/academy"');
    expect(html).toContain('hreflang="tg" href="https://royalhome.tj/tg/academy"');
    expect(html).toContain('<link rel="canonical" href="https://royalhome.tj/tg/academy"');
  });

  it("английской версии нет: 404 и noindex, а не русский текст под чужим адресом", async () => {
    const head = await headForPath("/en/academy");
    expect(head.status).toBe(404);
    expect(head.noindex).toBe(true);
  });

  it("размер картинки не дублируется, если общая инъекция уже поставила теги", async () => {
    const head = await headForPath("/academy");
    const once = withAcademyImageSize(injectSeo(template, head), head);
    expect(withAcademyImageSize(once, head)).toBe(once);
    expect(once.match(/og:image:width/g)).toHaveLength(1);
  });

  it("чужие страницы наш шаг не меняет (размер им ставит общая инъекция)", async () => {
    const head = await headForPath("/privacy");
    const html = injectSeo(template, head);
    expect(withAcademyImageSize(html, head)).toBe(html);
    expect(head.image).not.toContain("academy-og");
  });

  it("файл картинки — настоящий JPEG 1200x630", () => {
    const file = readFileSync(new URL("../../public/academy-og.jpg", import.meta.url));
    expect(file.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    // SOF0/SOF2: высота и ширина после маркера.
    let offset = 2, width = 0, height = 0;
    while (offset < file.length) {
      if (file[offset] !== 0xff) { offset++; continue; }
      const marker = file[offset + 1];
      if (marker === 0xc0 || marker === 0xc2) { height = file.readUInt16BE(offset + 5); width = file.readUInt16BE(offset + 7); break; }
      offset += 2 + file.readUInt16BE(offset + 2);
    }
    expect({ width, height }).toEqual({ width: 1200, height: 630 });
  });

  it("карта сайта перечисляет обе версии Академии с взаимными ссылками", async () => {
    const xml = await buildSitemapXml();
    expect(xml).toContain("<loc>https://royalhome.tj/academy</loc>");
    expect(xml).toContain("<loc>https://royalhome.tj/tg/academy</loc>");
    expect(xml).toContain('hreflang="tg" href="https://royalhome.tj/tg/academy"');
  });
});
