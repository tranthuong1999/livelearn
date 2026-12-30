import { basename } from 'node:path';
import { chromium } from 'playwright-core';

export const out = process.argv[2];
export const base = 'http://localhost:3111/en';
export const errors = [];
export const pages = [];
export const step = (s) => console.log('OK', s);

export const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ],
});

export async function newPage(name, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    permissions: ['camera', 'microphone'],
    ...options,
  });
  const p = await context.newPage();
  pages.push([name, p]);
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) {
      errors.push(`${name} console: ${m.text().slice(0, 200)}`);
    }
  });
  p.on('response', (r) => r.status() >= 500 && errors.push(`${name} ${r.status()} ${r.url()}`));
  p.setDefaultTimeout(15000);
  return p;
}

export async function register(p, name, role) {
  await p.goto(`${base}/register`);
  await p.getByLabel('Display name').fill(name);
  await p.getByLabel('Email').fill(`${name.toLowerCase().replace(/\s+/g, '')}@e2e.test`);
  await p.getByLabel('Password').fill('password123');
  await p.getByLabel('I am a').selectOption(role);
  await p.getByRole('button', { name: 'Sign up' }).click();
  await p.waitForURL('**/dashboard');
}

export async function user(name, role, options) {
  const p = await newPage(name, options);
  await register(p, name, role);
  return p;
}

export const nav = (p, name) => p.locator('aside').first().getByRole('link', { name }).click();

/** Trên GitHub Actions, đưa lỗi lên phần annotation của lượt chạy để xem nhanh. */
function annotate(message) {
  if (!process.env.GITHUB_ACTIONS) return;
  const text = `${basename(process.argv[1])}: ${message.slice(0, 900)}`;
  console.log(`::error::${text.replaceAll('%', '%25').replaceAll('\r', '').replaceAll('\n', '%0A')}`);
}

/** Chạy kịch bản, chụp ảnh khi lỗi và đặt exit code. */
export async function suite(body) {
  let failed = false;
  try {
    await body();
  } catch (e) {
    failed = true;
    console.log('FAIL', e.message.slice(0, 700));
    annotate(e.message);
    for (const [n, p] of pages) await p.screenshot({ path: `${out}/fail-${n}.png` });
  }
  if (errors.length) {
    console.log('errors:', errors.slice(0, 12));
    annotate(errors.slice(0, 5).join('\n'));
  }
  await browser.close();
  process.exit(failed || errors.length ? 1 : 0);
}
