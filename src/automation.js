import { ads, excluded, findWatchPage, playerSelector, readRoute, rendered } from './watch.js';

function added(records, selector) {
  for (const record of records) {
    for (const node of record.addedNodes)
      if (node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))) return true;
  }
  return false;
}

export function createHome() {
  const attribute = 'data-youtub-block-home-miniplayer';
  const selector = 'ytd-miniplayer, #movie_player, .ytp-miniplayer-close-button';
  let clicked = new WeakSet();
  let host, mini, timeout, minimized;
  const observer = new MutationObserver(records => {
    if (records.some(record => record.type === 'attributes') || added(records, selector) ||
        (host && !host.isConnected) || (mini && !mini.isConnected)) update();
  });
  const state = new MutationObserver(() => {
    if (host.classList.contains('ytp-player-minimized') !== minimized) update();
  });
  function pause() {
    observer.disconnect();
    state.disconnect();
    clearTimeout(timeout);
    timeout = undefined;
  }
  function update() {
    if (location.pathname !== '/') return;
    document.documentElement.setAttribute(attribute, '');
    observer.disconnect();
    state.disconnect();
    mini = document.querySelector('ytd-miniplayer');
    host = mini?.querySelector('#movie_player') || document.getElementById('movie_player');
    const app = document.querySelector('ytd-app') || document.getElementById('page-manager')?.parentElement || document.body;
    observer.observe(app, { childList: true });
    if (mini) observer.observe(mini, { childList: true, subtree: true });
    if (!host) {
      observer.observe(document.querySelector('#page-manager, #feed') || app, { childList: true, subtree: true });
      timeout ??= setTimeout(pause, 15000);
      return;
    }
    clearTimeout(timeout);
    timeout = undefined;
    minimized = host.classList.contains('ytp-player-minimized');
    const active = mini?.contains(host) || minimized;
    const close = active && host.getElementsByClassName('ytp-miniplayer-close-button')[0];
    state.observe(host, { attributeFilter: ['class'] });
    if (!active) return;
    if (!close && !mini?.contains(host)) observer.observe(host, { childList: true, subtree: true });
    for (const video of host.getElementsByTagName('video')) if (!video.paused) video.pause();
    if (close?.disabled) observer.observe(close, { attributeFilter: ['disabled'] });
    else if (close && !clicked.has(close)) {
      clicked.add(close);
      close.click();
    }
    if (minimized) host.setMinimized?.(false);
  }
  return {
    update, pause,
    playing(event) {
      if (event.target.matches?.('ytd-miniplayer #movie_player video, #movie_player.ytp-player-minimized video')) {
        clicked = new WeakSet();
        update();
      }
    },
    dispose() { document.documentElement?.removeAttribute(attribute); }
  };
}

const framegenSelector = '.fc-controls-root button.fc-side[aria-label="Toggle Framegen"]';
function playable(video) {
  return video?.isConnected && !video.paused && !video.ended && video.readyState >= 2 && !video.closest(`${ads}, ${excluded}`);
}
function visibleArea(video) {
  const rect = video.getBoundingClientRect();
  return Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0)) *
    Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
}

export function createFramegen(route, delaySeconds) {
  const shorts = route.kind === 'shorts';
  let handled = false;
  let video, timer, buttons;
  const shortAds = shorts ? new MutationObserver(() => {
    if (!playable(video)) pause();
  }) : null;
  const observer = new MutationObserver(() => {
    if (!playable(video)) {
      pause();
      return;
    }
    attempt();
  });
  function pause() {
    observer.disconnect();
    shortAds?.disconnect();
    clearTimeout(timer);
    timer = video = buttons = undefined;
  }
  function done() {
    handled = true;
    pause();
  }
  function attempt() {
    if (!playable(video) || readRoute().key !== route.key) return;
    const host = video.closest(playerSelector);
    let button = document.querySelector(framegenSelector);
    if (button?.closest(playerSelector) && !host?.contains(button)) button = host?.querySelector(framegenSelector);
    if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true' && visibleArea(video)) {
      if (button.getAttribute('aria-pressed') === 'true' || button.dataset.active === 'true') return done();
      if (button.getAttribute('aria-pressed') === 'false') {
        done();
        button.click();
        return;
      }
    }
    const root = button?.closest('.fc-controls-root') || host?.querySelector('.fc-controls-root');
    if (root && buttons === root) return;
    buttons = root;
    observer.disconnect();
    if (root) {
      observer.observe(root.parentElement, { childList: true });
      observer.observe(root, { subtree: true, childList: true, attributeFilter: [
        'class', 'aria-pressed', 'aria-disabled', 'disabled', 'aria-label', 'data-active'
      ] });
    } else {
      if (host) {
        observer.observe(host, { childList: true });
        const controls = host.querySelector('.ytp-chrome-bottom, .ytp-right-controls, #controls');
        if (controls) observer.observe(controls, { childList: true, subtree: true });
      }
      observer.observe(document.body, { childList: true });
    }
  }
  function currentShort() {
    let best, area = 0;
    for (const candidate of document.getElementsByTagName('video')) {
      if (!playable(candidate)) continue;
      const size = visibleArea(candidate);
      if (size > area) {
        best = candidate;
        area = size;
      }
    }
    return best;
  }
  function update(next) {
    if (handled) return;
    if (shorts) next = currentShort();
    if (!playable(next)) {
      if (video) pause();
      return;
    }
    if (video === next) return;
    pause();
    if (!shorts && !visibleArea(next)) return;
    video = next;
    if (shorts) {
      const host = video.closest(playerSelector);
      if (host) shortAds.observe(host, { attributeFilter: ['class'] });
    }
    timer = setTimeout(() => {
      timer = setTimeout(() => {
        attempt();
        done();
      }, 15000);
      attempt();
    }, delaySeconds * 1000);
  }
  return {
    update, pause,
    stopped(event) { if (event.target === video) pause(); },
    click(event) { if (!handled && event.target.closest?.(framegenSelector)) done(); }
  };
}

const panelSelector = 'ytd-engagement-panel-section-list-renderer[target-id="PAyouchat"][visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]';
const isSummary = button => button.textContent.replace(/\s/g, '') === '동영상을요약해줘';
const clickable = button => !button.disabled && !button.closest('[hidden], [aria-hidden=true], [inert]') &&
  button.getAttribute('aria-disabled') !== 'true' && button.dataset.disabled !== 'true' && rendered(button);

export function createSummary(route) {
  let timer;
  let asked = false;
  let finished = false;
  const observer = new MutationObserver(step);
  function pause() {
    observer.disconnect();
    clearTimeout(timer);
    timer = undefined;
  }
  function done() {
    finished = true;
    pause();
  }
  function startDeadline() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const previous = asked;
      step();
      if (asked === previous) done();
    }, 10000);
  }
  function step() {
    if (finished || timer == null || readRoute().key !== route.key) return;
    observer.disconnect();
    const page = findWatchPage(route.id);
    if (!page) {
      observer.observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ['video-id', 'hidden'] });
      return;
    }
    const panel = page.querySelector(panelSelector);
    const summary = panel && Array.from(panel.querySelectorAll('button')).find(b => isSummary(b) && clickable(b));
    if (summary) {
      done();
      summary.click();
      return;
    }
    if (!asked && !panel) {
      const ask = Array.from(page.querySelectorAll('ytd-watch-metadata button[aria-label="질문하기"]')).find(clickable);
      if (ask) {
        asked = true;
        startDeadline();
        ask.click();
        queueMicrotask(step);
        return;
      }
    }
    const metadata = page.querySelector('ytd-watch-metadata') || page.querySelector('#below, #primary');
    const targets = [metadata, page.querySelector('#panels'), panel].filter(Boolean);
    const visibility = ['hidden', 'aria-hidden', 'inert', 'class', 'style'];
    observer.observe(page, { childList: true, attributeFilter: visibility });
    for (const target of targets) {
      for (let parent = target.parentElement; parent && parent !== page; parent = parent.parentElement)
        observer.observe(parent, { childList: parent === target.parentElement, attributeFilter: visibility });
    }
    for (const target of targets) observer.observe(target, {
      childList: true, subtree: true, characterData: true,
      attributeFilter: [...visibility, 'visibility', 'aria-disabled', 'disabled', 'data-disabled', 'aria-label']
    });
  }
  return {
    pause,
    schedule() {
      if (finished || timer != null) return;
      timer = setTimeout(() => {
        startDeadline();
        step();
      }, 3000);
    },
    click(event) {
      if (finished) return;
      const button = event.target.closest?.('button');
      if (button?.closest(panelSelector) && isSummary(button)) done();
    }
  };
}
