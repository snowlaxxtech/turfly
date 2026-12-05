import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const banned = [
  'seamless',
  'supercharge',
  'revolutionise',
  'revolutionize',
  'all-in-one',
  'elevate',
  'unlock',
  'game-chang',
  'cutting-edge',
  'next-level',
  'effortless',
  'empower',
  'transform your',
  'ai-powered',
  'unleash',
];
const chars = ['\u2014', '\u2013', '\ufffd', '\u00e2\u20ac', '\u00c3'];
const extensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.md', '.css']);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else if (extensions.has(entry.name.slice(entry.name.lastIndexOf('.')))) files.push(path);
  }
  return files;
}

const failures = [];
for (const file of await walk(root)) {
  const text = await readFile(file, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    const lower = line.toLowerCase();
    for (const phrase of banned) {
      if (lower.includes(phrase)) {
        failures.push(`${relative(process.cwd(), file)}:${index + 1}: banned copy "${phrase}"`);
      }
    }
    for (const char of chars) {
      if (line.includes(char)) {
        failures.push(`${relative(process.cwd(), file)}:${index + 1}: banned character U+${char.codePointAt(0).toString(16).toUpperCase()}`);
      }
    }
  });
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log('copy check passed');
}
