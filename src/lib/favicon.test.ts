import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

describe('browser-tab favicon', () => {
  const hrefs = [...html.matchAll(/<link rel="icon"[^>]*href="([^"]+)"/g)].map((m) => m[1]);

  it('lists svg first, then png and ico fallbacks', () => {
    expect(hrefs).toEqual(['/favicon.svg', '/favicon-32.png', '/favicon-16.png', '/favicon.ico']);
    expect(html).not.toMatch(/rel="icon"[^>]*media=/);
  });

  it('every linked icon exists in public/', () => {
    for (const href of hrefs) expect(fs.existsSync(path.join(root, 'public', href)), href).toBe(true);
    expect(fs.existsSync(path.join(root, 'public/favicon-32-dark.png'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'brand-src/favicon.svg'))).toBe(true);
  });

  it('favicon.ico holds 16, 32 and 48 px frames', () => {
    const ico = fs.readFileSync(path.join(root, 'public/favicon.ico'));
    expect(ico.readUInt16LE(2)).toBe(1);
    const n = ico.readUInt16LE(4);
    expect([...Array(n).keys()].map((i) => ico[6 + i * 16])).toEqual([16, 32, 48]);
  });

  it('keeps apple-touch-icon', () => {
    expect(html).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"');
  });
});
