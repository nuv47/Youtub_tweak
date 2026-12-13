import { playerSelector } from './watch.js';

const menus = '.ytp-contextmenu, .ytp-settings-menu';
const interactive = `input, textarea, select, button, a, [contenteditable]:not([contenteditable=false]),
  [role=textbox], [role=combobox], [role=button], [role=slider], [role^=menuitem], [role=dialog],
  dialog, .dialog-gcc-mask, .fc-controls-root, .ytp-chrome-bottom, ${menus}`;
const idle = 'data-youtub-controls-hidden';
// 50% of YouTube's default 3000ms web_player_mouse_idle_wait_time_ms.
const idleDelay = 1500;
const nativeListen = EventTarget.prototype.addEventListener;

function hasOpenMenu() {
  for (const node of document.querySelectorAll(menus))
    if (node.getClientRects().length && getComputedStyle(node).visibility === 'visible') return true;
  return false;
}

function isFocusableControl(node) {
  const hasTabIndex = node.hasAttribute('tabindex');
  const validTabIndex = hasTabIndex && node.tabIndex >= 0 && node.tabIndex < 32768;
  switch (node.tagName) {
    case 'A':
      return node.hasAttribute('href') ? !node.disabled && (!hasTabIndex || validTabIndex) : validTabIndex;
    case 'INPUT':
    case 'TEXTAREA':
    case 'SELECT':
    case 'BUTTON':
      return !node.disabled && (!hasTabIndex || validTabIndex);
    default:
      return validTabIndex;
  }
}

function feedback(host) {
  const overlay = document.createElement('div');
  overlay.className = 'youtub-playback-feedback';
  overlay.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  overlay.append(svg);
  host.append(overlay);
  let animation;
  return {
    show(paused, size) {
      overlay.style.setProperty('--feedback-size', `${size}px`);
      overlay.dataset.state = paused ? 'pause' : 'play';
      path.setAttribute('d', paused ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z');
      animation?.cancel();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      animation = overlay.animate([
        { opacity: .7, transform: `translate(-50%, -50%) scale(${reduce ? 1 : .85})` },
        { opacity: .7, transform: 'translate(-50%, -50%) scale(1)', offset: .25 },
        { opacity: 0, transform: `translate(-50%, -50%) scale(${reduce ? 1 : 1.15})` }
      ], { duration: 600, easing: 'ease-out' });
    },
    remove() {
      animation?.cancel();
      overlay.remove();
    }
  };
}

export function createInteraction(getMedia, isPlaying = () => true) {
  let host, hostEvents, overlay, timer, leaveTimer, hideAt, held, hoveredControl;
  let lastX = NaN;
  let lastY = NaN;
  let space = false;
  let hidden = false;
  let manualAmbient = false;
  let generation = 0;

  function findControlTarget(node) {
    if (!(node instanceof Element) || !host?.contains(node)) return null;
    for (let current = node; current && current !== host; current = current.parentElement) {
      if (isFocusableControl(current) || (current.classList.contains('youtub-panel') && !current.hidden)) return current;
    }
    return null;
  }

  function isHoveringControl() {
    if (!hoveredControl) return false;
    if (hoveredControl.isConnected && host?.contains(hoveredControl) &&
        !(hoveredControl.classList.contains('youtub-panel') && hoveredControl.hidden)) return true;
    hoveredControl = undefined;
    return false;
  }

  function isLocked() {
    if (!host?.isConnected) return true;
    if (!isPlaying(host)) return true;
    if (held != null || isHoveringControl() || hasOpenMenu()) return true;
    if (host.classList.contains('ytp-menu-shown')) return true;
    return !!host.querySelector('.ytp-chrome-top :focus-visible, .ytp-chrome-bottom :focus-visible, .youtub-panel:not([hidden])');
  }

  function clearLeaveTimer() {
    clearTimeout(leaveTimer);
    leaveTimer = undefined;
  }

  function show() {
    clearLeaveTimer();
    clearTimeout(timer);
    timer = undefined;
    if (hidden && host) {
      hidden = false;
      host.removeAttribute(idle);
    }
  }

  function schedule(delay = idleDelay) {
    if (!host) return;
    clearLeaveTimer();
    hideAt = performance.now() + delay;
    timer ??= setTimeout(hide, delay);
  }

  function hide() {
    timer = undefined;
    if (!host?.isConnected) return;
    const remaining = hideAt - performance.now();
    if (remaining > 0) {
      timer = setTimeout(hide, Math.ceil(remaining));
      return;
    }
    if (isLocked()) return;
    host.setAttribute(idle, '');
    hidden = true;
  }

  function reveal() {
    if (!host) return;
    clearLeaveTimer();
    if (hidden) {
      hidden = false;
      host.removeAttribute(idle);
    }
    schedule(idleDelay);
  }

  function onPointerMove(event) {
    if (!event.isTrusted) return;
    if (event.clientX === lastX && event.clientY === lastY) return;
    lastX = event.clientX;
    lastY = event.clientY;
    hoveredControl = findControlTarget(event.target);
    if (hoveredControl) show();
    else reveal();
  }

  function onPointerOver(event) {
    if (!event.isTrusted) return;
    const control = findControlTarget(event.target);
    if (control) {
      hoveredControl = control;
      show();
    }
  }

  function onPointerOut(event) {
    if (!event.isTrusted || !hoveredControl) return;
    const nextControl = findControlTarget(event.relatedTarget);
    if (nextControl) {
      hoveredControl = nextControl;
      return;
    }
    hoveredControl = undefined;
    if (event.relatedTarget instanceof Node && host?.contains(event.relatedTarget)) reveal();
  }

  function onPointerLeave(event) {
    if (!event.isTrusted) return;
    hoveredControl = undefined;
    lastX = lastY = NaN;
    if (!host?.isConnected) return;
    if (!isLocked()) {
      clearLeaveTimer();
      clearTimeout(timer);
      timer = undefined;
      host.setAttribute(idle, '');
      hidden = true;
    } else if (host.querySelector('.youtub-panel:not([hidden])')) {
      clearLeaveTimer();
      // Toolbar popups close 100ms after trigger mouseleave; recheck once closed.
      leaveTimer = setTimeout(() => {
        leaveTimer = undefined;
        if (!host?.isConnected || host.matches(':hover') || isLocked()) return;
        clearTimeout(timer);
        timer = undefined;
        host.setAttribute(idle, '');
        hidden = true;
      }, 150);
    }
  }

  function onWheel(event) {
    if (event.isTrusted) reveal();
  }

  function sync() {
    if (!host?.isConnected) return;
    if (!isPlaying(host)) {
      if (hidden || timer != null || leaveTimer != null) show();
    } else if (!hidden && !timer && !leaveTimer && !isHoveringControl() && held == null) {
      schedule(idleDelay);
    }
  }

  function pause() {
    generation++;
    held = undefined;
    lastX = lastY = NaN;
    space = false;
    clearLeaveTimer();
    clearTimeout(timer);
    timer = undefined;
    overlay?.remove();
    overlay = undefined;
  }

  function bind(next) {
    if (next === host) return;
    pause();
    hoveredControl = undefined;
    hostEvents?.abort();
    hostEvents = undefined;
    host?.removeAttribute(idle);
    hidden = false;
    host = next;
    if (host) {
      hostEvents = new AbortController();
      const opts = { passive: true, signal: hostEvents.signal };
      // #movie_player overrides addEventListener with YouTube's Player API; use EventTarget directly.
      nativeListen.call(host, 'pointermove', onPointerMove, opts);
      nativeListen.call(host, 'pointerover', onPointerOver, opts);
      nativeListen.call(host, 'pointerout', onPointerOut, opts);
      nativeListen.call(host, 'pointerleave', onPointerLeave, opts);
      nativeListen.call(host, 'wheel', onWheel, opts);
    }
    reveal();
  }

  function consume(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  async function toggle(video) {
    const current = ++generation;
    try {
      if (video.paused) await video.play();
      else video.pause();
      if (current !== generation || !host?.contains(video)) return;
      const bounds = host.getBoundingClientRect();
      overlay ??= feedback(host);
      overlay.show(video.paused, Math.min(bounds.width, bounds.height) / 4);
    } catch (error) {
      console.warn(error);
    }
  }

  function input(event) {
    if (!event.isTrusted) return;
    const { target, type } = event;
    if (type === 'blur' || type === 'pointercancel' || type === 'pointerup') {
      if (type === 'blur') {
        space = false;
        hoveredControl = undefined;
        lastX = lastY = NaN;
      }
      if (held != null && (type === 'blur' || event.pointerId === held)) {
        held = undefined;
        if (!isHoveringControl()) reveal();
      }
      return;
    }
    if (type === 'keyup') {
      if (event.key === ' ' && space) {
        space = false;
        consume(event);
      }
      return;
    }
    if (!(target instanceof Element)) return;
    if (type === 'click') {
      const item = target.closest('[role=menuitemcheckbox]');
      if (item && host?.contains(item) && /^(영화 조명|Ambient mode)$/i.test(item.getAttribute('aria-label') || item.textContent.trim())) {
        manualAmbient = true;
        document.documentElement.removeAttribute('data-youtub-ambient-off');
      }
      if (!hidden && !timer && !leaveTimer && host?.isConnected && !host.contains(target)) schedule(idleDelay);
    } else if (type !== 'input' && (host?.contains(target) || target.closest(menus))) {
      if ((type === 'focusin' || type === 'focusout') && target === host) return;
      if (type === 'pointerdown' && event.button === 0) held = event.pointerId;
      if (isHoveringControl() && type !== 'focusout') show();
      else reveal();
    }
    if ((type !== 'keydown' && type !== 'click') || event.defaultPrevented ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.isComposing) return;
    if (type === 'keydown') {
      if (event.key !== ' ') return;
      if (event.repeat) {
        if (space) consume(event);
        return;
      }
    } else if (event.button !== 0 || !target.matches(`video, canvas, .html5-video-container, ${playerSelector}`) ||
               target.closest(playerSelector) !== host || hasOpenMenu()) return;
    if (event.composedPath().some(node => node instanceof Element && node.matches(interactive))) return;
    const media = getMedia(host);
    if (!media || media.controls || media.readyState < 2 || (target instanceof HTMLVideoElement && target !== media)) return;
    consume(event);
    if (type === 'keydown') space = true;
    else host.focus({ preventScroll: true });
    void toggle(media);
  }

  return {
    input, bind, sync, media: sync, pause,
    resume() {
      document.documentElement?.toggleAttribute('data-youtub-ambient-off', !manualAmbient);
      sync();
    },
    dispose() {
      bind(null);
      document.documentElement?.removeAttribute('data-youtub-ambient-off');
    }
  };
}
