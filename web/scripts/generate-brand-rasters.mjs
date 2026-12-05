#!/usr/bin/env node
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const brand = path.join(root, 'public/brand');
const icons = path.join(root, 'public/icons');
const bg = '#002619';
const mark = await readFile(path.join(brand, 'turfly-mark.svg'));
const inverseMark = await readFile(path.join(brand, 'turfly-mark-inverse.svg'));
const og = await readFile(path.join(brand, 'turfly-og.svg'));

await mkdir(icons, { recursive: true });

async function render(source, size, filename, background = null, padding = 0) {
  const inner = Math.round(size * (1 - padding * 2));
  const logo = await sharp(source).resize(inner, inner, { fit: 'contain' }).png().toBuffer();
  const base = background
    ? sharp({ create: { width: size, height: size, channels: 4, background } })
    : sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  const offset = Math.round((size - inner) / 2);
  await base.composite([{ input: logo, left: offset, top: offset }]).png().toFile(path.join(icons, filename));
}

await render(path.join(brand, 'turfly-favicon.svg'), 32, 'favicon-32.png');
await render(path.join(brand, 'turfly-favicon.svg'), 48, 'favicon-48.png');
await render(path.join(brand, 'turfly-mark.svg'), 192, 'icon-192.png', bg, 0.06);
await render(path.join(brand, 'turfly-mark.svg'), 512, 'icon-512.png', bg, 0.06);
await render(path.join(brand, 'turfly-mark.svg'), 512, 'icon-maskable-512.png', bg, 0.18);
await render(path.join(brand, 'turfly-mark.svg'), 180, 'apple-touch-icon.png', bg, 0.08);
await render(path.join(brand, 'turfly-mark-inverse.svg'), 1024, path.join('..', 'brand', 'turfly-social-avatar.png').replaceAll('\\', '/'), bg, 0.22);

await sharp(og).resize(1200, 630).png().toFile(path.join(brand, 'turfly-og.png'));

console.log('Generated PNG brand assets.');
