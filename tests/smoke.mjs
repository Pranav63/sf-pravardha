import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

// Exercises the built site. Each journey has its own page, so they run side by side.
const port = 4178;
const url = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', `${port}`, '--strictPort'], { stdio: 'pipe' });
const errors = [];
let browser;
let serverOutput = '';
server.stderr.on('data', (data) => { serverOutput += data; });

async function open(options = {}, prepare) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference', ...options });
  const page = await context.newPage();
  // Vercel serves this script in production; local checks must not collect visits.
  await page.route('**/_vercel/insights/script.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  if (prepare) await page.addInitScript(prepare);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const goTo = (page, y) => page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
const canvas = (page) => page.locator('.voyage canvas');
const sceneReady = (page) => expect(page.locator('.voyage')).toHaveAttribute('data-status', 'ready', { timeout: 20000 });
/** Scrolls through a section: 0 rests on its first shot, 1 on its last. */
const within = (page, selector, progress) => page.locator(selector).evaluate((section, value) => {
  const box = section.getBoundingClientRect();
  window.scrollTo({ top: box.top + scrollY + (box.height - innerHeight) * value, behavior: 'instant' });
}, progress);

/** All three places must be named on the chart, inside the screen and clear of each other. */
async function checkPlaces(page) {
  await expect(page.locator('.chart-label[data-on="true"]')).toHaveCount(3);
  await page.waitForTimeout(900);
  const tags = await page.locator('.chart-label').evaluateAll((labels) => labels.flatMap((label) => {
    const dot = label.getBoundingClientRect(), tag = label.firstElementChild.getBoundingClientRect(), place = label.textContent;
    return [{ place, l: tag.left, r: tag.right, t: tag.top, b: tag.bottom }, { place, l: dot.left - 12, r: dot.left + 12, t: dot.top - 12, b: dot.top + 12 }];
  }));
  const width = page.viewportSize().width;
  for (const a of tags) {
    assert.ok(a.l >= 0 && a.r <= width, `${a.place} leaves the screen at ${width}px.`);
    for (const b of tags) assert.ok(a.place === b.place || a.r < b.l || b.r < a.l || a.b < b.t || b.b < a.t, `${a.place} covers ${b.place} at ${width}px.`);
  }
}

async function checkContactSheet(page, openSheet, trigger) {
  const position = await page.evaluate(() => scrollY);
  await openSheet();
  const sheet = page.getByRole('dialog', { name: 'Your next move. Let’s talk it through.' });
  const close = sheet.getByRole('button', { name: 'Close contact sheet' });
  await expect(sheet).toBeVisible();
  await expect(close).toBeFocused();
  await expect(sheet.getByRole('link', { name: 'Email Parul' })).toHaveAttribute('href', /^mailto:Pravardha\.Advisors@gmail\.com/);
  assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
    writeText: async value => { document.documentElement.dataset.copiedEmail = value; },
  } }));
  await sheet.getByRole('button', { name: 'Copy email' }).click();
  await expect(sheet.getByRole('status')).toHaveText('Email address copied.');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.copiedEmail), 'Pravardha.Advisors@gmail.com');
  // Focus must stay inside the sheet in either direction.
  await close.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(sheet.getByRole('button', { name: 'Copied', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - position) < 2, 'The sheet must preserve the reading position.');
  assert.equal(await page.evaluate(() => document.body.style.overflow), '');
  await openSheet();
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
    writeText: async () => { throw new Error('Clipboard access denied'); },
  } }));
  await sheet.getByRole('button', { name: 'Copy email' }).click();
  await expect(sheet.getByRole('status')).toContainText('Copy is unavailable');
  await page.mouse.click(2, 2);
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
}

const journeys = {
  async desktop() {
    const page = await open();
    assert.match(await page.title(), /Pravardha/);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('script[data-sdkn="@vercel/analytics/react"]')).toHaveCount(1);
    await sceneReady(page);
    await expect(canvas(page)).toHaveAttribute('data-shot', 'hero');
    await page.waitForTimeout(3500);
    await page.screenshot({ path: 'test-results/desktop-hero.png' });
    const trigger = page.locator('.header-contact');
    await checkContactSheet(page, () => trigger.click(), trigger);

    // Scrolling must carry the picture through the whole storyboard, in order.
    const story = [
      ['#introduction', .5, 'open'], ['#structure', 0, 'lifted'], ['#structure', 1, 'stowed'], ['#finance', 0, 'lamps'], ['#finance', 1, 'lampsNear'],
      ['#trade', 0, 'wake'], ['#trade', 1, 'above'], ['.outlook-intro', .5, 'chart'], ['#gulf', .5, 'gulf'], ['#india', .5, 'india'], ['#southeast-asia', .5, 'southeast'], ['#contact', .5, 'arrival'],
    ];
    for (const [selector, progress, shot] of story) {
      await within(page, selector, progress);
      await expect(canvas(page), `${selector} at ${progress}`).toHaveAttribute('data-shot', shot);
      if (shot === 'lampsNear') await page.screenshot({ path: 'test-results/desktop-finance.png' });
      if (shot === 'chart') {
        await checkPlaces(page);
        await page.screenshot({ path: 'test-results/desktop-outlook.png' });
      }
    }
    // Key phrases light up one after another as a chapter is scrolled.
    const lit = page.locator('#structure .key[data-lit]');
    await within(page, '#structure', 0);
    await expect(lit).toHaveCount(1);
    await within(page, '#structure', 1);
    await expect(lit).toHaveCount(await page.locator('#structure .key').count());
    for (const title of ['Corporate structuring', 'Trade finance advisory', 'Cross-border trade']) {
      const link = page.locator('.chapter', { hasText: title.replace('-', '\u2060-\u2060') }).getByRole('link', { name: 'Discuss your requirements' });
      const href = decodeURIComponent(await link.getAttribute('href'));
      assert.ok(href.startsWith('mailto:Pravardha.Advisors@gmail.com') && href.includes(title.toLowerCase()), href);
    }
    for (const link of await page.locator('a[href^="#"]').all()) await expect(page.locator(await link.getAttribute('href'))).toHaveCount(1);
  },

  async widths() {
    const page = await open({ reducedMotion: 'reduce' });
    for (const width of [1920, 1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `Overflow at ${width}px`).toBeLessThanOrEqual(0);
      const outside = await page.locator('h1, h2, h3, main p, main li, .button, .text-link').evaluateAll((elements) => elements.filter((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const { left, right, width: own } = range.getBoundingClientRect();
        return own && (left < 0 || right > innerWidth);
      }).map((element) => element.textContent));
      assert.deepEqual(outside, [], `Text leaves the screen at ${width}px.`);
      // A pinned chapter must fit its own screen, or its last lines can never be read.
      for (const height of [900, 640]) {
        await page.setViewportSize({ width, height });
        const clipped = await page.locator('.chapter-stage').evaluateAll((stages) => stages.filter((stage) => stage.scrollHeight > stage.clientHeight + 1 || stage.firstElementChild.getBoundingClientRect().top < stage.getBoundingClientRect().top).length);
        assert.equal(clipped, 0, `Chapter copy is cut off at ${width}×${height}.`);
      }
    }
  },

  async phone() {
    const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await sceneReady(page);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'test-results/phone-hero.png' });
    const header = page.locator('.site-header'), menu = page.locator('.menu-toggle'), navigation = page.getByRole('navigation', { name: 'Mobile navigation' });
    await goTo(page, 650);
    await expect(header).toHaveAttribute('data-hidden', 'true');
    await goTo(page, 600);
    await expect(header).toHaveAttribute('data-hidden', 'false');
    await checkContactSheet(page, async () => { await menu.click(); await navigation.getByRole('button', { name: 'Let’s talk' }).click(); }, menu);
    await menu.click();
    const sizes = await page.locator('.menu-toggle, .mobile-nav a, .mobile-nav button').evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
    assert.ok(sizes.every((height) => height >= 44), `Touch targets are too small: ${sizes}`);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();
    await menu.click();
    await navigation.getByRole('link', { name: 'Outlook' }).click();
    await expect(navigation).toHaveCount(0);
    await expect(canvas(page)).toHaveAttribute('data-shot', 'chart', { timeout: 10000 });
    await within(page, '.outlook-intro', .5);
    await checkPlaces(page);
    await page.screenshot({ path: 'test-results/phone-outlook.png' });
  },

  async stillness() {
    const page = await open({ reducedMotion: 'reduce' });
    await expect(page.locator('.site')).toHaveAttribute('data-motion', 'reduced');
    await sceneReady(page);
    for (const [selector, shot] of [['#home', 'hero'], ['#structure', 'lifted'], ['.outlook-intro', 'chart']]) {
      await within(page, selector, 0);
      await expect(canvas(page)).toHaveAttribute('data-shot', shot);
      await page.waitForTimeout(400);
      const before = await page.screenshot();
      await page.waitForTimeout(500);
      assert.ok(before.equals(await page.screenshot()), `${selector} must hold still under reduced motion.`);
      if (shot === 'chart') await page.screenshot({ path: 'test-results/reduced-outlook.png' });
    }
    const position = await page.evaluate(() => scrollY);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('.site')).toHaveAttribute('data-motion', 'full');
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - position) <= 2, 'Changing the motion preference must keep the reading position.');
  },

  async withoutWebGL() {
    const page = await open({}, () => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type.startsWith('webgl') ? null : original.call(this, type, ...rest); };
    });
    await expect(page.locator('.voyage')).toHaveAttribute('data-status', 'unavailable');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/fallback-hero.png' });
    await within(page, '#structure', 0);
    await expect(page.getByRole('heading', { name: 'Corporate structuring' })).toBeInViewport();
    await page.screenshot({ path: 'test-results/fallback-structure.png' });
  },
};

try {
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null) throw new Error(`Preview server stopped: ${serverOutput}`);
    try { if ((await fetch(url)).ok) break; } catch { /* Wait for the preview server. */ }
    if (attempt === 60) throw new Error('Preview server did not start. Run npm run build first.');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await mkdir('test-results', { recursive: true });
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
  const results = await Promise.allSettled(Object.entries(journeys).map(async ([name, run]) => {
    try { await run(); console.log(`ok ${name}`); } catch (error) { throw new Error(`${name}: ${error.message}`); }
  }));
  const failures = results.filter((result) => result.status === 'rejected').map((result) => result.reason.message);
  assert.deepEqual([...failures, ...errors], []);
  console.log('Smoke test passed.');
} finally {
  await browser?.close();
  server.kill();
}
