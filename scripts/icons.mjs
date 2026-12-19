// Renders public/icons/icon.svg to the PNG sizes used by the PWA manifest.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const svg = await readFile(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const browser = await chromium.launch();
try {
  for (const [name, size, inset] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['apple-touch-icon', 180, 0], ['icon-maskable', 512, 56]]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>html,body{margin:0;background:#ffd9a0}body{padding:${inset}px;box-sizing:border-box;width:${size}px;height:${size}px}svg{display:block;width:100%;height:100%}</style>${svg}`);
    await page.screenshot({ path: `public/icons/${name}.png` });
    await page.close();
  }
} finally {
  await browser.close();
}
