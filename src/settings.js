import messages from './messages.json';

export const keys = {
  features: 'yt/functionState_01',
  speed: 'yt/videoPlaySpeed',
  loop: 'py/videoLoop',
  theme: 'yt/theme',
  framegen: 'yt/framegenAuto',
  home: 'yt/blockHomeMiniplayer'
};
const featureFields = [
  ['isCommentTableOpen', 'isOpenCommentTable', 'function_is_comment_table_open'],
  ['isThemeProgressBarOpen', 'isOpenThemeProgressBar', 'function_is_theme_progress_bar_open'],
  ['isSpeedControlOpen', 'isOpenSpeedControl', 'function_is_speed_control_open'],
  ['isMarkOrRemoveAdOpen', 'isOpenMarkOrRemoveAd', 'function_is_mark_or_remove_ad_open']
];
const seconds = value => Math.max(0, Math.min(60, Math.round(value)));

export function loadSettings() {
  const framegen = GM_getValue(keys.framegen, null);
  const features = {
    ...Object.fromEntries(featureFields.map(([, key]) => [key, true])),
    ...GM_getValue(keys.features, {})
  };
  const rate = Number(GM_getValue(keys.speed, 1));
  return {
    features,
    speed: rate >= 0.0625 && rate <= 16 ? rate : 1,
    loop: Boolean(GM_getValue(keys.loop, false)),
    theme: GM_getValue(keys.theme, null),
    home: GM_getValue(keys.home, true) !== false,
    framegen: {
      enabled: framegen?.enabled !== false,
      delaySeconds: Number.isFinite(framegen?.delaySeconds) ? seconds(framegen.delaySeconds) : 3
    }
  };
}

export function applyTheme(theme) {
  const previous = document.cookie.split(/;\s*/).find(field => field.startsWith('PREF='))?.slice(5) || '';
  const fields = previous ? previous.split('&') : [];
  const index = fields.findIndex(field => field.startsWith('f6='));
  const hex = fields[index]?.slice(3) || '0';
  const flags = /^[\da-f]+$/i.test(hex) ? BigInt('0x' + hex) : 0n;
  const updated = (flags & ~0x80400n) | (theme === 'dark' ? 0x400n : 0x80000n);
  fields[index < 0 ? fields.length : index] = 'f6=' + updated.toString(16);
  const value = fields.join('&');
  if (value !== previous) document.cookie = `PREF=${value}; path=/; domain=.youtube.com; secure`;
}

let host;
export function openSettings() {
  if (host?.isConnected) return;
  const { features, framegen, home } = loadSettings();
  const language = navigator.language;
  const locale = language.startsWith('zh') ? (language === 'zh-CN' ? 'zh-CN' : 'zh-TW') : language.split('-')[0];
  const text = { ...messages.en, ...messages[locale] };
  host = document.createElement('div');
  host.className = 'dialog-gcc-mask';
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = `
    dialog { color-scheme:light dark; font:14px/1.5 system-ui,sans-serif; color:CanvasText;
      background:Canvas; width:min(350px,85vw); max-height:80vh; border:0; border-radius:10px; padding:16px }
    dialog::backdrop { background:rgb(0 0 0 / 60%) }
    header,section { display:flex; align-items:center; justify-content:space-between; gap:12px }
    h2 { font-size:17px; margin:0 }
    button { cursor:pointer; border:0; background:none; color:inherit; font-size:24px }
    section { padding:14px 0; border-bottom:1px solid #8885 }
    label { flex:1; cursor:pointer }
    input[type=checkbox] { width:22px; height:22px; cursor:pointer; accent-color:#c22 }
    input[type=number] { font:inherit; padding:3px; width:4em }
    p { font-size:12px; margin:12px 0 0 }
  `;
  const dialog = document.createElement('dialog');
  dialog.lang = messages[locale] ? locale : 'en';
  dialog.dir = 'ltr';
  dialog.setAttribute('aria-labelledby', 'settings-title');
  const header = document.createElement('header');
  const title = document.createElement('h2');
  title.id = 'settings-title';
  title.textContent = text.function_setting_title;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', event => { if (event.isTrusted) dialog.close(); });
  header.append(title, close);
  dialog.append(header);
  dialog.addEventListener('close', () => {
    host.remove();
    location.reload();
  });
  dialog.addEventListener('click', event => {
    if (!event.isTrusted) event.preventDefault();
  }, true);
  const changes = new Map();
  const field = (id, labelKey, type, save) => {
    const row = document.createElement('section');
    const label = document.createElement('label');
    label.htmlFor = id;
    label.textContent = text[labelKey];
    const input = document.createElement('input');
    input.id = id;
    input.type = type;
    changes.set(input, save);
    row.append(label, input);
    dialog.append(row);
    return input;
  };
  for (const [id, key, label] of featureFields) {
    field(id, label, 'checkbox', input => {
      features[key] = input.checked;
      GM_setValue(keys.features, features);
    }).checked = features[key];
  }
  field('blockHomeMiniplayer', 'function_block_home_miniplayer', 'checkbox',
    input => GM_setValue(keys.home, input.checked)).checked = home;
  field('isFramegenAutoOpen', 'function_framegen_auto', 'checkbox', input => {
    framegen.enabled = input.checked;
    delay.disabled = !framegen.enabled;
    GM_setValue(keys.framegen, framegen);
  }).checked = framegen.enabled;
  let editing = false;
  let entered = framegen.delaySeconds;
  const delay = field('framegenDelaySeconds', 'function_framegen_delay', 'number', input => {
    if (Number.isFinite(entered) && seconds(entered) !== framegen.delaySeconds) {
      framegen.delaySeconds = seconds(entered);
      GM_setValue(keys.framegen, framegen);
    }
    input.value = entered = framegen.delaySeconds;
  });
  Object.assign(delay, { min: 0, max: 60, step: 1, value: entered, disabled: !framegen.enabled });
  delay.after(text.function_framegen_seconds);
  const hint = document.createElement('p');
  hint.id = 'framegenSettingsHint';
  hint.textContent = text.function_framegen_hint;
  delay.setAttribute('aria-describedby', hint.id);
  dialog.append(hint);
  // A page command can produce a trusted input event without a trusted beforeinput.
  delay.addEventListener('beforeinput', event => { editing = event.isTrusted; });
  delay.addEventListener('input', event => {
    if (editing && event.isTrusted) entered = delay.valueAsNumber;
    editing = false;
  });
  dialog.addEventListener('change', event => {
    if (event.isTrusted && dialog.isConnected && dialog.getRootNode() === root)
      changes.get(event.target)?.(event.target);
  });
  root.append(style, dialog);
  document.body.append(host);
  dialog.showModal();
}
