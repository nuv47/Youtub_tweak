import { playerSelector } from './watch.js';

const menus = '.ytp-contextmenu, .ytp-settings-menu';
const interactive = `input, textarea, select, button, a, [contenteditable]:not([contenteditable=false]),
  [role=textbox], [role=combobox], [role=button], [role=slider], [role^=menuitem], [role=dialog],
  dialog, .dialog-gcc-mask, .fc-controls-root, .ytp-chrome-bottom, ${menus}`;
const idle = 'data-youtub-controls-hidden';

function hasOpenMenu() {
  for (const node of document.querySelectorAll(menus))
    if (node.getClientRects().length && getComputedStyle(node).visibility === 'visible') return true;
  return false;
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

export function createInteraction(getMedia) {
  let host, overlay, timer, hideAt, held;
  let space = false;
  let hidden = false;
  let manualAmbient = false;
  let generation = 0;

  function hide() {
    timer = undefined;
    if (!host?.isConnected) return;
    const remaining = hideAt - performance.now();
    if (remaining > 0) {
      timer = setTimeout(hide, Math.ceil(remaining));
      return;
    }
    if (held != null || hasOpenMenu() ||
        host.querySelector('.ytp-chrome-top :focus-visible, .ytp-chrome-bottom :focus-visible, .youtub-panel:not([hidden])')) return;
    host.setAttribute(idle, '');
    hidden = true;
  }

  function reveal() {
    if (!host) return;
    if (hidden) {
      hidden = false;
      host.removeAttribute(idle);
    }
    hideAt = performance.now() + 1000;
    timer ??= setTimeout(hide, 1000);
  }

  function move(event) {
    if (event.isTrusted) reveal();
  }

  function pause() {
    generation++;
    held = undefined;
    space = false;
    overlay?.remove();
    overlay = undefined;
  }

  function bind(next) {
    if (next === host) return;
    pause();
    clearTimeout(timer);
    timer = undefined;
    host?.removeEventListener('pointermove', move);
    host?.removeAttribute(idle);
    hidden = false;
    host = next;
    host?.addEventListener('pointermove', move, { passive: true });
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
      if (type === 'blur') space = false;
      if (held != null && (type === 'blur' || event.pointerId === held)) {
        held = undefined;
        reveal();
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
    } else if (type !== 'input' && (host?.contains(target) || target.closest(menus))) {
      if ((type === 'focusin' || type === 'focusout') && target === host) return;
      if (type === 'pointerdown' && event.button === 0) held = event.pointerId;
      reveal();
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
    input, bind, pause,
    resume() { document.documentElement?.toggleAttribute('data-youtub-ambient-off', !manualAmbient); },
    dispose() {
      bind(null);
      document.documentElement?.removeAttribute('data-youtub-ambient-off');
    }
  };
}
