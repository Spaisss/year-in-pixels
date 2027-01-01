// Пересобирает PNG-иконки из public/favicon.svg (нужен Playwright с Chromium).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync('public/favicon.svg', 'utf8');
// Для maskable-иконки рисунок уменьшен: Android обрезает края.
const maskable = svg.replace('<g>', '<g transform="translate(51.2 51.2) scale(0.8)">');

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, source] of [
  ['apple-touch-icon', 180, svg],
  ['icon-192', 192, svg],
  ['icon-512', 512, svg],
  ['icon-maskable-512', 512, maskable],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${source}`);
  await page.screenshot({ path: `public/${name}.png` });
}
await browser.close();
