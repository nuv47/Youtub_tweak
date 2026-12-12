// Requires Playwright and Chromium. Run with: node --test tests/spa.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');

const body = `<ytd-watch-flexy video-id="fixture"><div id="player-container-outer"><div class="html5-video-player" id="movie_player" tabindex="0">
  <video muted></video><div class="ytp-chrome-bottom"><div class="ytp-right-controls"></div></div>
</div></div></ytd-watch-flexy>`;

test('repeated SPA navigations leave no observers, timers or listeners behind', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><body>${body}</body>` }));
  await page.addInitScript(() => {
    const observers = new Set();
    const NativeObserver = MutationObserver;
    window.MutationObserver = class extends NativeObserver {
      observe(target, options) { observers.add(this); return super.observe(target, options); }
      disconnect() { observers.delete(this); return super.disconnect(); }
    };
    const timers = new Set();
    const { setTimeout: nativeSet, clearTimeout: nativeClear } = window;
    window.setTimeout = (fn, delay, ...args) => {
      const id = nativeSet(() => { timers.delete(id); fn(...args); }, delay);
      timers.add(id);
      return id;
    };
    window.clearTimeout = id => { timers.delete(id); nativeClear(id); };
    const listeners = new Set();
    for (const target of [document, window]) {
      const { addEventListener, removeEventListener } = target;
      const name = (type, fn, options) => ({ type, fn, capture: typeof options === 'boolean' ? options : !!options?.capture });
      target.addEventListener = function(type, fn, options) {
        const entry = name(type, fn, options);
        const key = [target === window, entry.type, entry.capture, fn];
        const tracked = [...listeners].find(item => item.every((part, index) => part === key[index]));
        if (!tracked) {
          listeners.add(key);
          options?.signal?.addEventListener('abort', () => listeners.delete(key));
        }
        return addEventListener.call(this, type, fn, options);
      };
      target.removeEventListener = function(type, fn, options) {
        const entry = name(type, fn, options);
        for (const key of listeners)
          if (key[0] === (target === window) && key[1] === entry.type && key[2] === entry.capture && key[3] === fn) listeners.delete(key);
        return removeEventListener.call(this, type, fn, options);
      };
    }
    window.leaks = () => ({ observers: observers.size, timers: timers.size, listeners: listeners.size });
    window.GM_registerMenuCommand = window.GM_addStyle = () => {};
    window.GM_setValue = () => {};
    window.GM_getValue = (key, fallback) => key === 'yt/functionState_01' ? { isOpenCommentTable: false } : fallback;
  });
  await page.addInitScript({ path: path.join(__dirname, '..', 'main.user.js') });
  await page.goto('https://www.youtube.com/feed/subscriptions');
  await page.waitForLoadState('load');
  const baseline = await page.evaluate(() => window.leaks());
  const visit = path => page.evaluate(async next => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', next);
    document.dispatchEvent(new Event('yt-navigate-finish'));
    document.dispatchEvent(new Event('yt-page-data-updated'));
    document.querySelector('video').dispatchEvent(new Event('playing', { bubbles: true }));
    await new Promise(resolve => requestAnimationFrame(resolve));
  }, path);
  for (let cycle = 0; cycle < 12; cycle++) {
    for (const route of ['/watch?v=fixture', '/', '/shorts/short', '/live/fixture', '/clip/fixture'])
      await visit(route);
  }
  await visit('/feed/subscriptions');
  const settled = await page.evaluate(() => window.leaks());
  assert.deepEqual(errors, []);
  assert.deepEqual(settled, baseline);
});
