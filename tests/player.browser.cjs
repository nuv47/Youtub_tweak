const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const path = require('node:path');
const { chromium } = require('playwright');

const userscript = path.join(__dirname, '..', 'main.user.js');
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const player = `<ytd-watch-flexy video-id="fixture"><div id="player-container-outer"><div class="html5-video-player" id="movie_player" tabindex="0">
  <video muted></video><div class="ytp-chrome-bottom"><div class="ytp-right-controls"></div></div>
</div></div></ytd-watch-flexy>`;
const style = '<style>#movie_player{position:relative;width:800px;height:400px}.ytp-chrome-bottom{position:absolute;bottom:0;left:0;width:100%;height:40px}.ytp-right-controls{position:absolute;bottom:0;right:40px;height:40px;display:flex}</style>';
const toolbox = '#toolBox_extension_codehemu_x';
const speed = '.SpeedControl_Extension_Btn_X';

async function fixture(t, { home = false, speedEnabled = true, clock = false, watchPlayer = player, savedSpeed, route, api, optionalControls = false } = {}) {
  const page = await browser.newPage({ acceptDownloads: true });
  if (clock)
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  t.after(() => page.close());
  await page.route('**/*', route => route.fulfill({
    contentType: 'text/html', body: `<!doctype html>${style}<body>${home ? '' : watchPlayer}</body>`
  }));
  await page.addInitScript(({enabled, savedSpeed, api, optionalControls}) => {
    window.speedWrites = [];
    window.gmSpeedWrites = [];
    window.apiWrites = [];
    const descriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'playbackRate');
    Object.defineProperty(HTMLMediaElement.prototype, 'playbackRate', {
      ...descriptor,
      set(value) {
        speedWrites.push([this.id, value]);
        if (api !== 'clamp') descriptor.set.call(this, value);
      }
    });
    if (api && api !== 'clamp') {
      document.addEventListener('DOMContentLoaded', () => {
        const player = document.querySelector('#movie_player');
        player.nativeRate = 1;
        player.getPlaybackRate = () => player.nativeRate;
        player.getAvailablePlaybackRates = () => {
          if (api === 'error') throw Error('unavailable');
          return [1, 1.5, 2];
        };
        player.setPlaybackRate = value => { apiWrites.push(value); player.nativeRate = value; };
      }, {once: true});
    }
    window.intervals = [];
    const interval = window.setInterval;
    window.setInterval = (fn, delay, ...args) => {
      window.intervals.push(delay);
      return interval(fn, delay, ...args);
    };
    window.GM_registerMenuCommand = () => {};
    window.GM_getValue = (key, fallback) => {
      if (key === 'yt/functionState_01') return { isOpenCommentTable: false, isOpenSpeedControl: enabled };
      if (key === 'yt/framegenAuto') return { enabled: optionalControls, delaySeconds: 0 };
      if (key === 'yt/blockHomeMiniplayer') return optionalControls;
      const saved = localStorage.getItem(key);
      return saved === null ? (key === 'yt/videoPlaySpeed' && savedSpeed !== undefined ? savedSpeed : fallback) : JSON.parse(saved);
    };
    window.GM_setValue = (key, value) => {
      if (key === 'yt/videoPlaySpeed') gmSpeedWrites.push(value);
      localStorage.setItem(key, JSON.stringify(value));
    };
    window.GM_addStyle = css => {
      const style = document.createElement('style');
      style.textContent = css;
      const add = () => (document.head || document.documentElement).appendChild(style);
      if (document.documentElement) add();
      else document.addEventListener('DOMContentLoaded', add, { once: true });
    };
  }, {enabled: speedEnabled, savedSpeed, api, optionalControls});
  await page.addInitScript({ path: userscript });
  await page.goto('https://www.youtube.com/' + (route ?? (home ? '' : 'watch?v=fixture')));
  if (clock)
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  return page;
}

test('home starts without polling, late and replaced player controls mount once', async t => {
  const page = await fixture(t, { home: true });
  assert.deepEqual(await page.evaluate(() => window.intervals), []);
  assert.equal(await page.locator('style[id^="removeADHTMLElement_"]').count(), 1);
  await page.evaluate(() => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', '/watch?v=fixture');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await page.locator('body').evaluate((body, html) => body.insertAdjacentHTML('beforeend', html), player);
  await page.locator(speed).waitFor();
  await page.locator('[data-speed="3.0"]').evaluate(option => option.click());
  await page.getByTitle('Loop', { exact: true }).evaluate(button => button.click());
  assert.deepEqual(await page.evaluate(() => [localStorage.length, document.querySelector('video').playbackRate]), [0, 1]);
  await page.locator(speed).hover();
  await page.locator('[data-speed="1.5"]').click();
  assert.equal(await page.locator('#youtube-extension-text-box').innerText(), '1.5×');
  await page.locator(toolbox).hover();
  await page.getByTitle('Loop', { exact: true }).click();
  await page.evaluate(() => {
    const fresh = document.createElement('video');
    document.querySelector('video').replaceWith(fresh);
    document.querySelector('.ytp-right-controls').replaceChildren();
    fresh.dispatchEvent(new Event('loadedmetadata'));
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  assert.equal(await page.locator(speed).innerText(), '1.5×');
  assert.equal(await page.locator(toolbox).count(), 1);
  assert.equal(await page.locator('#toolbox_extension_container').count(), 1);
  assert.equal(await page.locator('#SpeedControl_Extension_Speed-Options').count(), 1);
  assert.deepEqual(await page.locator('video').evaluate(v => [v.playbackRate, v.loop]), [1.5, true]);
  await page.locator('#youtube-extension-text-box').waitFor({ state: 'detached' });
});

test('a theater-mode reload mounts working controls on the full-bleed player', async t => {
  const theaterPlayer = player.replace('<ytd-watch-flexy ', '<ytd-watch-flexy theater full-bleed-player ')
    .replace('id="player-container-outer"', 'id="player-full-bleed-container"');
  const page = await fixture(t, { watchPlayer: theaterPlayer });
  assert.equal(await page.locator(speed).count(), 1);
  assert.equal(await page.locator(toolbox).count(), 1);
  await page.locator(speed).hover();
  await page.locator('[data-speed="1.5"]').click();
  await page.locator(toolbox).hover();
  await page.getByTitle('Loop', { exact: true }).click();
  await page.reload();
  assert.equal(await page.locator(speed).innerText(), '1.5×');
  assert.equal(await page.locator(toolbox).count(), 1);
  assert.deepEqual(await page.locator('video').evaluate(v => [v.playbackRate, v.loop]), [1.5, true]);
});

test('theme switch preserves other YouTube PREF settings and flags', async t => {
  const page = await fixture(t, { speedEnabled: false });
  assert.equal(await page.locator(speed).count(), 0);
  await page.evaluate(() => { document.cookie = 'PREF=hl=ko&f6=8002a&extra=a=b; domain=.youtube.com; path=/; secure'; });
  await page.locator(toolbox).hover();
  await Promise.all([page.waitForEvent('load'), page.getByTitle('Switch the theme').click()]);
  assert.equal((await page.context().cookies()).find(c => c.name === 'PREF').value, 'hl=ko&f6=42a&extra=a=b');
  await page.locator(toolbox).hover();
  await Promise.all([page.waitForEvent('load'), page.getByTitle('Switch the theme').click()]);
  assert.equal((await page.context().cookies()).find(c => c.name === 'PREF').value, 'hl=ko&f6=8002a&extra=a=b');
});

test('saved speed and loop follow the active watch player and leave home previews alone', async t => {
  const page = await fixture(t, { home: true });
  await page.evaluate(() => {
    localStorage.setItem('yt/videoPlaySpeed', '1.5');
    localStorage.setItem('py/videoLoop', 'true');
  });
  await page.reload();
  const states = await page.evaluate(html => {
    document.body.insertAdjacentHTML('beforeend', html);
    const preview = document.querySelector('ytd-watch-flexy');
    const notifyVideo = root => root.querySelector('video').dispatchEvent(new Event('loadedmetadata'));
    const snapshot = root => {
      const video = root.querySelector('video');
      return [video.playbackRate, video.loop, !!root.querySelector('.SpeedControl_Extension_Btn_X')];
    };
    notifyVideo(preview);
    document.dispatchEvent(new Event('yt-player-updated'));
    const home = snapshot(preview);
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', '/watch?v=next');
    document.body.insertAdjacentHTML('beforeend', html);
    const active = document.body.lastElementChild;
    active.setAttribute('video-id', 'next');
    document.dispatchEvent(new Event('yt-navigate-finish'));
    notifyVideo(preview);
    const previous = snapshot(preview);
    preview.hidden = true;
    notifyVideo(active);
    return { home, previous, active: snapshot(active) };
  }, player);
  assert.deepEqual(states, { home: [1, false, false], previous: [1, false, false], active: [1.5, true, true] });
});

test('tools mount when a cached watch player becomes current and still work on live and clip pages', async t => {
  const page = await fixture(t, { home: true });
  await page.evaluate(html => {
    document.body.insertAdjacentHTML('beforeend', html);
    document.querySelector('ytd-watch-flexy').hidden = true;
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', '/watch?v=next');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  }, player);
  assert.equal(await page.locator(toolbox).count(), 0);
  await page.locator('ytd-watch-flexy').evaluate(el => { el.hidden = false; });
  assert.equal(await page.locator(toolbox).count(), 0);
  await page.locator('ytd-watch-flexy').evaluate(el => el.setAttribute('video-id', 'next'));
  await page.locator(toolbox).waitFor();
  for (const route of ['/live/fixture', '/clip/fixture']) {
    await page.evaluate(({ route, html }) => {
      document.dispatchEvent(new Event('yt-navigate-start'));
      history.pushState({}, '', route);
      document.querySelector('ytd-watch-flexy').remove();
      document.body.insertAdjacentHTML('beforeend', html);
      document.dispatchEvent(new Event('yt-navigate-finish'));
    }, { route, html: player });
    assert.equal(await page.locator(toolbox).count(), 1);
    assert.equal(await page.locator(speed).count(), 1);
  }
});

async function playTestVideo(page) {
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const video = document.querySelector('video');
    video.srcObject = canvas.captureStream();
    canvas.getContext('2d').fillRect(0, 0, 32, 32);
    await video.play();
  });
}

test('controls hide after 1.5 idle seconds (50% of YouTube default) and remain available to keyboard focus', async t => {
  const page = await fixture(t, { clock: true });
  await playTestVideo(page);
  const host = page.locator('#movie_player');
  const controls = page.locator('.ytp-chrome-bottom');
  const isHidden = () => host.evaluate(el => el.hasAttribute('data-youtub-controls-hidden'));
  await page.evaluate(() => {
    const player = document.querySelector('#movie_player');
    window.originalPlayerParent = player.parentElement;
    document.body.append(player);
    document.querySelector('ytd-watch-flexy').setAttribute('video-id', '');
  });
  await page.mouse.move(100, 50);
  await page.clock.runFor(500);
  await page.evaluate(() => {
    originalPlayerParent.append(document.querySelector('#movie_player'));
    document.querySelector('#movie_player').focus();
    document.querySelector('ytd-watch-flexy').setAttribute('video-id', 'fixture');
    document.querySelector('ytd-watch-flexy').dispatchEvent(new Event('yt-navigate-finish'));
  });
  await page.clock.runFor(999);
  assert.equal(await isHidden(), false);
  assert.equal(await controls.evaluate(el => getComputedStyle(el).opacity), '1');
  await page.clock.runFor(1);
  assert.equal(await isHidden(), true);
  assert.equal(await controls.evaluate(el => getComputedStyle(el).pointerEvents), 'auto');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.ytp-chrome-bottom')).opacity === '0');
  await page.mouse.move(101, 50);
  assert.equal(await isHidden(), false);
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'native-control';
    button.textContent = 'Playback';
    document.querySelector('.ytp-right-controls').prepend(button);
    document.querySelector('#movie_player').focus();
  });
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'native-control');
  await page.clock.runFor(2000);
  assert.equal(await isHidden(), false);
  await page.evaluate(() => document.dispatchEvent(new Event('yt-navigate-start')));
  await page.clock.runFor(2000);
  assert.equal(await isHidden(), false);
});

test('controls remain visible for open menus and held pointer gestures', async t => {
  const page = await fixture(t, { clock: true });
  await playTestVideo(page);
  const host = page.locator('#movie_player');
  const isHidden = () => host.evaluate(el => el.hasAttribute('data-youtub-controls-hidden'));
  await page.evaluate(() => {
    const menu = document.createElement('div');
    menu.className = 'ytp-contextmenu';
    menu.textContent = 'Menu';
    document.body.append(menu);
  });
  await page.mouse.move(100, 50);
  await page.clock.runFor(2000);
  assert.equal(await isHidden(), false);
  await page.locator('.ytp-contextmenu').evaluate(menu => menu.style.display = 'none');
  const bottomBox = await page.locator('.ytp-chrome-bottom').boundingBox();
  await page.mouse.move(bottomBox.x + 100, bottomBox.y + bottomBox.height / 2);
  await page.mouse.down();
  await page.clock.runFor(2000);
  assert.equal(await isHidden(), false);
  await page.mouse.up();
  await page.clock.runFor(1500);
  assert.equal(await isHidden(), true);
});

test('pointer movement shares one idle timer and hides 1.5 seconds after the last move', async t => {
  const page = await fixture(t, { clock: true });
  await playTestVideo(page);
  await page.clock.runFor(1501);
  const host = page.locator('#movie_player');
  const isHidden = () => host.evaluate(el => el.hasAttribute('data-youtub-controls-hidden'));
  assert.equal(await isHidden(), true);
  await page.evaluate(() => {
    const schedule = window.setTimeout;
    window.idleTimers = 0;
    window.setTimeout = (fn, delay, ...args) => {
      if (delay === 1500) window.idleTimers++;
      return schedule(fn, delay, ...args);
    };
  });
  await page.mouse.move(100, 50);
  await page.clock.runFor(600);
  await page.mouse.move(150, 60, { steps: 24 });
  const timers = await page.evaluate(() => window.idleTimers);
  t.diagnostic(`idle timers scheduled for 25 pointer moves: ${timers}`);
  assert.equal(timers, 1);
  await page.clock.runFor(1499);
  assert.equal(await isHidden(), false);
  await page.clock.runFor(1);
  assert.equal(await isHidden(), true);
});

test('controls hide again after clicking away from a keyboard-focused control', async t => {
  const page = await fixture(t, { clock: true });
  await playTestVideo(page);
  await page.evaluate(() => {
    const inside = document.createElement('button');
    inside.id = 'last-control';
    document.querySelector('.ytp-right-controls').append(inside);
    const outside = document.createElement('button');
    outside.id = 'next-control';
    document.body.append(outside);
  });
  await page.keyboard.press('Tab');
  await page.locator('#last-control').focus();
  const host = page.locator('#movie_player');
  const isHidden = () => host.evaluate(el => el.hasAttribute('data-youtub-controls-hidden'));
  await page.clock.runFor(2000);
  assert.equal(await isHidden(), false);
  await page.locator('#next-control').click();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'next-control');
  await page.clock.runFor(1500);
  assert.equal(await isHidden(), true);
});

test('overridden player addEventListener still reveals controls on bottom hover and matches YouTube default', async t => {
  const page = await fixture(t, { clock: true });
  // Simulate YouTube overriding #movie_player.addEventListener/removeEventListener with its Player API.
  await page.evaluate(() => {
    const mp = document.querySelector('#movie_player');
    mp.addEventListener = () => {};
    mp.removeEventListener = () => {};
    const bar = document.querySelector('.ytp-chrome-bottom');
    const slider = document.createElement('div');
    slider.className = 'ytp-progress-bar';
    slider.tabIndex = 0;
    slider.style.cssText = 'position:absolute;left:0;top:0;width:200px;height:12px';
    bar.prepend(slider);
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', '/watch?v=overridden');
    document.querySelector('ytd-watch-flexy').setAttribute('video-id', 'overridden');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await playTestVideo(page);
  const host = page.locator('#movie_player');
  const isHidden = () => host.evaluate(el => el.hasAttribute('data-youtub-controls-hidden'));
  await page.clock.runFor(1501);
  assert.equal(await isHidden(), true);
  // Moving directly from outside onto the speed button reveals controls and opens its menu.
  const speedBox = await page.locator(speed).boundingBox();
  await page.mouse.move(speedBox.x + speedBox.width / 2, speedBox.y + speedBox.height / 2);
  assert.equal(await isHidden(), false);
  assert.equal(await page.locator('#SpeedControl_Extension_Speed-Options').isVisible(), true);
  // Controls stay visible indefinitely while hovering an interactive control.
  await page.clock.runFor(4000);
  assert.equal(await isHidden(), false);
  // Hovering the progress bar slider also keeps controls visible.
  const sliderBox = await page.locator('.ytp-progress-bar').boundingBox();
  await page.mouse.move(sliderBox.x + sliderBox.width / 2, sliderBox.y + sliderBox.height / 2);
  await page.clock.runFor(4000);
  assert.equal(await isHidden(), false);
  // Moving back onto the video area hides after 1.5s.
  await page.mouse.move(100, 100);
  await page.clock.runFor(1499);
  assert.equal(await isHidden(), false);
  await page.clock.runFor(1);
  assert.equal(await isHidden(), true);
  // Moving back into the player reveals, and leaving the player hides immediately.
  await page.mouse.move(120, 100);
  assert.equal(await isHidden(), false);
  const box = await host.boundingBox();
  await page.mouse.move(box.x + box.width + 20, box.y + 50);
  assert.equal(await isHidden(), true);
});

test('paused video keeps controls visible and resumes 1.5s autohide when playing', async t => {
  const page = await fixture(t, { clock: true });
  const host = page.locator('#movie_player');
  const isHidden = () => host.evaluate(el => el.hasAttribute('data-youtub-controls-hidden'));
  // Initially paused: controls stay visible.
  await page.clock.runFor(3000);
  assert.equal(await isHidden(), false);
  await playTestVideo(page);
  await page.clock.runFor(1499);
  assert.equal(await isHidden(), false);
  await page.clock.runFor(1);
  assert.equal(await isHidden(), true);
  // Pausing immediately reveals controls and keeps them visible.
  await page.locator('video').evaluate(v => v.pause());
  assert.equal(await isHidden(), false);
  await page.clock.runFor(3000);
  assert.equal(await isHidden(), false);
  // Resuming hides after 1.5s, and untrusted pause/ended events while visible cannot extend the deadline.
  await page.locator('video').evaluate(v => v.play());
  await page.clock.runFor(1400);
  await page.locator('video').evaluate(v => {
    v.dispatchEvent(new Event('pause', { bubbles: true }));
    v.dispatchEvent(new Event('ended', { bubbles: true }));
  });
  await page.clock.runFor(99);
  assert.equal(await isHidden(), false);
  await page.clock.runFor(1);
  assert.equal(await isHidden(), true);
  // Untrusted synthetic pause/ended events on an already-hidden playing video cannot reveal controls.
  await page.locator('video').evaluate(v => {
    v.dispatchEvent(new Event('pause', { bubbles: true }));
    v.dispatchEvent(new Event('ended', { bubbles: true }));
  });
  assert.equal(await isHidden(), true);
  // Silent replacement with a paused video reveals hidden controls immediately.
  await page.locator('#movie_player').evaluate(mp => {
    const replacement = document.createElement('video');
    replacement.muted = true;
    mp.querySelector('video').replaceWith(replacement);
  });
  assert.equal(await isHidden(), false);
});

test('rapid toolbar leave/re-entry, outside click, and timestamp navigation preserve hover and autohide', async t => {
  const page = await fixture(t, { clock: true });
  await playTestVideo(page);
  const host = page.locator('#movie_player');
  const isHidden = () => host.evaluate(el => el.hasAttribute('data-youtub-controls-hidden'));
  const box = await host.boundingBox();
  const speedBox = await page.locator(speed).boundingBox();
  // Hover speed button (opens .youtub-panel), leave player, then re-enter video within 150ms.
  await page.mouse.move(speedBox.x + speedBox.width / 2, speedBox.y + speedBox.height / 2);
  assert.equal(await page.locator('#SpeedControl_Extension_Speed-Options').isVisible(), true);
  await page.mouse.move(box.x + box.width + 20, box.y + box.height / 2);
  await page.clock.runFor(50);
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.clock.runFor(1499);
  assert.equal(await isHidden(), false);
  await page.clock.runFor(1);
  assert.equal(await isHidden(), true);
  // Clicking outside 110ms after leaving the speed button still honors the 150ms cleanup hide.
  await page.mouse.move(speedBox.x + speedBox.width / 2, speedBox.y + speedBox.height / 2);
  assert.equal(await page.locator('#SpeedControl_Extension_Speed-Options').isVisible(), true);
  await page.mouse.move(box.x + box.width + 20, box.y + box.height / 2);
  await page.clock.runFor(110);
  await page.mouse.click(box.x + box.width + 20, box.y + box.height / 2);
  await page.clock.runFor(40);
  assert.equal(await isHidden(), true);
  // Hovering an interactive control survives timestamp navigation without hiding.
  await page.mouse.move(speedBox.x + speedBox.width / 2, speedBox.y + speedBox.height / 2);
  await page.evaluate(() => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.replaceState({}, '', '/watch?v=fixture&t=30');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await page.clock.runFor(3000);
  assert.equal(await isHidden(), false);
  // Same-video timestamp navigation while pointer is on video surface still hides after 1.5s.
  await page.mouse.move(box.x + 120, box.y + 100);
  assert.equal(await isHidden(), false);
  await page.evaluate(() => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.replaceState({}, '', '/watch?v=fixture&t=45');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await page.clock.runFor(1499);
  assert.equal(await isHidden(), false);
  await page.clock.runFor(1);
  assert.equal(await isHidden(), true);
});

test('playback feedback shows the new state at quarter size, fades and honors reduced motion', async t => {
  const page = await fixture(t, { clock: true });
  await playTestVideo(page);
  await page.locator('video').click();
  const feedback = page.locator('.youtub-playback-feedback');
  assert.equal(await feedback.getAttribute('data-state'), 'pause');
  const pausePath = await feedback.locator('path').getAttribute('d');
  await feedback.evaluate(el => { el.getAnimations()[0].currentTime = 150; });
  const geometry = await feedback.evaluate(el => {
    const f = el.getBoundingClientRect();
    const p = el.parentElement.getBoundingClientRect();
    return { opacity: +getComputedStyle(el).opacity, width: f.width, shortSide: Math.min(p.width, p.height),
      offsetX: f.x + f.width / 2 - p.x - p.width / 2, offsetY: f.y + f.height / 2 - p.y - p.height / 2,
      pointerEvents: getComputedStyle(el).pointerEvents };
  });
  assert.ok(geometry.opacity > 0 && geometry.opacity < 1);
  assert.ok(geometry.width / geometry.shortSide > .2 && geometry.width / geometry.shortSide < .3);
  assert.ok(Math.abs(geometry.offsetX) < 1 && Math.abs(geometry.offsetY) < 1);
  assert.equal(geometry.pointerEvents, 'none');
  await feedback.evaluate(async el => {
    const animations = el.getAnimations();
    animations.forEach(animation => animation.finish());
    await Promise.all(animations.map(animation => animation.finished));
  });
  assert.equal(await feedback.evaluate(el => +getComputedStyle(el).opacity), 0);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelector('.youtub-playback-feedback')?.dataset.state === 'play');
  assert.notEqual(await feedback.locator('path').getAttribute('d'), pausePath);
  assert.equal(await feedback.count(), 1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('video').click();
  await feedback.evaluate(el => { el.getAnimations()[0].currentTime = 150; });
  assert.equal(await feedback.getAttribute('data-state'), 'pause');
  assert.equal(await feedback.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a), 1);
  await page.evaluate(() => document.querySelector('ytd-watch-flexy').dispatchEvent(new Event('yt-navigate-start')));
  assert.equal(await feedback.count(), 0);
});

test('video clicks and Space pause and resume even when native handlers do nothing', async t => {
  const page = await fixture(t);
  await playTestVideo(page);
  await page.locator('video').click();
  assert.equal(await page.locator('video').evaluate(v => v.paused), true);
  await page.keyboard.press('Space');
  assert.equal(await page.locator('video').evaluate(v => v.paused), false);
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  assert.equal(await page.locator('video').evaluate(v => v.paused), true);
  await page.locator('#movie_player').click({ position: { x: 790, y: 50 } });
  assert.equal(await page.locator('video').evaluate(v => v.paused), false);
  await page.evaluate(() => {
    history.pushState(null, '', '/');
    document.querySelector('ytd-watch-flexy').setAttribute('video-id', '');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await page.keyboard.press('Space');
  assert.equal(await page.locator('video').evaluate(v => v.paused), false);
});

test('playback input toggles once with native handlers and a Framegen canvas', async t => {
  const page = await fixture(t);
  await playTestVideo(page);
  await page.evaluate(() => {
    window.nativeToggles = 0;
    window.nativeDoubleClicks = 0;
    const video = document.querySelector('video');
    const nativeToggle = () => {
      nativeToggles++;
      if (video.paused) video.play(); else video.pause();
    };
    document.querySelector('#movie_player').addEventListener('click', nativeToggle);
    document.querySelector('#movie_player').addEventListener('dblclick', () => nativeDoubleClicks++);
    document.addEventListener('keydown', event => { if (event.key === ' ') nativeToggle(); });
    document.addEventListener('keyup', event => { if (event.key === ' ') nativeToggle(); });
    const canvas = document.createElement('canvas');
    canvas.id = 'framegen-output';
    canvas.style.cssText = 'position:absolute;inset:0;width:300px;height:150px;z-index:2';
    document.querySelector('video').after(canvas);
  });
  await page.locator('#framegen-output').click();
  assert.equal(await page.locator('video').evaluate(v => v.paused), true);
  await page.keyboard.press('Space');
  assert.equal(await page.locator('video').evaluate(v => v.paused), false);
  assert.equal(await page.evaluate(() => nativeToggles), 0);
  await page.locator('#framegen-output').dblclick();
  assert.equal(await page.locator('video').evaluate(v => v.paused), false);
  assert.equal(await page.evaluate(() => nativeDoubleClicks), 1);
});

for (const menuClass of ['ytp-contextmenu', 'ytp-settings-menu']) {
  test(`video click dismisses an open ${menuClass} without toggling playback`, async t => {
    const page = await fixture(t);
    await playTestVideo(page);
    await page.evaluate(className => {
      const menu = document.createElement('div');
      menu.className = `ytp-popup ${className}`;
      // YouTube's context menu lives under body and can still have aria-hidden=true while opening.
      menu.setAttribute('aria-hidden', 'true');
      menu.style.cssText = 'display:none;position:absolute;left:500px;top:10px;width:150px;height:80px';
      menu.textContent = 'Native menu';
      document.body.append(menu);
      const player = document.querySelector('#movie_player');
      player.addEventListener('contextmenu', event => {
        event.preventDefault();
        menu.style.display = 'block';
      });
      window.nativeDismissals = 0;
      document.addEventListener('click', () => {
        if (menu.style.display !== 'none') {
          nativeDismissals++;
          menu.style.display = 'none';
        }
      });
    }, menuClass);
    const video = page.locator('video');
    const menu = page.locator(`.${menuClass}`);
    for (const paused of [false, true]) {
      assert.equal(await video.evaluate(v => v.paused), paused);
      await video.click({ button: 'right' });
      assert.equal(await menu.isVisible(), true);
      await video.click();
      assert.equal(await menu.isVisible(), false);
      assert.equal(await video.evaluate(v => v.paused), paused);
      // A closed menu must not suppress the next ordinary playback click.
      await video.click();
      assert.equal(await video.evaluate(v => v.paused), !paused);
    }
    assert.equal(await page.evaluate(() => nativeDismissals), 2);
  });
}

test('playback shortcuts preserve typing, native buttons and synthetic clicks', async t => {
  const page = await fixture(t);
  await playTestVideo(page);
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'search';
    const editor = document.createElement('div');
    editor.id = 'comment';
    editor.contentEditable = 'true';
    const button = document.createElement('button');
    button.id = 'native-play';
    button.textContent = 'Native pause';
    button.onclick = () => document.querySelector('video').pause();
    document.body.append(input, editor);
    document.querySelector('.ytp-right-controls').append(button);
  });
  await page.locator('#search').fill('a');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#search').inputValue(), 'a ');
  await page.locator('#comment').fill('a');
  await page.keyboard.press('Space');
  assert.match(await page.locator('#comment').innerText(), /^a\s$/);
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'shadow-editor';
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(input);
    document.body.append(host);
  });
  await page.locator('#shadow-editor input').fill('a');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#shadow-editor input').inputValue(), 'a ');
  await page.locator('video').evaluate(v => v.click());
  assert.equal(await page.locator('video').evaluate(v => v.paused), false);
  await page.locator('#native-play').focus();
  await page.keyboard.press('Space');
  assert.equal(await page.locator('video').evaluate(v => v.paused), true);
});

test('screenshot downloads a PNG and releases its Blob URL', async t => {
  const page = await fixture(t);
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    const video = document.querySelector('video');
    video.srcObject = canvas.captureStream();
    ctx.fillRect(0, 0, 16, 16);
    await video.play();
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    window.urls = { created: [], revoked: [] };
    URL.createObjectURL = blob => {
      const url = create(blob);
      window.urls.created.push(url);
      return url;
    };
    URL.revokeObjectURL = url => { window.urls.revoked.push(url); revoke(url); };
  });
  await page.locator(toolbox).hover();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTitle('Screenshot').click()]);
  assert.match(download.suggestedFilename(), /screenshot\.png$/);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  assert.deepEqual([...Buffer.concat(chunks).subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  await page.waitForFunction(() => window.urls.revoked.length === 1);
  const urls = await page.evaluate(() => window.urls);
  assert.deepEqual(urls.revoked, urls.created);
});

// Three seconds of locally generated 16x16 VP8 video.
const finiteVideo = 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJdEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggElTbuMU6uEHFO7a1OsggJH7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjIuMTIuMTAzV0GNTGF2ZjYyLjEyLjEwM0SJiECncAAAAAAAFlSua8iuAQAAAAAAAD/XgQFzxYhCMq8PnjkshpyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhB3NZQDgkLCBELqBEJqBAlWwhFW5gQESVMNn/HNzoGPAgGfImkWjh0VOQ09ERVJEh41MYXZmNjIuMTIuMTAzc3PWY8CLY8WIQjKvD545LIZnyKFFo4dFTkNPREVSRIeUTGF2YzYyLjI4LjEwMyBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAzLjAwMDAwMDAwMAAfQ7Z1QJvngQCjo4EAAIAQAgCdASoQABAAAEcIhYWIhYSIAgIADA1gAP7/q1CAo5WBAfQAsQEABRCsABgAGFgv9AAIAACjlYED6ACxAQAFEKwAGAAYWC/0AAgAAKOVgQXcALEBAAUQrAAYABhYL/QACAAAo5WBB9AAsQEABRCsABgAGFgv9AAIAACjlYEJxACxAQAFEKwAGAAYWC/0AAgAABxTu2uRu4+zgQC3iveBAfGCAabwgQM=';

for (const theater of [false, true]) {
  test('saved speed precedes first playing and restores two late resets, theater=' + theater, async t => {
    const watchPlayer = theater ? player.replace('video-id=', 'theater full-bleed-player video-id=')
      .replace('player-container-outer', 'player-full-bleed-container') : player;
    const page = await fixture(t, { watchPlayer, savedSpeed: 1.5 });
    const first = await page.locator('video').evaluate(async (v, src) => {
      v.src = src;
      const started = new Promise(resolve => v.addEventListener('playing', () =>
        resolve([v.playbackRate, Number.isFinite(v.duration), v.videoWidth]), {once: true}));
      await v.play();
      return started;
    }, finiteVideo);
    assert.deepEqual(first, [1.5, true, 16]);
    for (const delay of [0, 250]) {
      await page.waitForTimeout(delay);
      await page.locator('video').evaluate(v => { v.playbackRate = 1; });
      await page.waitForFunction(() => document.querySelector('video').playbackRate === 1.5);
    }
    assert.equal(await page.locator(speed).innerText(), '1.5×');
    assert.equal(await page.locator('.SpeedControl_Extension_Speed-Option-Item-Active').getAttribute('data-speed'), '1.5');
    assert.ok(await page.locator('video').evaluate(v => v.currentTime > 0));
    await page.locator('video').evaluate(v => { v.playbackRate = 1; });
    await page.waitForFunction(() => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === '1×');
    assert.deepEqual(await page.evaluate(() => gmSpeedWrites), []);
  });
}

test('autoplay reuses controls and initializes an already-ready replacement before controls return', async t => {
  const page = await fixture(t, { savedSpeed: 1.5 });
  const state = await page.evaluate(() => {
    const owner = document.querySelector('ytd-watch-flexy');
    const v = owner.querySelector('video');
    const controls = owner.querySelector('.ytp-right-controls');
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', '/watch?v=B');
    v.playbackRate = 1;
    owner.setAttribute('video-id', 'B');
    document.dispatchEvent(new Event('yt-navigate-finish'));
    const reuse = v.playbackRate;
    const fresh = document.createElement('video');
    fresh.dispatchEvent(new Event('loadedmetadata'));
    controls.remove();
    v.replaceWith(fresh);
    document.dispatchEvent(new Event('yt-page-data-updated'));
    const beforeControls = fresh.playbackRate;
    document.querySelector('#movie_player').append(controls);
    document.dispatchEvent(new Event('yt-player-updated'));
    return [reuse, beforeControls, document.querySelectorAll('.SpeedControl_Extension_Btn_X').length, gmSpeedWrites];
  });
  assert.deepEqual(state, [1.5, 1.5, 1, []]);
});

test('reused controls follow a silent media replacement after autoplay and its late reset', async t => {
  const page = await fixture(t, { savedSpeed: 1.5, clock: true });
  await page.clock.runFor(1500);
  const result = await page.evaluate(async () => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState(null, '', '/watch?v=second');
    const owner = document.querySelector('ytd-watch-flexy');
    owner.setAttribute('video-id', 'second');
    document.dispatchEvent(new Event('yt-navigate-finish'));
    await Promise.resolve();
    const video = document.createElement('video');
    owner.querySelector('video').replaceWith(video);
    await Promise.resolve();
    const initial = video.playbackRate;
    video.playbackRate = 1;
    video.dispatchEvent(new Event('ratechange'));
    return [initial, video.playbackRate, gmSpeedWrites];
  });
  assert.deepEqual(result, [1.5, 1.5, []]);
  assert.equal(await page.locator(speed).innerText(), '1.5×');
});

test('theater restores the toolbox and speed controls when YouTube silently rebuilds the bottom bar', async t => {
  const page = await fixture(t, { savedSpeed: 1.5 });
  await page.evaluate(() => {
    const owner = document.querySelector('ytd-watch-flexy');
    owner.setAttribute('theater', '');
    owner.setAttribute('full-bleed-player', '');
    const container = document.createElement('div');
    container.id = 'player-full-bleed-container';
    owner.append(container);
    container.append(owner.querySelector('#movie_player'));
  });
  await page.locator('.ytp-chrome-bottom').evaluate(bar => {
    const replacement = bar.cloneNode(true);
    replacement.firstElementChild.replaceChildren();
    bar.replaceWith(replacement);
  });
  assert.equal(await page.locator(toolbox).count(), 1);
  assert.equal(await page.locator(speed).count(), 1);
  await page.locator(speed).hover();
  await page.locator('[data-speed="2.0"]').click();
  assert.deepEqual(await page.locator('video').evaluate(v => [v.playbackRate, gmSpeedWrites]), [2, [2]]);
});

test('the label follows actual speed in both directions after startup protection expires', async t => {
  const page = await fixture(t, { savedSpeed: 1.5, clock: true });
  await page.locator('video').evaluate(v => v.dispatchEvent(new Event('playing')));
  await page.clock.runFor(1500);
  for (const rate of [1, 1.5]) {
    await page.locator('video').evaluate((v, rate) => {
      v.playbackRate = rate;
      v.dispatchEvent(new Event('ratechange'));
    }, rate);
    assert.equal(await page.locator(speed).innerText(), rate + '×');
  }
  assert.deepEqual(await page.evaluate(() => gmSpeedWrites), []);
});

test('ad transitions exclude same and replacement media until both ad flags clear', async t => {
  const page = await fixture(t, { savedSpeed: 1.5 });
  for (const replace of [false, true]) {
    await page.evaluate(replace => {
      const host = document.querySelector('#movie_player');
      host.classList.add('ad-interrupting', 'ad-showing');
      let v = host.querySelector('video');
      if (replace) { const fresh = document.createElement('video'); v.replaceWith(fresh); v = fresh; }
      v.playbackRate = 1;
      speedWrites.length = 0;
      for (const type of ['loadedmetadata', 'play', 'playing', 'ratechange']) v.dispatchEvent(new Event(type));
      document.dispatchEvent(new Event('yt-player-updated'));
      host.classList.remove('ad-showing');
    }, replace);
    await page.locator(speed).hover();
    await page.locator('[data-speed="2.0"]').click();
    assert.deepEqual(await page.evaluate(() => [speedWrites, gmSpeedWrites]), [[], []]);
    await page.locator('#movie_player').evaluate(host => host.classList.remove('ad-interrupting'));
    await page.waitForFunction(() => document.querySelector('video').playbackRate === 1.5);
  }
  await page.evaluate(() => {
    const host = document.querySelector('#movie_player');
    host.classList.add('ad-showing');
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', '/shorts/next');
    host.classList.remove('ad-showing');
    host.querySelector('video').playbackRate = 1;
    speedWrites.length = 0;
    document.dispatchEvent(new Event('yt-navigate-finish'));
    host.querySelector('video').dispatchEvent(new Event('playing'));
  });
  assert.deepEqual(await page.evaluate(() => [speedWrites, gmSpeedWrites]), [[], []]);
});

test('native support, custom rates, throwing API and invalid storage respect actual media', async t => {
  for (const [savedSpeed, api, expected, calls] of [[1.5, 'native', 1.5, [1.5]], [3, 'native', 3, []],
      [1.5, 'error', 1.5, []], [1.25, undefined, 1.25, []], [99, 'native', 1, []]]) {
    const page = await fixture(t, { savedSpeed, api });
    assert.deepEqual(await page.evaluate(() => [document.querySelector('video').playbackRate, apiWrites, gmSpeedWrites]),
      [expected, calls, []]);
    assert.equal(await page.locator(speed).innerText(), expected + '×');
  }
});

test('trusted native and script selections survive timestamp navigation and rebuffering', async t => {
  const page = await fixture(t, { savedSpeed: 1.5 });
  await page.evaluate(() => {
    const host = document.querySelector('#movie_player');
    host.insertAdjacentHTML('beforeend', '<div class="ytp-settings-menu"><div class="ytp-panel-menu ytp-playbackrate-menu"><button role="menuitemradio">Normal</button></div></div>');
    host.querySelector('[role=menuitemradio]').onclick = () => { host.querySelector('video').playbackRate = 1; };
    document.addEventListener('keydown', e => { if (e.key === '>') host.querySelector('video').playbackRate = 1.25; });
    host.querySelector('video').dispatchEvent(new Event('playing'));
  });
  await page.getByRole('menuitemradio').click();
  await page.waitForFunction(() => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === '1×');
  await page.keyboard.press('>');
  await page.waitForFunction(() => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === '1.25×');
  await page.evaluate(() => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.replaceState({}, '', '/watch?v=fixture&t=3');
    document.dispatchEvent(new Event('yt-navigate-finish'));
    const v = document.querySelector('video');
    for (const type of ['pause','canplay','play','playing']) v.dispatchEvent(new Event(type));
  });
  assert.deepEqual(await page.evaluate(() => [document.querySelector('video').playbackRate, gmSpeedWrites]), [1.25, []]);
  for (const [option, value] of [['2.0', 2], ['1.0', 1]]) {
    await page.locator(speed).hover();
    await page.locator('[data-speed="' + option + '"]').click();
    const count = await page.evaluate(() => speedWrites.length);
    await page.locator('video').evaluate(v => {
      for (let i = 0; i < 5; i++) v.dispatchEvent(new Event('ratechange'));
    });
    assert.equal(await page.evaluate(() => speedWrites.length), count);
    assert.equal(await page.locator(speed).innerText(), value + '×');
  }
  assert.deepEqual(await page.evaluate(() => gmSpeedWrites), [2, 1]);
});

test('speed writes exclude previews, cached players, miniplayer, Shorts and disabled settings', async t => {
  for (const opts of [{route: ''}, {route: 'shorts/fixture'}, {speedEnabled: false},
    {watchPlayer: '<ytd-video-preview>' + player + '</ytd-video-preview>'},
    {watchPlayer: '<ytd-miniplayer>' + player + '</ytd-miniplayer>'}, {watchPlayer: player.replace('video-id=', 'hidden video-id=')},
    {watchPlayer: player.replace('video-id=', 'style="display:none" video-id=')},
    {watchPlayer: player.replace('<video muted>', '<video style="visibility:hidden" muted>')},
    {watchPlayer: player.replace('html5-video-player', 'html5-video-player ytp-player-minimized')}]) {
    const page = await fixture(t, { savedSpeed: 1.5, ...opts });
    await page.locator('video').evaluate(v => {
      for (const type of ['loadedmetadata','play','playing','ratechange']) v.dispatchEvent(new Event(type));
    });
    assert.deepEqual(await page.evaluate(() => [speedWrites, gmSpeedWrites]), [[], []]);
  }
  for (const route of ['live/fixture','clip/fixture']) {
    const page = await fixture(t, { route, watchPlayer: player.replace('id="movie_player"', ''), savedSpeed: 1.5 });
    assert.equal(await page.locator('video').evaluate(v => v.playbackRate), 1.5);
  }
  const page = await fixture(t, { route: 'live/fixture', api: 'clamp', savedSpeed: 1.5 });
  assert.ok(await page.locator('video').evaluate(v => {
    for (let i = 0; i < 40; i++) for (const type of ['playing','ratechange']) v.dispatchEvent(new Event(type));
    return v.playbackRate === 1 && speedWrites.length >= 1 && speedWrites.length <= 3 && !gmSpeedWrites.length;
  }));
  assert.equal(await page.locator(speed).innerText(), '1×');
});

test('startup rate protection expires without polling and stays closed on later playing events', async t => {
  const page = await fixture(t, { savedSpeed: 1.5, clock: true });
  await page.locator('video').evaluate(v => v.dispatchEvent(new Event('playing')));
  await page.clock.runFor(1500);
  await page.locator('video').evaluate(v => {
    v.playbackRate = 1;
    for (const e of ['ratechange', 'canplay', 'play', 'playing']) v.dispatchEvent(new Event(e));
    document.dispatchEvent(new Event('yt-player-updated'));
  });
  assert.deepEqual(await page.evaluate(() => [document.querySelector('video').playbackRate,
    document.querySelector('.SpeedControl_Extension_Btn_X').textContent, gmSpeedWrites]), [1, '1×', []]);
});

test('late owner identity and late controls restore the new video without revisiting the cached one', async t => {
  const page = await fixture(t, { savedSpeed: 1.5 });
  await page.evaluate(html => {
    const old = document.querySelector('video');
    old.id = 'old';
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.pushState({}, '', '/watch?v=B');
    document.body.insertAdjacentHTML('beforeend', html.replace('video-id="fixture"', 'video-id=""')
      .replace('<video muted>', '<video id="new" muted>').replace('ytp-right-controls', 'pending-controls'));
    speedWrites.length = 0;
    document.dispatchEvent(new Event('yt-navigate-finish'));
    old.dispatchEvent(new Event('playing'));
    document.querySelector('#new').dispatchEvent(new Event('playing'));
  }, player);
  assert.deepEqual(await page.evaluate(() => speedWrites), []);
  await page.locator('ytd-watch-flexy').last().evaluate(el => el.setAttribute('video-id', 'B'));
  await page.waitForFunction(() => document.querySelector('#new').playbackRate === 1.5);
  await page.locator('.pending-controls').evaluate(el => el.className = 'ytp-right-controls');
  await page.locator('ytd-watch-flexy').last().locator(speed).waitFor();
  assert.deepEqual(await page.evaluate(() => [speedWrites, gmSpeedWrites]), [[['new', 1.5]], []]);
});

test('an optional Framegen control appearing after playback starts is handled once', async t => {
  const page = await fixture(t, { optionalControls: true });
  await playTestVideo(page);
  await page.evaluate(() => {
    window.framegenClicks = 0;
    const root = document.createElement('div');
    root.className = 'fc-controls-root';
    root.innerHTML = '<button disabled aria-label="Toggle Framegen" aria-pressed="false" class="fc-side">FG</button>';
    root.firstChild.onclick = () => framegenClicks++;
    document.querySelector('#movie_player').append(root);
  });
  await page.locator('.fc-side').evaluate(el => { el.disabled = false; });
  await page.waitForFunction(() => framegenClicks === 1, undefined, {timeout: 3000});
  await page.locator('video').evaluate(v => v.dispatchEvent(new Event('playing')));
  assert.equal(await page.evaluate(() => framegenClicks), 1);
});

for (const nested of [false, true]) {
  const name = 'home discovers a late minimized player and closes it when the button arrives';
  test(nested ? name + ' inside an existing wrapper' : name, async t => {
    const page = await fixture(t, { home: true, optionalControls: true });
    await page.evaluate(nested => {
      window.closedMini = 0;
      const p = document.createElement('div');
      p.id = 'movie_player';
      p.className = 'ytp-player-minimized';
      if (nested) p.append(document.createElement('section'));
      document.body.append(p);
    }, nested);
    await page.locator(nested ? '#movie_player section' : '#movie_player').evaluate(p => {
      const button = document.createElement('button');
      button.className = 'ytp-miniplayer-close-button';
      button.onclick = () => closedMini++;
      p.append(button);
    });
    assert.equal(await page.evaluate(() => closedMini), 1);
  });
}

test('document-start autoplay has saved speed on the first playing before DOMContentLoaded', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route('**/gate.js', async route => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.fulfill({contentType: 'application/javascript', body: ''});
  });
  await page.route('**/watch?*', route => route.fulfill({contentType: 'text/html',
    body: '<!doctype html><head><script defer src="/gate.js"></script></head><body>' +
      player.replace('<video muted>', '<video muted autoplay src="' + finiteVideo + '">') + '</body>'}));
  await page.addInitScript(() => {
    window.GM_getValue = (key, fallback) => key === 'yt/videoPlaySpeed' ? 1.5 :
      key === 'yt/functionState_01' ? {isOpenCommentTable: false} : fallback;
    window.GM_registerMenuCommand = window.GM_addStyle = () => {};
    let loaded = false;
    document.addEventListener('DOMContentLoaded', () => { loaded = true; });
    document.addEventListener('playing', event => {
      window.firstPlaying = [loaded, event.target.playbackRate, event.target.videoWidth,
        !!document.querySelector('.SpeedControl_Extension_Btn_X')];
    }, {capture: true, once: true});
  });
  await page.addInitScript({path: userscript});
  await page.goto('https://www.youtube.com/watch?v=fixture');
  assert.deepEqual(await page.evaluate(() => firstPlaying), [false, 1.5, 16, false]);
  assert.equal(await page.locator(speed).count(), 1);
});

for (const route of ['live/B', 'clip/clipID']) {
  test('multiple rendered players require owner evidence on ' + route, async t => {
    const watchPlayer = ['A', 'B'].map(id => player.replace('video-id="fixture"', 'video-id="' + id + '"')).join('');
    const page = await fixture(t, {watchPlayer, route, savedSpeed: 1.5});
    const rates = () => page.locator('video').evaluateAll(items => items.map(v => v.playbackRate));
    if (route.startsWith('clip')) {
      assert.deepEqual(await rates(), [1, 1]);
      await page.locator('ytd-watch-flexy').last().evaluate(owner => {
        owner.classList.add('iron-selected');
        document.dispatchEvent(new Event('yt-player-updated'));
      });
    }
    assert.deepEqual(await rates(), [1, 1.5]);
  });
}

test('nested inline preview and nested player leave speed to the main media', async t => {
  const watchPlayer = player.replace('<video muted>', '<ytd-inline-preview-player-renderer><video></video></ytd-inline-preview-player-renderer>' +
    '<div class="html5-video-player"><video></video></div><video muted>');
  const page = await fixture(t, {watchPlayer, savedSpeed: 1.5});
  assert.deepEqual(await page.locator('video').evaluateAll(items => items.map(v => v.playbackRate)), [1, 1, 1.5]);
});

for (const gesture of ['pointer', 'key']) {
  test('temporary native 2x during a ' + gesture + ' hold survives readiness events', async t => {
    const page = await fixture(t, {savedSpeed: 1.5});
    const video = page.locator('video');
    await video.evaluate(v => v.dispatchEvent(new Event('playing')));
    if (gesture === 'pointer') { await video.hover(); await page.mouse.down(); }
    else await page.keyboard.down('ArrowRight');
    const held = await video.evaluate(v => {
      v.playbackRate = 2;
      v.dispatchEvent(new Event('ratechange'));
      document.dispatchEvent(new Event('yt-player-updated'));
      return [v.playbackRate, gmSpeedWrites];
    });
    assert.deepEqual(held, [2, []]);
    if (gesture === 'pointer') await page.mouse.up();
    else await page.keyboard.up('ArrowRight');
    await video.evaluate(v => { v.playbackRate = 1.5; });
    assert.deepEqual(await page.evaluate(() => gmSpeedWrites), []);
  });
}

test('localized native radio selection is accepted on its immediate rate change', async t => {
  const page = await fixture(t, {savedSpeed: 1.5});
  await page.locator('#movie_player').evaluate(host => {
    host.insertAdjacentHTML('beforeend', '<div class="ytp-settings-menu"><div class="ytp-panel-menu ytp-playbackrate-menu"><button role="menuitemradio">Standard</button></div></div>');
    host.querySelector('[role=menuitemradio]').onclick = () => { host.querySelector('video').playbackRate = 1; };
  });
  await page.getByRole('menuitemradio').click();
  await page.waitForFunction(() => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === '1×');
  assert.deepEqual(await page.locator('video').evaluate(v => [v.playbackRate, gmSpeedWrites]), [1, []]);
});

test('standalone native keyboard speed choice survives timestamp navigation', async t => {
  const page = await fixture(t, {savedSpeed: 1.5});
  await page.evaluate(() => document.addEventListener('keydown', e => {
    if (e.key === '>') document.querySelector('video').playbackRate = 1.75;
  }));
  await page.keyboard.press('>');
  await page.waitForFunction(() => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === '1.75×');
  await page.evaluate(() => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.replaceState({}, '', '/watch?v=fixture&t=4');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  assert.deepEqual(await page.locator('video').evaluate(v => [v.playbackRate, gmSpeedWrites]), [1.75, []]);
});

test('timestamp navigation preserves expired protection on the current media', async t => {
  const page = await fixture(t, {savedSpeed: 1.5, clock: true});
  await page.locator('video').evaluate(v => v.dispatchEvent(new Event('playing')));
  await page.clock.runFor(1500);
  assert.deepEqual(await page.locator('video').evaluate(v => {
    v.playbackRate = 2;
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.replaceState({}, '', '/watch?v=fixture&t=42');
    document.dispatchEvent(new Event('yt-navigate-finish'));
    for (const type of ['ratechange', 'canplay', 'playing']) v.dispatchEvent(new Event(type));
    return [v.playbackRate, gmSpeedWrites];
  }), [2, []]);
});

for (const manual of [false, true]) {
  test('silent ready video replacement at ad exit preserves ' + (manual ? 'manual' : 'saved') + ' speed', async t => {
    const page = await fixture(t, {savedSpeed: 1.5});
    if (manual) {
      await page.evaluate(() => document.addEventListener('keydown', e => {
        if (e.key === '>') document.querySelector('video').playbackRate = 1.75;
      }));
      await page.keyboard.press('>');
      await page.waitForFunction(() => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === '1.75×');
    }
    await page.locator('#movie_player').evaluate(host => host.classList.add('ad-showing'));
    const ready = await page.locator('#movie_player').evaluate(async (host, src) => {
      const next = document.createElement('video');
      const metadata = new Promise(resolve => next.addEventListener('loadedmetadata', resolve, {once: true}));
      next.src = src;
      await metadata;
      host.querySelector('video').replaceWith(next);
      const before = [next.readyState, next.playbackRate];
      host.classList.remove('ad-showing');
      return before;
    }, finiteVideo);
    assert.ok(ready[0] >= 1);
    assert.equal(ready[1], 1);
    assert.deepEqual(await page.locator('video').evaluate(v => [v.playbackRate, gmSpeedWrites]), [manual ? 1.75 : 1.5, []]);
  });
}

test('a same-batch ad boundary reinitializes an expired media window', async t => {
  const page = await fixture(t, {savedSpeed: 1.5, clock: true});
  await page.locator('video').evaluate(v => v.dispatchEvent(new Event('playing')));
  await page.clock.runFor(1500);
  await page.locator('#movie_player').evaluate(host => {
    host.classList.add('ad-interrupting');
    host.querySelector('video').playbackRate = 1;
    host.classList.remove('ad-interrupting');
  });
  assert.equal(await page.locator('video').evaluate(v => v.playbackRate), 1.5);
});

test('late native readiness synchronizes an unchanged setter once', async t => {
  const page = await fixture(t, {savedSpeed: 1.5, api: 'error'});
  assert.deepEqual(await page.evaluate(() => apiWrites), []);
  assert.deepEqual(await page.locator('#movie_player').evaluate(host => {
    host.getAvailablePlaybackRates = () => [1, 1.5];
    for (let i = 0; i < 3; i++) document.dispatchEvent(new Event('yt-player-updated'));
    return [host.getPlaybackRate(), host.querySelector('video').playbackRate, apiWrites];
  }), [1.5, 1.5, [1.5]]);
});

test('playing can mount controls after discovery expires', async t => {
  const page = await fixture(t, {clock: true, watchPlayer: player.replace('ytp-right-controls', 'pending-controls')});
  await page.clock.runFor(12000);
  await page.locator('.pending-controls').evaluate(el => {
    el.className = 'ytp-right-controls';
    document.querySelector('video').dispatchEvent(new Event('playing'));
  });
  assert.equal(await page.locator(speed).count(), 1);
});

test('persisted pageshow resumes speed checks with the same expired window and toolbar', async t => {
  const page = await fixture(t, {savedSpeed: 1.5, clock: true});
  await page.locator('video').evaluate(v => v.dispatchEvent(new Event('playing')));
  await page.clock.runFor(1500);
  const result = await page.locator('video').evaluate(v => {
    const button = document.querySelector('.SpeedControl_Extension_Btn_X');
    window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true}));
    v.playbackRate = 2;
    v.dispatchEvent(new Event('playing'));
    const away = v.playbackRate;
    window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));
    return [away, v.playbackRate, button === document.querySelector('.SpeedControl_Extension_Btn_X'), button.textContent, gmSpeedWrites];
  });
  assert.deepEqual(result, [2, 2, true, '2×', []]);
});

test('clip selection moves before player notification and the stale media event cannot write back', async t => {
  const watchPlayer = ['A', 'B'].map(id => player.replace('video-id="fixture"', (id === 'A' ? 'class="iron-selected" ' : '') + 'video-id="' + id + '"')
    .replace('<video muted>', '<video muted id="' + id + '">')).join('');
  const page = await fixture(t, {route: 'clip/C', watchPlayer, savedSpeed: 1.5});
  assert.deepEqual(await page.evaluate(() => speedWrites), [['A', 1.5]]);
  const result = await page.evaluate(() => {
    const [a, b] = document.querySelectorAll('ytd-watch-flexy');
    a.classList.remove('iron-selected');
    b.classList.add('iron-selected');
    const old = a.querySelector('video');
    old.playbackRate = 1;
    speedWrites.length = 0;
    old.dispatchEvent(new Event('ratechange'));
    const staleRate = old.playbackRate;
    document.dispatchEvent(new Event('yt-player-updated'));
    return [staleRate, old.playbackRate, b.querySelector('video').playbackRate, speedWrites, gmSpeedWrites];
  });
  assert.deepEqual(result, [1, 1, 1.5, [['B', 1.5]], []]);
});

test('quality selection preserves saved speed through an ad while Standard in a speed panel selects 1x', async t => {
  const page = await fixture(t, {savedSpeed: 1.5, clock: true});
  const host = page.locator('#movie_player');
  await host.evaluate(h => {
    h.insertAdjacentHTML('beforeend', '<div class="ytp-settings-menu"><div class="ytp-panel-menu">' +
      '<button role="menuitemradio">720p</button><button role="menuitemradio">1080p</button><button role="menuitemradio">Auto</button></div></div>');
    const video = h.querySelector('video');
    h.querySelector('.ytp-panel-menu').addEventListener('click', event => {
      if (event.target.getAttribute('role') !== 'menuitemradio') return;
      video.playbackRate = 1;
      video.dispatchEvent(new Event('ratechange'));
    });
    video.dispatchEvent(new Event('playing'));
  });
  await page.getByRole('menuitemradio', {name:'720p'}).click();
  assert.equal(await host.locator('video').evaluate(v => v.playbackRate), 1.5);
  const adBreak = async () => {
    await host.evaluate(h => h.classList.add('ad-showing'));
    await host.evaluate(h => {
      h.querySelector('video').playbackRate = 2;
      h.classList.remove('ad-showing');
    });
  };
  await adBreak();
  assert.equal(await host.locator('video').evaluate(v => v.playbackRate), 1.5);
  const panel = host.locator('.ytp-panel-menu');
  await panel.evaluate(el => {
    el.innerHTML = '<input type="range" min="0" max="1" step="0.01" value="0.5">';
    el.firstChild.oninput = () => { document.querySelector('video').playbackRate = 1; };
  });
  await panel.locator('input').focus();
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => document.querySelector('video').playbackRate === 1.5);
  await panel.evaluate(el => {
    el.innerHTML = '<input type="range" min="0.25" max="4" step="0.25" value="1.5">';
    el.firstChild.oninput = event => { document.querySelector('video').playbackRate = Number(event.target.value); };
  });
  await panel.locator('input').focus();
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === '1.75×');
  await adBreak();
  assert.equal(await host.locator('video').evaluate(v => v.playbackRate), 1.75);
  const slider = panel.locator('input');
  await slider.click({position: {x: 110, y: 6}});
  const chosen = Number(await slider.inputValue());
  assert.notEqual(chosen, 1.75);
  await page.waitForFunction(rate => document.querySelector('.SpeedControl_Extension_Btn_X').textContent === rate + '×', chosen);
  await adBreak();
  assert.equal(await host.locator('video').evaluate(v => v.playbackRate), chosen);
  await host.locator('.ytp-panel-menu').evaluate(panel => {
    panel.replaceChildren(...['0.5', 'Standard', '1.5', '2'].map(label => {
      const option = document.createElement('button');
      option.setAttribute('role', 'menuitemradio');
      option.textContent = label;
      return option;
    }));
  });
  await page.getByRole('menuitemradio', {name:'Standard'}).click();
  assert.equal(await host.locator('video').evaluate(v => v.playbackRate), 1);
  await adBreak();
  assert.deepEqual(await host.locator('video').evaluate(v => [v.playbackRate, gmSpeedWrites]), [1, []]);
});

test('reused player reveals controls for a new content ID and retains idle state on timestamp changes', async t => {
  const page = await fixture(t, {clock:true});
  await playTestVideo(page);
  const host = page.locator('#movie_player');
  const hidden = () => host.evaluate(h => h.hasAttribute('data-youtub-controls-hidden'));
  const navigate = (url, id) => page.evaluate(([url,id]) => {
    document.dispatchEvent(new Event('yt-navigate-start'));
    history.replaceState({}, '', url);
    document.querySelector('ytd-watch-flexy').setAttribute('video-id', id);
    document.dispatchEvent(new Event('yt-navigate-finish'));
  }, [url,id]);
  await page.clock.runFor(1501);
  assert.equal(await hidden(), true);
  await navigate('/watch?v=fixture&t=30', 'fixture');
  assert.equal(await hidden(), true);
  await navigate('/watch?v=next', 'next');
  assert.equal(await hidden(), false);
  await page.clock.runFor(1499);
  assert.equal(await hidden(), false);
  await page.clock.runFor(1);
  assert.equal(await hidden(), true);
});
