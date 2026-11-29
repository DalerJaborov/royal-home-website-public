// Regenerates browser-tab favicons from brand-src/favicon.svg (simplified mark for 16–48 px).
// Run: node scripts/make-favicons.mjs   (PWA / apple-touch icons are NOT touched here.)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = fs.readFileSync(path.join(root, 'brand-src/favicon.svg'));
const out = (f) => path.join(root, 'public', f);
const png = (size) => sharp(svg, { density: 72 * Math.ceil(512 / 64) }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

// ICO container with embedded PNG frames (supported by all current browsers).
function ico(frames) {
  const head = Buffer.alloc(6); head.writeUInt16LE(1, 2); head.writeUInt16LE(frames.length, 4);
  let offset = 6 + 16 * frames.length;
  const dirs = frames.map(({ size, data }) => {
    const d = Buffer.alloc(16);
    d[0] = size; d[1] = size; d.writeUInt16LE(1, 4); d.writeUInt16LE(32, 6);
    d.writeUInt32LE(data.length, 8); d.writeUInt32LE(offset, 12);
    offset += data.length;
    return d;
  });
  return Buffer.concat([head, ...dirs, ...frames.map((f) => f.data)]);
}

const p16 = await png(16), p32 = await png(32), p48 = await png(48);
fs.writeFileSync(out('favicon-16.png'), p16);
fs.writeFileSync(out('favicon-32.png'), p32);
fs.writeFileSync(out('favicon-32-dark.png'), p32); // same light tile: visible on dark tab strips
fs.writeFileSync(out('favicon.ico'), ico([{ size: 16, data: p16 }, { size: 32, data: p32 }, { size: 48, data: p48 }]));
console.log('favicons written to public/');
