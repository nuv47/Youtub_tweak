import paths from './icons.json';
import { applyTheme, keys, openSettings } from './settings.js';

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const pip = name === 'PictureToPicture';
  svg.setAttribute('viewBox', pip ? '0 0 24 24' : '0 0 1024 1024');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', pip ? 'none' : 'currentColor');
  if (pip) {
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
  }
  for (const d of pip ? paths[name].slice(1) : paths[name]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function screenshot(video) {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
  const title = video.closest('ytd-watch-flexy')?.querySelector('ytd-watch-metadata h1') ||
    document.querySelector('h1.title.ytd-video-primary-info-renderer, h1.watch-title-container');
  const seconds = Math.floor(video.currentTime);
  const hours = Math.floor(seconds / 3600);
  const timestamp = [hours || null, Math.floor(seconds / 60) % 60, seconds % 60].filter(n => n !== null).join('-');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.drawImage(video, 0, 0);
  canvas.toBlob(blob => {
    if (!blob) return;
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.download = [title?.textContent.trim(), timestamp, 'screenshot.png'].filter(Boolean).join(' ');
    link.href = url;
    try { link.click(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }, 'image/png');
}

function button(name) {
  const node = document.createElement('button');
  node.type = 'button';
  node.title = name;
  node.setAttribute('aria-label', name);
  return node;
}

function popup(trigger, id, name) {
  const panel = document.createElement('div');
  panel.hidden = true;
  panel.id = id;
  panel.className = 'youtub-panel';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', name);
  trigger.setAttribute('aria-controls', id);
  trigger.setAttribute('aria-expanded', 'false');
  let timeout;
  function hide() {
    clearTimeout(timeout);
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }
  function show() {
    clearTimeout(timeout);
    if (!panel.hidden) return;
    const anchor = trigger.getBoundingClientRect();
    const bounds = panel.parentElement.getBoundingClientRect();
    panel.style.setProperty('--button-x', `${anchor.left + anchor.width / 2 - bounds.left}px`);
    panel.style.setProperty('--button-y', `${anchor.top - bounds.top}px`);
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  }
  trigger.addEventListener('mouseenter', show);
  trigger.addEventListener('mouseleave', () => {
    timeout = setTimeout(() => { if (!panel.matches(':focus-within')) hide(); }, 100);
  });
  panel.addEventListener('mouseenter', () => clearTimeout(timeout));
  panel.addEventListener('mouseleave', () => {
    if (!panel.querySelector(':focus-visible')) hide();
  });
  trigger.addEventListener('click', event => {
    if (!event.isTrusted) return;
    show();
    if (!event.detail) (panel.querySelector('[aria-pressed=true]') || panel.querySelector('button')).focus();
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      hide();
      trigger.focus();
    }
  });
  panel.addEventListener('focusout', event => {
    if (!panel.contains(event.relatedTarget)) hide();
  });
  return { trigger, panel, hide };
}

const speedClass = 'SpeedControl_Extension_Speed-Option-Item';
export function createToolbar(settings, getMedia, selectSpeed) {
  const tools = button('Toolbox');
  tools.id = 'toolBox_extension_codehemu_x';
  tools.className = 'ytp-button';
  tools.append(icon('Tool'));
  const toolbox = popup(tools, 'toolbox_extension_container', 'Video tools');
  toolbox.panel.classList.add('toolbox_extension_container');
  const actions = document.createElement('div');
  actions.className = 'toolbox_extension_tools';
  toolbox.panel.append(actions);
  const menus = [toolbox];
  let host, controls, speed, label;
  const options = new Map();

  function action(title, image, run) {
    const item = button(title);
    item.className = 'toolbox_extension_tool_btn';
    if (image) item.append(icon(image));
    item.addEventListener('click', event => {
      if (event.isTrusted && item.parentElement === actions && host?.contains(item)) run(getMedia(host));
    });
    actions.append(item);
    return item;
  }
  action('Setting', 'Setting', openSettings);
  action('Switch the theme', 'SwitchTheme', () => {
    const theme = settings.theme === 'dark' ? 'light' : 'dark';
    GM_setValue(keys.theme, theme);
    applyTheme(theme);
    location.reload();
  });
  action('Screenshot', 'Screenshot', screenshot);
  action('Picture to picture', 'PictureToPicture', video => {
    if (video?.requestPictureInPicture && document.pictureInPictureEnabled && !document.pictureInPictureElement)
      video.requestPictureInPicture().catch(console.warn);
  });
  const loop = action('Loop', null, video => {
    if (!video) return;
    settings.loop = video.loop = !settings.loop;
    GM_setValue(keys.loop, settings.loop);
    renderLoop();
  });
  function renderLoop() {
    loop.setAttribute('aria-pressed', settings.loop);
    loop.replaceChildren(icon(settings.loop ? 'Loop' : 'NotLoop'));
  }
  renderLoop();

  if (settings.features.isOpenSpeedControl) {
    speed = button('Playback speed');
    speed.className = 'ytp-button SpeedControl_Extension_Btn_X';
    const picker = popup(speed, 'SpeedControl_Extension_Speed-Options', 'Playback speed');
    picker.panel.classList.add('SpeedControl_Extension_Speed-Options');
    menus.unshift(picker);
    for (const text of ['0.5', '0.75', '1.0', '1.25', '1.5', '2.0', '3.0']) {
      const option = button(text + 'x');
      option.className = speedClass;
      option.dataset.speed = text;
      option.textContent = text + 'x';
      options.set(option, Number(text));
      picker.panel.append(option);
    }
    picker.panel.addEventListener('click', event => {
      const value = options.get(event.target);
      if (!event.isTrusted || !value || event.target.parentElement !== picker.panel || !host?.contains(picker.panel)) return;
      const media = getMedia(host);
      if (!media || !selectSpeed(value)) return;
      display(media.playbackRate);
      label?.remove();
      const feedback = document.createElement('div');
      label = feedback;
      feedback.id = 'youtube-extension-text-box';
      feedback.textContent = speed.textContent;
      host.append(feedback);
      feedback.animate([{ opacity: 0.8 }, { opacity: 0 }], 1500).onfinish = () => feedback.remove();
    });
  }

  function display(value) {
    if (!speed || !host) return;
    const text = value + '×';
    if (speed.textContent === text) return;
    speed.textContent = text;
    speed.setAttribute('aria-label', `Playback speed ${text}`);
    for (const [option, rate] of options) {
      option.setAttribute('aria-pressed', rate === value);
      option.classList.toggle(speedClass + '-Active', rate === value);
    }
  }
  function intact() {
    return controls?.isConnected && host.contains(controls) &&
      menus.every(({ trigger, panel }) => trigger.parentElement === controls && panel.parentElement === host);
  }
  function detach() {
    label?.remove();
    for (const menu of menus) {
      menu.hide();
      menu.trigger.remove();
      menu.panel.remove();
    }
    host = controls = null;
  }
  function mount(player, bar) {
    if (bar === controls && host === player && intact()) return;
    if (host) detach();
    if (!bar) return;
    host = player;
    controls = bar;
    // Cloned native controls carry our IDs but not the original event listeners.
    for (const node of player.querySelectorAll('#toolBox_extension_codehemu_x, .SpeedControl_Extension_Btn_X, #toolbox_extension_container, #SpeedControl_Extension_Speed-Options'))
      node.remove();
    bar.prepend(...menus.map(menu => menu.trigger));
    player.append(...menus.map(menu => menu.panel));
  }
  return { mount, display, intact, detach };
}
