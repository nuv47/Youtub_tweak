import { createInteraction } from './interaction.js';
import { createRateSession } from './rate.js';
import { keys } from './settings.js';
import { createToolbar } from './toolbar.js';
import { ads, excluded, findControls, findWatchPage, playerSelector, rendered, resolvePlayer } from './watch.js';

const overrides = new Map();
const wasAd = record => /(?:^|\s)ad-(showing|interrupting)(?:\s|$)/.test(record.oldValue || '');
const structure = 'video, .ytp-right-controls, .ytp-chrome-bottom, #movie_player, .html5-video-player, ytd-watch-flexy';

export function createPlayer(route, settings, framegen) {
  const speedEnabled = settings.features.isOpenSpeedControl;
  const watch = route.kind === 'watch';
  const interaction = watch ? createInteraction(getMedia, isPlaying) : null;
  let host, owner, video, controls, key, rate, toolbar, discoveryTimer;
  let ad = false;
  let ready = false;
  let watching = false;
  const parents = new Map();
  const observer = new MutationObserver(onMutation);

  function remember(value) {
    if (!overrides.has(key) && overrides.size >= 32) overrides.delete(overrides.keys().next().value);
    overrides.set(key, value);
  }

  function selectSpeed(value) {
    if (!rate || ad) return false;
    rate.select(value);
    settings.speed = value;
    GM_setValue(keys.speed, value);
    return true;
  }

  function getMedia(expected) {
    sync();
    if (expected === host && !ad) return video;
  }

  function isPlaying(expected) {
    if (!expected?.isConnected || expected.matches('.paused-mode, .ended-mode, .unstarted-mode')) return false;
    const current = expected === host ? video : expected.querySelector('video.html5-main-video, video');
    return !!current?.isConnected && !current.paused && !current.ended;
  }

  function disconnect() {
    observer.disconnect();
    parents.clear();
    clearTimeout(discoveryTimer);
    discoveryTimer = undefined;
    watching = false;
  }

  function observe(discover = true) {
    disconnect();
    watching = true;
    // Observe the links that can be replaced, not each update to captions or the progress clock.
    for (const leaf of [controls, video, host]) {
      for (let node = leaf; node && !parents.has(node); node = node.parentElement) {
        parents.set(node, node.parentElement);
        if (node === owner || node === document.body) break;
      }
    }
    if (owner?.parentElement) parents.set(owner.parentElement, owner.parentElement.parentElement);
    for (const node of parents.keys()) {
      const attributes = node === owner ? ['video-id', 'hidden', 'aria-hidden', 'theater', 'full-bleed-player', 'active', 'aria-current', 'class'] :
        node === host ? ['class', 'hidden', 'aria-hidden', 'video-id'] :
        node === controls || node === video ? ['hidden', 'aria-hidden', 'class'] : ['hidden', 'aria-hidden'];
      observer.observe(node, { childList: node !== video, attributeFilter: attributes, attributeOldValue: true });
    }
    if (!discover || (host && video && controls)) return;
    const pendingBar = video && host.querySelector('.ytp-chrome-bottom, #controls');
    const root = pendingBar || host || (route.id && findWatchPage(route.id)) ||
      document.getElementById('page-manager') || document.body || document.documentElement;
    if (!root) return;
    observer.observe(root, {
      subtree: true, childList: true, attributeOldValue: true,
      attributeFilter: ['class', 'hidden', 'aria-hidden', 'video-id', 'active', 'aria-current', 'theater', 'full-bleed-player']
    });
    discoveryTimer = setTimeout(() => observe(false), 15000);
  }

  function onMutation(records) {
    let changed = false;
    let boundary = false;
    for (const record of records) {
      const node = record.target;
      if (record.type === 'attributes') {
        if (record.attributeName !== 'class') {
          changed = true;
        } else if (node === host) {
          boundary ||= wasAd(record) && !host.matches(ads);
          changed ||= ad !== host.matches(ads) || host.classList.contains('ytp-player-minimized');
          interaction?.sync();
        } else if (node === owner || node === video || node === controls || node.matches(structure)) {
          changed = true;
        }
      } else if (record.removedNodes.length && (parents.has(node) || node === owner?.parentElement)) {
        changed ||= (controls && !toolbar.intact()) || [...parents].some(([item, parent]) => item.parentElement !== parent);
      }
      if (!changed && record.addedNodes.length && (!host || !controls || !video || parents.has(node))) {
        for (const item of record.addedNodes) {
          if (item.nodeType === 1 && (item.matches(structure) || (item.firstElementChild && item.querySelector(structure)))) {
            changed = true;
            break;
          }
        }
      }
    }
    if (changed || boundary) sync(null, boundary);
  }

  function sync(event, boundary = false) {
    const next = resolvePlayer(route);
    const bar = ready ? findControls(next.host) : undefined;
    const nextKey = route.kind === 'clip' ? `${route.key}/${next.owner?.getAttribute('video-id') || ''}` : route.key;
    const changed = host !== next.host || video !== next.video || key !== nextKey;
    const rebind = changed || !watching || owner !== next.owner || controls !== bar ||
      (bar && !toolbar?.intact()) || [...parents].some(([item, parent]) => item.parentElement !== parent);
    if (!changed && host && !boundary) boundary = observer.takeRecords().some(r => r.target === host && wasAd(r));
    key = nextKey;
    host = next.host;
    owner = next.owner;
    video = next.video;
    controls = bar;
    const wasAdvertising = ad;
    ad = !!host?.matches(ads);
    if (changed || boundary || ad || wasAdvertising) rate = undefined;
    if (video && !ad) {
      if (ready && video.loop !== settings.loop) video.loop = settings.loop;
      if (speedEnabled) {
        rate ??= createRateSession(host, video, overrides.get(key) ?? settings.speed, remember);
        if (!event || !(event.target instanceof HTMLVideoElement) || event.target === video) rate.sync(event?.type);
      }
    }
    if (!ready) return;
    if (host || !document.getElementById('movie_player')?.isConnected) interaction?.bind(host);
    if (changed || boundary || ad !== wasAdvertising) interaction?.sync();
    if (rebind) {
      if (bar) toolbar ??= createToolbar(settings, getMedia, selectSpeed);
      toolbar?.mount(host, bar);
      observe();
    }
    if (video && !ad) toolbar?.display(video.playbackRate);
    framegen?.update(ad ? null : video);
  }

  function media(event) {
    const target = event.target;
    if (!(target instanceof HTMLVideoElement)) return;
    if (target !== video && target.closest(excluded)) return;
    const playbackEvent = event.type === 'playing' || event.type === 'pause' || event.type === 'ended';
    if (target !== video || route.kind === 'clip' || !host?.contains(video) ||
        (owner && route.id && owner.hasAttribute('video-id') && owner.getAttribute('video-id') !== route.id) ||
        ad !== host.matches(ads) || (ready && !toolbar?.intact())) {
      sync(event);
      if (playbackEvent && target === video) interaction?.media();
      return;
    }
    if (playbackEvent) interaction?.media();
    if (ad || video.closest(excluded) || video.closest(playerSelector) !== host || !rendered(video)) return;
    if (event.type === 'loadedmetadata' && ready && video.loop !== settings.loop) video.loop = settings.loop;
    if (rate) {
      rate.sync(event.type);
      toolbar?.display(video.playbackRate);
    }
    if (event.type === 'playing') framegen?.update(video);
  }

  function input(event) {
    if (event.type !== 'focusin' && event.type !== 'focusout' && !ad) rate?.input(event);
    interaction?.input(event);
  }

  return {
    sync, input, media,
    ready() {
      ready = true;
      interaction?.resume();
      sync();
    },
    pause(pageHidden) {
      disconnect();
      if (pageHidden) interaction?.bind(null);
      else interaction?.pause();
      rate?.release();
    },
    dispose() {
      interaction?.dispose();
      toolbar?.detach();
    }
  };
}
