#!/usr/bin/env node
/**
 * Validates the Phase 1 design token contract in globals.css.
 * Checks required semantic tokens in light/dark scopes and WCAG AA pairs.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8');

function blockAfter(selector) {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`Missing selector: ${selector}`);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`Unclosed block: ${selector}`);
}

function tokens(block) {
  const result = new Map();
  for (const match of block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    result.set(match[1], match[2].trim());
  }
  return result;
}

function hslToRgb(value) {
  const match = value.match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  if (!match) throw new Error(`Expected HSL triplet, got: ${value}`);
  const h = Number(match[1]) / 360;
  const s = Number(match[2]) / 100;
  const l = Number(match[3]) / 100;
  if (s === 0) return [l, l, l];
  const hue = (p, q, t) => {
    let next = t;
    if (next < 0) next += 1;
    if (next > 1) next -= 1;
    if (next < 1 / 6) return p + (q - p) * 6 * next;
    if (next < 1 / 2) return q;
    if (next < 2 / 3) return p + (q - p) * (2 / 3 - next) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)];
}

function luminance(rgb) {
  return rgb
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
}

function contrast(a, b) {
  const first = luminance(hslToRgb(a));
  const second = luminance(hslToRgb(b));
  const light = Math.max(first, second);
  const dark = Math.min(first, second);
  return (light + 0.05) / (dark + 0.05);
}

const required = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'success', 'success-foreground',
  'warning', 'warning-foreground', 'info', 'info-foreground', 'border', 'input', 'ring',
  'slot-available', 'slot-available-foreground', 'slot-available-border',
  'slot-held', 'slot-held-foreground', 'slot-held-border',
  'slot-booked', 'slot-booked-foreground', 'slot-booked-border',
  'slot-blocked', 'slot-blocked-foreground', 'slot-blocked-border',
  'slot-selected', 'slot-selected-foreground', 'slot-selected-border',
];

const pairs = [
  ['background', 'foreground'], ['card', 'card-foreground'], ['popover', 'popover-foreground'],
  ['primary', 'primary-foreground'], ['secondary', 'secondary-foreground'], ['muted', 'muted-foreground'],
  ['accent', 'accent-foreground'], ['destructive', 'destructive-foreground'], ['success', 'success-foreground'],
  ['warning', 'warning-foreground'], ['info', 'info-foreground'],
  ['slot-available', 'slot-available-foreground'], ['slot-held', 'slot-held-foreground'],
  ['slot-booked', 'slot-booked-foreground'], ['slot-blocked', 'slot-blocked-foreground'],
  ['slot-selected', 'slot-selected-foreground'],
];

const light = tokens(blockAfter(":root[data-design-system='v2'],\n  .ds-v2"));
const dark = tokens(blockAfter(".dark[data-design-system='v2'],\n  .dark .ds-v2,\n  .ds-v2.dark"));
let failures = 0;

for (const [mode, map] of [['light', light], ['dark', dark]]) {
  const missing = required.filter((token) => !map.has(token));
  if (missing.length) {
    failures += 1;
    console.error(`✗ ${mode}: missing tokens: ${missing.join(', ')}`);
  }
  for (const [background, foreground] of pairs) {
    const ratio = contrast(map.get(background), map.get(foreground));
    if (ratio < 4.5) {
      failures += 1;
      console.error(`✗ ${mode}: --${background} / --${foreground} is ${ratio.toFixed(2)}:1 (needs 4.5:1)`);
    }
  }
}

if (failures) process.exitCode = 1;
else console.log(`✓ design tokens: ${required.length} required tokens, ${pairs.length * 2} AA pairs passed`);
