const slider = 'input[type="range"], [role="slider"]';
const radio = '[role="menuitemradio"], .ytp-menuitem[aria-checked]';
const speedPanel = '.ytp-playbackrate-menu, .ytp-speedslider, .ytp-speedslider-container, [data-playback-rate], [data-playback-speed]';

function isRateSlider(item) {
  if (item.closest(speedPanel)) return true;
  const min = item.getAttribute('min') ?? item.getAttribute('aria-valuemin');
  const max = item.getAttribute('max') ?? item.getAttribute('aria-valuemax');
  const step = Number(item.getAttribute('step') ?? item.getAttribute('data-step'));
  return min !== null && min >= 0 && min <= 0.5 && max > 1 && max <= 4 && step > 0 && step < 1;
}

function isRateChoice(item) {
  if (item.closest(speedPanel)) return true;
  if (!item.closest('.ytp-settings-menu')) return false;
  if (item.matches(slider)) return isRateSlider(item);
  const panel = item.closest('.ytp-panel-menu, .ytp-panel');
  if (!panel) return false;
  if (Array.from(panel.querySelectorAll(slider)).some(isRateSlider)) return true;
  const rates = new Set();
  for (const option of panel.querySelectorAll(radio)) {
    const match = /^(\d+(?:[.,]\d+)?)\s*[×x]?$/i.exec(option.textContent.trim());
    if (!match) continue;
    const rate = Number(match[1].replace(',', '.'));
    if (rate > 0 && rate <= 4) rates.add(rate);
  }
  return rates.size >= 2 && Array.from(rates).some(rate => !Number.isInteger(rate));
}

export function createRateSession(host, video, target, remember, now = () => performance.now()) {
  let pending, pointer, key, native;
  let started = false;
  let settled = false;
  let remaining = 2;
  let until = now() + 1000;

  function syncNative() {
    try {
      const setter = host.setPlaybackRate;
      if (!setter || !host.getAvailablePlaybackRates?.()?.includes(target)) return;
      let actual = host.getPlaybackRate?.() ?? video.playbackRate;
      if (actual !== target && (setter !== native?.setter || actual !== native.actual || target !== native.target)) {
        setter.call(host, target);
        actual = host.getPlaybackRate?.() ?? target;
      }
      native = { setter, actual, target };
    } catch {
      native = undefined;
    }
  }

  function apply() {
    syncNative();
    if (video.playbackRate !== target) {
      try { video.playbackRate = target; } catch {}
      if (video.playbackRate !== target) settled = true;
    }
  }

  function choose(value) {
    pending = undefined;
    target = value;
    settled = true;
    remember(value);
  }

  function input(event) {
    if (!event.isTrusted) return;
    const item = event.target;
    switch (event.type) {
      case 'blur':
        key = pointer = pending = undefined;
        return;
      case 'keyup':
        if (key === event.code) key = undefined;
        return;
      case 'pointerup':
      case 'pointercancel':
        if (pointer === event.pointerId) pointer = undefined;
        return;
      case 'pointerdown':
        if (event.button === 0 && host.contains(item) && !item.closest(`${speedPanel}, .ytp-settings-menu, button, input`))
          pointer = event.pointerId;
        return;
      case 'keydown':
        if (event.ctrlKey || event.metaKey || event.altKey || item.closest('input, textarea, [contenteditable=true]')) return;
        if (event.key === ' ' || event.key === 'ArrowRight') key = event.code;
        if (event.key !== '<' && event.key !== '>') return;
        break;
      default: {
        const control = item.closest(`${radio}, ${slider}, .ytp-speedslider`);
        if (!control || !host.contains(control) || !isRateChoice(control)) {
          pending = undefined;
          return;
        }
        if (event.type === 'click' && pending?.control === control && now() <= pending.until) return;
        pending = { control, rate: video.playbackRate, until: now() + 350 };
        return;
      }
    }
    pending = { rate: video.playbackRate, until: now() + 350 };
  }

  function sync(type) {
    if (pointer != null || key) return;
    const actual = video.playbackRate;
    if (pending && actual !== pending.rate && now() <= pending.until) choose(actual);
    if (!started && type === 'playing') {
      started = true;
      remaining = 2;
      until = now() + 1000;
    }
    if (actual === target) {
      if (type !== 'ratechange') syncNative();
    } else if (!settled && remaining && now() <= until) {
      remaining--;
      apply();
    }
  }

  apply();
  return {
    input,
    sync,
    select(value) {
      choose(value);
      apply();
    },
    release() { key = pointer = pending = undefined; }
  };
}
