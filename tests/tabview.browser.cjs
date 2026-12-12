// Requires Playwright and Chromium. Run with: node --test tests/tabview.browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');
const source = fs.readFileSync(process.env.LAYOUT_USERSCRIPT || path.join(__dirname, '..', 'main.user.js'), 'utf8');

test('right tabs are built without HTML parsing or Trusted Types policies under enforcement', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', route => route.fulfill({
    contentType: 'text/html',
    headers: { 'content-security-policy': "require-trusted-types-for 'script'; trusted-types gm-test" },
    body: '<body><ytd-watch-flexy><div id="player"></div><div id="columns"><div id="secondary">'
      + '<div id="secondary-inner" class="style-scope ytd-watch-flexy">'
      + '<div id="related" class="style-scope ytd-watch-flexy"></div></div></div></div></ytd-watch-flexy></body>'
  }));
  await page.goto('https://www.youtube.com/watch?v=abc');
  await page.evaluate(() => {
    const policy = trustedTypes.createPolicy('gm-test', { createScript: value => value });
    window.sinks = [];
    const record = name => window.sinks.push(name);
    for (const name of ['innerHTML', 'outerHTML']) {
      const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, name);
      Object.defineProperty(Element.prototype, name, { ...descriptor, set(value) { record(name); descriptor.set.call(this, value); } });
    }
    for (const [owner, name] of [[Element.prototype, 'insertAdjacentHTML'], [DOMParser.prototype, 'parseFromString'],
      [Range.prototype, 'createContextualFragment'], [Document.prototype, 'write']]) {
      const original = owner[name];
      owner[name] = function(...args) { record(name); return original.apply(this, args); };
    }
    const createPolicy = trustedTypes.createPolicy.bind(trustedTypes);
    trustedTypes.createPolicy = (name, rules) => { record('policy:' + name); return createPolicy(name, rules); };
    window.GM_getValue = (key, fallback) => fallback;
    window.GM_addStyle = window.GM_registerMenuCommand = () => {};
    window.GM_addElement = (parent, tag, properties) => {
      const node = document.createElement(tag);
      if (tag === 'script') node.textContent = policy.createScript(properties.textContent);
      else Object.assign(node, properties);
      return parent.appendChild(node);
    };
  });
  await page.evaluate(source);
  await page.waitForFunction(() => document.documentElement.getAttribute('tabview-loaded')?.includes('i'));
  const state = await page.evaluate(async () => {
    const related = document.querySelector('#related');
    related.dispatchEvent(new AnimationEvent('animationstart', { animationName: 'relatedElementProvided', bubbles: true }));
    document.dispatchEvent(new Event('yt-navigate-finish'));
    for (let attempt = 0; attempt < 50 && !document.querySelector('#right-tabs'); attempt++)
      await new Promise(resolve => setTimeout(resolve, 20));
    const tabs = document.querySelector('#right-tabs');
    return {
      sinks: window.sinks,
      buttons: [...document.querySelectorAll('#material-tabs > a.tab-btn')].map(a => ({
        id: a.id, target: a.getAttribute('tyt-tab-content'), label: a.querySelector(':scope > span')?.textContent,
        icon: a.querySelector(':scope > svg path')?.namespaceURI,
        ripple: !!a.querySelector(':scope > paper-ripple #background[style="opacity:0;"] ~ #waves'),
        fontButtons: a.querySelectorAll('.font-size-right > .font-size-btn > svg[viewBox="0 0 50 50"] > path').length
      })),
      panels: [...document.querySelectorAll('#right-tabs .tab-content > .tab-content-cld')].map(node => node.id),
      related: !!tabs?.querySelector('#tab-videos #related'),
      wrapped: !!tabs?.closest('secondary-wrapper')
    };
  });
  const icon = 'http://www.w3.org/2000/svg';
  assert.deepEqual(state.sinks, []);
  assert.deepEqual(state.buttons.map(({ id, target, icon: ns, ripple, fontButtons }) => ({ id, target, ns, ripple, fontButtons })), [
    { id: 'tab-btn1', target: '#tab-info', ns: icon, ripple: true, fontButtons: 2 },
    { id: 'tab-btn3', target: '#tab-comments', ns: icon, ripple: true, fontButtons: 2 },
    { id: 'tab-btn4', target: '#tab-videos', ns: icon, ripple: true, fontButtons: 2 },
    { id: 'tab-btn5', target: '#tab-list', ns: icon, ripple: true, fontButtons: 2 }
  ]);
  assert.deepEqual(state.panels, ['tab-info', 'tab-comments', 'tab-videos', 'tab-list']);
  assert.equal(state.related && state.wrapped, true);
});
