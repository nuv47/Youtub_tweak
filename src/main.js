import { createFramegen, createHome, createSummary } from './automation.js';
import { createPlayer } from './player.js';
import { applyTheme, loadSettings, openSettings } from './settings.js';
import { readRoute } from './watch.js';
import tabview from './vendor/tabview.js';
import tabStyles from './vendor/tabview.css';
import progress from './vendor/progress.css';
import playerStyles from './player.css';

function installLayout() {
  if (!document.documentElement) {
    const observer = new MutationObserver(() => {
      if (!document.documentElement) return;
      observer.disconnect();
      installLayout();
    });
    observer.observe(document, { childList: true });
    return;
  }
  const source = `(${tabview})();`;
  const textContent = typeof ADG_policyApi !== 'undefined' && ADG_policyApi.isSupported ?
    ADG_policyApi.createScript(source) : source;
  GM_addElement(document.head || document.documentElement, 'script', { textContent });
  GM_addStyle(tabStyles);
}

function markAds() {
  const selectors = [
    '#masthead-ad', 'ytd-rich-item-renderer.style-scope.ytd-rich-grid-row #content:has(.ytd-display-ad-renderer)',
    '.video-ads.ytp-ad-module', 'tp-yt-paper-dialog:has(yt-mealbar-promo-renderer)',
    'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
    '#related #player-ads', 'ytd-ad-slot-renderer', 'yt-mealbar-promo-renderer',
    'ytd-popup-container:has(a[href="/premium"])', 'ad-slot-renderer', 'ytm-companion-ad-renderer'
  ];
  const style = document.createElement('style');
  style.id = 'removeADHTMLElement_youtub';
  style.textContent = `${selectors.join(' *,')} *{text-decoration:line-through!important;text-decoration-thickness:2px!important}`;
  document.head.append(style);
}

function createPage(route, settings) {
  const watch = route.kind === 'watch';
  const shorts = route.kind === 'shorts';
  const framegen = (watch || shorts) && settings.framegen.enabled ? createFramegen(route, settings.framegen.delaySeconds) : null;
  const player = watch || route.kind === 'live' || route.kind === 'clip' ? createPlayer(route, settings, framegen) : null;
  const summary = watch ? createSummary(route) : null;
  const home = route.kind === 'home' && settings.home ? createHome() : null;
  let listeners;

  function input(event) {
    if (event.type === 'click') {
      summary?.click(event);
      framegen?.click(event);
    }
    player?.input(event);
  }
  function listen(target, names, fn, capture = true) {
    for (const type of names) target.addEventListener(type, fn, { capture, signal: listeners.signal });
  }
  function start() {
    if (listeners) return;
    listeners = new AbortController();
    if (player) {
      const speed = settings.features.isOpenSpeedControl;
      const events = speed ? ['loadedmetadata', 'loadeddata', 'canplay', 'play', 'playing', 'ratechange'] : ['loadedmetadata', 'playing'];
      if (watch) events.push('pause', 'ended');
      listen(document, events, player.media);
      if (watch || speed) {
        listen(window, ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointercancel', 'click'], input);
        listen(window, ['blur'], input, false);
      }
      if (speed) listen(window, ['input'], input);
      if (watch) listen(window, ['focusin', 'focusout'], input);
    }
    if (framegen) {
      listen(document, ['pause', 'ended', 'emptied'], framegen.stopped);
      if (shorts) {
        listen(document, ['playing'], framegen.update);
        listen(window, ['click'], input);
      }
    }
    if (home) listen(document, ['playing'], home.playing);
  }
  function update(event) {
    player?.sync(event);
    if (shorts) framegen?.update();
    if (document.body) home?.update();
  }
  function pause(pageHidden) {
    listeners?.abort();
    listeners = undefined;
    player?.pause(pageHidden);
    home?.pause();
    framegen?.pause();
    summary?.pause();
  }
  return {
    key: route.key, start, update, pause,
    ready() {
      player?.ready();
      home?.update();
      if (shorts) framegen?.update();
      if (document.readyState === 'complete') summary?.schedule();
    },
    loaded() { summary?.schedule(); },
    dispose() {
      pause();
      player?.dispose();
      home?.dispose();
    }
  };
}

function start() {
  const settings = loadSettings();
  let page;
  let ready = document.readyState !== 'loading';
  let suspended = false;
  function resume() {
    suspended = false;
    const route = readRoute();
    if (page?.key !== route.key) {
      page?.dispose();
      page = createPage(route, settings);
    }
    page.start();
    if (ready) page.ready();
  }
  function pause(event) {
    suspended = true;
    page.pause(event.type === 'pagehide');
  }
  function update(event) {
    if (suspended) return;
    if (page.key !== readRoute().key) resume();
    else page.update(event);
  }
  function setup() {
    ready = true;
    GM_registerMenuCommand('Setting', openSettings);
    if (settings.theme) applyTheme(settings.theme);
    if (settings.features.isOpenMarkOrRemoveAd) markAds();
    if (!suspended) page.ready();
  }
  document.addEventListener('yt-navigate-start', pause, true);
  document.addEventListener('yt-navigate-finish', resume, true);
  document.addEventListener('yt-page-data-updated', update, true);
  document.addEventListener('yt-player-updated', update, true);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  window.addEventListener('popstate', resume);
  window.addEventListener('load', () => { if (!suspended) page.loaded(); }, { once: true });
  GM_addStyle(playerStyles);
  if (settings.features.isOpenThemeProgressBar) GM_addStyle(progress);
  page = createPage(readRoute(), settings);
  page.start();
  if (ready) setup();
  else document.addEventListener('DOMContentLoaded', setup, { once: true });
  if (settings.features.isOpenCommentTable) installLayout();
}

start();
