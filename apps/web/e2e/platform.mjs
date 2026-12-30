import { base, errors, newPage, out, register, step, suite } from './helpers.mjs';

await suite(async () => {
  const p = await newPage('mobile', { viewport: { width: 390, height: 844 }, hasTouch: true });
  await register(p, 'Mobile User', 'student');

  const tracked = p.waitForResponse((r) => r.url().endsWith('/api/analytics/events') && r.status() === 204);
  await p.getByRole('button', { name: 'Menu' }).click();
  await p.getByRole('link', { name: 'Courses' }).click();
  await p.waitForURL('**/courses');
  await tracked;
  await p.getByRole('link', { name: 'Courses' }).waitFor({ state: 'hidden' });
  step('mobile menu + analytics');

  for (const path of ['dashboard', 'chat', 'courses', 'placement-test', 'assignments', 'boards', 'settings']) {
    await p.goto(`${base}/${path}`);
    await p.locator('#main h1, #main input').first().waitFor();
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) throw new Error(`${path} overflows horizontally by ${overflow}px`);
  }
  await p.screenshot({ path: `${out}/mobile.png` });
  step('no horizontal overflow on phone width');

  const manifest = await (await p.request.get('http://localhost:3111/manifest.webmanifest')).json();
  for (const icon of manifest.icons) {
    const res = await p.request.get(`http://localhost:3111${icon.src}`);
    if (!res.ok()) throw new Error(`missing icon ${icon.src}`);
  }
  await p.goto(`${base}/dashboard`);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  await p.context().setOffline(true);
  await p.goto(`${base}/courses`);
  await p.getByRole('heading', { name: 'You are offline' }).waitFor();
  await p.context().setOffline(false);
  // Cố ý ngắt mạng ở trên nên lỗi WebSocket là bình thường.
  errors.splice(0, errors.length, ...errors.filter((e) => !e.includes('WebSocket connection to')));
  step('manifest, service worker, offline page');
});
