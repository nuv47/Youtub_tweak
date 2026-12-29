export default function tabview() {
  const doc = document;
  const root = doc.documentElement;
  const qs = (sel, base = doc) => base.querySelector(sel);
  const qsa = (sel, base = doc) => base.querySelectorAll(sel);
  const insp = o => (o ? o.polymerController || o.inst || o : 0) || 0;
  const isEl = el => el instanceof HTMLElement;
  const isFn = fn => typeof fn === "function";
  const hasA = (el, k) => el.hasAttribute(k);
  const getA = (el, k) => el.getAttribute(k);
  const delA = (el, k) => el.removeAttribute(k);
  const togA = (el, k, v) => el.toggleAttribute(k, v);
  const setAttr = (el, k, v) => { if (getA(el, k) !== String(v)) el.setAttribute(k, v); };
  const on = (t, e, fn, o) => t.addEventListener(e, fn, o);
  const makeMO = fn => new MutationObserver(fn);
  const deferRun = (fn, arg) => Promise.resolve(arg).then(fn).catch(console.warn);
  const readStore = (type, key) => { try { return window[type].getItem(key); } catch { return null; } };
  const writeStore = (type, key, val) => { try { window[type].setItem(key, val); } catch {} };
  const isPageDOM = (el, sel) => el instanceof Element && el.isConnected && !!el.closest(sel);
  const isWatchRoute = () => /^\/(watch|live|clip)(\/|$)/.test(location.pathname);

  // Shared attribute, tag, and selector tokens.
  const A_HIDDEN = "hidden";
  const S_HIDDEN = "[hidden]";
  const A_COLLAPSED = "collapsed";
  const S_EXCLUDED = "[hidden], [collapsed]";
  const A_VIS = "visibility";
  const A_TID = "target-id";
  const A_TAB_CONTENT = "tyt-tab-content";
  const P_COMMENTS = "#tab-comments";
  const P_INFO = "#tab-info";
  const S_CM_BTN = `[${A_TAB_CONTENT}="${P_COMMENTS}"]`;
  const C_BTN_HIDDEN = "tab-btn-hidden";
  const A_CM_AREA = "tyt-comments-area";
  const A_CM_STATUS = "tyt-comments-data-status";
  const A_CM_VID = "tyt-comments-video-id";
  const A_CM_DISABLED = "tyt-comment-disabled";
  const A_CM_CNT = "field-of-cm-count";
  const A_CM_ENTRY = "tyt-content-comment-entry";
  const A_H_FIELD = "tyt-comments-header-field";
  const A_CHAT_ACTIVE = "tyt-active-chat-frame";
  const A_EGM = "tyt-egm-panel_";
  const A_MAIN_INFO = "tyt-main-info";
  const A_KEEP_CM = "keep-comments-scroller";
  const A_IS_EXP = "is-expanded";
  const T_FLEXY = "ytd-watch-flexy";
  const T_VIDEOS = "ytd-watch-next-secondary-results-renderer";
  const T_CM_HDR = "ytd-comments-header-renderer";
  const T_EXP = "ytd-expander";
  const T_DESC = "ytd-expandable-video-description-body-renderer";
  const T_INLINE = "ytd-text-inline-expander";
  const T_EGM = "ytd-engagement-panel-section-list-renderer";
  const S_CHAT = "ytd-live-chat-frame#chat";
  const S_LIST_EL = "ytd-playlist-panel-renderer#playlist";
  const V_EXPANDED = "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED";

  // Shared watch-scoped MutationObserver option objects.
  const CHAT_OBS = { attributeFilter: [A_COLLAPSED, A_CHAT_ACTIVE] };
  const CM_OBS = { attributeFilter: [A_HIDDEN, A_CM_VID, A_CM_STATUS] };
  const LIST_OBS = { attributes: true, attributeFilter: [A_HIDDEN, A_COLLAPSED] };
  const INLINE_OBS = { attributeFilter: [A_IS_EXP, A_HIDDEN], subtree: true };
  const PANEL_OBS = { attributes: true, attributeFilter: [A_VIS, A_HIDDEN] };
  const PEND_OBS = { attributeFilter: [A_VIS, A_TID] };
  const MIRROR_OBS = { attributes: true, childList: true, characterData: true, subtree: true };

  function deferred() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return Object.assign(promise, { resolve });
  }

  // Apply layout experiment flags once YouTube supplies full config.
  const configEvents = new AbortController();
  function applyConfig(config = window.yt?.config_ || window.ytcfg?.data_) {
    if (configEvents.signal.aborted || typeof config?.INNERTUBE_API_KEY !== "string" ||
        !config?.EXPERIMENT_FLAGS || typeof config.EXPERIMENT_FLAGS !== "object") return;
    configEvents.abort();
    for (const flags of [config.EXPERIMENT_FLAGS, config.EXPERIMENTS_FORCED_FLAGS]) {
      if (!flags) continue;
      flags.web_watch_chat_hide_button_killswitch = false;
      flags.web_watch_theater_chat = false;
      flags.suppress_error_204_logging = true;
      flags.kevlar_watch_grid = false;
      for (const k of [
        "scoped_node_methods", "scoped_query_methods",
        "scoped_readonly_properties_batch_one", "parent_node", "children", "last_child"
      ]) flags["enable_shadydom_free_" + k] = false;
    }
  }
  if (window._ytConfigHacks) window._ytConfigHacks.add(applyConfig);
  for (const ev of ["yt-page-data-fetched", "yt-navigate-finish", "yt-action", "DOMContentLoaded"]) {
    on(doc, ev, () => applyConfig(), { signal: configEvents.signal, capture: true });
  }
  applyConfig();
  if (!configEvents.signal.aborted && !window._ytConfigHacks) {
    const watchConfig = api => {
      window.ytcsi = new Proxy(api, {
        get(target, key) {
          applyConfig();
          if (configEvents.signal.aborted) window.ytcsi = target;
          return target[key];
        }
      });
    };
    if (window.ytcsi) watchConfig(window.ytcsi);
    else if (!("ytcsi" in window)) {
      Object.defineProperty(window, "ytcsi", {
        configurable: true,
        set(api) { delete window.ytcsi; if (api) watchConfig(api); }
      });
    }
  }

  let loadedFlag = 0;
  const markLoaded = bit => {
    loadedFlag |= bit;
    setAttr(root, "tabview-loaded", [..."icp"].filter((_, i) => loadedFlag & (1 << i)).join(""));
  };
  const elements = new Proxy({}, {
    get(target, key) { return target[key]?.deref(); },
    set(target, key, node) { target[key] = node ? new WeakRef(node) : null; return true; }
  });

  let pageLang = "en";
  const langWords = {
    en: ["Info", "Videos", "Playlist"],
    jp: ["情報", "動画", "再生リスト"],
    tw: ["資訊", "影片", "播放清單"],
    cn: ["资讯", "视频", "播放列表"],
    fr: ["Info", "Vidéos", "Playlist"],
    kr: ["정보", "동영상", "재생목록"],
    ru: ["Описание", "Видео", "Плейлист"]
  };
  const getWord = idx => langWords[pageLang][idx] || langWords.en[idx] || "";

  function getLangForPage() {
    const raw = root.lang || "";
    const lang = raw.split("-")[0].toLowerCase();
    const key = /^zh-(Hant|TW|HK|MO)/i.test(raw) ? "tw"
      : lang === "zh" ? "cn"
      : ({ ja: "jp", ko: "kr" })[lang] || lang;
    pageLang = langWords[key] ? key : "en";
  }

  const svgComments = `M80 27H12A12 12 90 0 0 0 39v42a12 12 90 0 0 12 12h12v20a2 2 90 0 0 3.4 2L47 93h33a12
  12 90 0 0 12-12V39a12 12 90 0 0-12-12zM20 47h26a2 2 90 1 1 0 4H20a2 2 90 1 1 0-4zm52 28H20a2 2 90 1 1 0-4h52a2 2 90
  1 1 0 4zm0-12H20a2 2 90 1 1 0-4h52a2 2 90 1 1 0 4zm36-58H40a12 12 90 0 0-12 12v6h52c9 0 16 7 16 16v42h0v4l7 7a2 2 90
  0 0 3-1V71h2a12 12 90 0 0 12-12V17a12 12 90 0 0-12-12z`.trim();
  const svgVideos = `M89 10c0-4-3-7-7-7H7c-4 0-7 3-7 7v70c0 4 3 7 7 7h75c4 0 7-3 7-7V10zm-62 2h13v10H27V12zm-9
  66H9V68h9v10zm0-56H9V12h9v10zm22 56H27V68h13v10zm-3-25V36c0-2 2-3 4-2l12 8c2 1 2 4 0 5l-12 8c-2 1-4 0-4-2zm25
  25H49V68h13v10zm0-56H49V12h13v10zm18 56h-9V68h9v10zm0-56h-9V12h9v10z`.trim();
  const svgInfo = `M30 0C13.3 0 0 13.3 0 30s13.3 30 30 30 30-13.3 30-30S46.7 0 30 0zm6.2 46.6c-1.5.5-2.6
  1-3.6 1.3a10.9 10.9 0 0 1-3.3.5c-1.7 0-3.3-.5-4.3-1.4a4.68 4.68 0 0 1-1.6-3.6c0-.4.2-1 .2-1.5a20.9 20.9 90 0 1
  .3-2l2-6.8c.1-.7.3-1.3.4-1.9a8.2 8.2 90 0 0 .3-1.6c0-.8-.3-1.4-.7-1.8s-1-.5-2-.5a4.53 4.53 0 0 0-1.6.3c-.5.2-1
  .2-1.3.4l.6-2.1c1.2-.5 2.4-1 3.5-1.3s2.3-.6 3.3-.6c1.9 0 3.3.6 4.3 1.3s1.5 2.1 1.5 3.5c0 .3 0 .9-.1 1.6a10.4 10.4
  90 0 1-.4 2.2l-1.9 6.7c-.2.5-.2 1.1-.4 1.8s-.2 1.3-.2 1.6c0 .9.2 1.6.6 1.9s1.1.5 2.1.5a6.1 6.1 90 0 0 1.5-.3 9 9 90
  0 0 1.4-.4l-.6 2.2zm-3.8-35.2a1 1 0 010 8.6 1 1 0 010-8.6z`.trim();
  const svgPlayList = "M0 3h12v2H0zm0 4h12v2H0zm0 4h8v2H0zm16 0V7h-2v4h-4v2h4v4h2v-4h4v-2z";
  const svgNS = "http://www.w3.org/2000/svg";

  const svgElm = (w, h, vw, vh, d, stroke) => {
    const svg = doc.createElementNS(svgNS, "svg");
    const attrs = { width: w, height: h, viewBox: `0 0 ${vw} ${vh}`, preserveAspectRatio: "xMidYMid meet" };
    if (stroke) {
      Object.assign(attrs, { stroke: "currentColor", "stroke-width": 6, "stroke-linecap": "round", "vector-effect": "non-scaling-size" });
    }
    for (const k in attrs) svg.setAttribute(k, attrs[k]);
    const path = doc.createElementNS(svgNS, "path");
    path.setAttribute("d", d);
    svg.append(path);
    return svg;
  };
  const htmlElm = (tag, attrs, ...children) => {
    const node = doc.createElement(tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    node.append(...children);
    return node;
  };

  const tabDefs = [
    [1, "info", false, 60, svgInfo, 0],
    [3, "comments", false, 120, svgComments, -1],
    [4, "videos", false, 90, svgVideos, 1],
    [5, "list", true, 20, svgPlayList, 2]
  ];
  const fontDefs = [["plus", "A+", "M12 25H38M25 12V38"], ["minus", "A−", "M12 25h26"]];
  const zoomKey = id => "tyt-zoom-" + id;

  function buildTabs() {
    const bar = htmlElm("div", { id: "material-tabs", role: "tablist" });
    const content = htmlElm("div", { class: "tab-content" });
    for (const [num, name, hidden, vb, icon, wIdx] of tabDefs) {
      const btnId = "tab-btn" + num;
      const panelId = "tab-" + name;
      const label = wIdx >= 0 ? htmlElm("span", {}, getWord(wIdx)) : htmlElm("span", { id: "tyt-cm-count" });
      const font = htmlElm("div", { class: "font-size-right" }, ...fontDefs.map(([cls, aria, d]) =>
        htmlElm("button", { type: "button", class: "font-size-btn font-size-" + cls, "aria-label": aria, "tyt-di": "8rdLQ" },
          svgElm(12, 12, 50, 50, d, true))
      ));
      const ripple = htmlElm("paper-ripple", { class: "style-scope yt-icon-button" },
        htmlElm("div", { id: "background", class: "style-scope paper-ripple", style: "opacity:0;" }),
        htmlElm("div", { id: "waves", class: "style-scope paper-ripple" }));
      bar.append(htmlElm("a", {
        id: btnId, "tyt-di": "q9Kjc", [A_TAB_CONTENT]: "#" + panelId,
        class: hidden ? "tab-btn " + C_BTN_HIDDEN : "tab-btn",
        role: "tab", tabindex: "0", "aria-selected": "false", "aria-controls": panelId
      }, svgElm(16, 16, vb, vb, icon), label, ripple, font));

      const panel = htmlElm("div", {
        id: panelId, class: "tab-content-cld tab-content-hidden", "tyt-hidden": "",
        "userscript-scrollbar-render": "", role: "tabpanel", "aria-labelledby": btnId
      });
      const saved = Number(readStore("localStorage", zoomKey(panelId)));
      if (saved >= 0.5 && saved <= 2) panel.style.zoom = String(Math.round(saved * 10) / 10);
      content.append(panel);
    }
    return htmlElm("div", { id: "right-tabs" }, htmlElm("tabview-view-pos-thead", {}), htmlElm("header", {}, bar), content);
  }

  // Avoid invoking our own Polymer hooks while moving live renderers.
  let inPageRearrange = false;
  function rearrange(move) {
    const prev = inPageRearrange;
    inPageRearrange = true;
    try { return move(); }
    finally { inPageRearrange = prev; }
  }

  function place(panel, node) {
    if (!panel || !node || panel.contains(node)) return false;
    rearrange(() => panel.replaceChildren(node));
    return true;
  }

  function secondaryInnerFn(cb) {
    const inner = qs("#secondary-inner");
    const wrapper = inner?.querySelector(":scope > #secondary-inner-wrapper");
    if (!wrapper) return cb();
    inner.id = "secondary-inner-";
    wrapper.id = "secondary-inner";
    try { return cb(); }
    finally {
      inner.id = "secondary-inner";
      wrapper.id = "secondary-inner-wrapper";
    }
  }

  const ytBtnCancelTheater = () => {
    if (elements.flexy && hasA(elements.flexy, "theater")) {
      qs(`${T_FLEXY} #ytd-player button.ytp-size-button`)?.click();
    }
  };

  function setChatCollapsed(collapsed) {
    const chat = elements.chat?.isConnected ? elements.chat
      : [...qsa(S_CHAT)].sort((a, b) => b.getElementsByTagName("*").length - a.getElementsByTagName("*").length)[0];
    const cnt = insp(chat);
    if (typeof cnt?.collapsed === "boolean") {
      cnt.setCollapsedState?.({ setLiveChatCollapsedStateAction: { collapsed } });
      if (cnt.collapsed !== collapsed) cnt.collapsed = collapsed;
      if (cnt.collapsed === collapsed) return;
      if (cnt.isHiddenByUser === !collapsed) {
        cnt.isHiddenByUser = collapsed;
        cnt.collapsed = collapsed;
      }
    }
    if (chat && hasA(chat, A_COLLAPSED) !== collapsed) {
      (qs("#show-hide-button .yt-spec-touch-feedback-shape", chat) ||
        qs("#show-hide-button ytd-toggle-button-renderer", chat))?.click();
    }
  }

  const setPlaylistCollapsed = collapsed => {
    const cnt = insp(elements.playlist);
    if (cnt && typeof cnt.collapsed === "boolean") cnt.collapsed = collapsed;
  };

  const getPanelId = p => {
    const d = insp(p).data;
    return d?.panelIdentifier || d?.identifier?.tag || d?.targetId || getA(p, A_TID);
  };

  function hideEgmPanels(panels) {
    const actions = [];
    for (const p of panels) {
      const panelIdentifier = getPanelId(p);
      if (panelIdentifier) actions.push({ hideEngagementPanelEndpoint: { panelIdentifier } });
    }
    if (actions.length) {
      insp(elements.flexy)?.resolveCommand?.({
        signalServiceEndpoint: { signal: "CLIENT_SIGNAL", actions }
      }, {}, false);
    }
  }

  const ytBtnCloseEngagementPanels = () => {
    hideEgmPanels([...qsa(`${T_FLEXY}[tyt-tab] #panels.${T_FLEXY} ${T_EGM}[${A_TID}][${A_VIS}]:not(${S_HIDDEN})`)]
      .filter(p => getA(p, A_VIS) === V_EXPANDED && !p.closest(S_HIDDEN)));
  };

  const jobs = new Map();
  function schedule(task) {
    const token = Symbol();
    jobs.set(task, token);
    Promise.resolve().then(() => {
      if (jobs.get(task) === token) return task(token);
    }).catch(console.warn);
  }

  let watchPaused = false;
  let hasNavigated = false;
  let initTabTimer = 0;
  let commentsReady, infoReady;
  let isRightTabsInserted = false;
  const videosElementProvidedPromise = deferred();
  const navigateFinishedPromise = deferred();
  const rightTabsProvidedPromise = deferred();
  const infoExpanderElementProvidedPromise = deferred();

  const observeWatch = (observer, target, opts) => {
    if (!watchPaused && target) observer.observe(target, opts);
  };

  // Global detector for external YouTube Live Stream Theater Mode extension.
  const pluginAttributes = {
    attributeFilter: ["data-ytlstm-new-layout", "data-ytlstm-overlay-text-shadow", "data-ytlstm-theater-mode"]
  };
  const pluginDetectObserver = makeMO(() => {
    if (elements.flexy) setAttr(elements.flexy, "tyt-external-ytlstm", qs("[data-ytlstm-theater-mode]") ? "1" : "0");
    root.classList.add("external-ytlstm");
  });
  pluginDetectObserver.observe(root, pluginAttributes);
  if (doc.body) pluginDetectObserver.observe(doc.body, pluginAttributes);
  navigateFinishedPromise.then(() => { if (doc.body) pluginDetectObserver.observe(doc.body, pluginAttributes); });

  const funcCanCollapse = function() {
    const c = this.content || this.$.content;
    this.canToggle = this.shouldUseNumberOfLines && (this.alwaysCollapsed || this.collapsed || this.isToggled === false)
      ? this.alwaysToggleable || this.isToggled || (c && c.offsetHeight < c.scrollHeight)
      : this.alwaysToggleable || this.isToggled || (c && c.scrollHeight > this.collapsedHeight);
  };

  const aoChatAttrChangeFn = () => {
    const { chat, flexy } = elements;
    if (!chat || !flexy) return;
    const collapsed = hasA(chat, A_COLLAPSED);
    togA(flexy, "tyt-chat-collapsed", collapsed);
    setAttr(flexy, "tyt-chat", collapsed ? "-" : "+");
  };
  const aoPlayListAttrChangeFn = () => {
    const list = elements.playlist;
    if (elements.flexy) {
      togA(elements.flexy, "tyt-playlist-expanded", !!list && !list.closest(S_HIDDEN) && !hasA(list, A_COLLAPSED));
    }
  };
  const aoChat = makeMO(() => schedule(aoChatAttrChangeFn));
  const aoPlayList = makeMO(() => schedule(aoPlayListAttrChangeFn));

  async function syncCommentsTab(cm) {
    const lockId = commentsReady = Symbol();
    await rightTabsProvidedPromise;
    if (commentsReady !== lockId || elements.comments !== cm || !cm.isConnected) return;
    const panel = tabs?.isConnected ? qs(P_COMMENTS, tabs) : qs(P_COMMENTS);
    if (panel && !cm.closest("#right-tabs")) place(panel, cm);
    else if (cm.closest("#right-tabs")) schedule(removeKeepCommentsScroller);
    if (cm.closest(P_COMMENTS)) {
      qs(S_CM_BTN)?.classList.toggle(C_BTN_HIDDEN, !!cm.closest(S_HIDDEN));
      switchToDefaultCommentsTab();
      const hdr = qs(T_CM_HDR, cm);
      if (hdr && !hasA(hdr, A_H_FIELD)) deferRun(onCommentsHeaderDataChanged, hdr);
    }
  }

  const aoComment = makeMO(mutations => {
    const cm = elements.comments;
    const flexy = elements.flexy;
    if (!cm) return;
    if (mutations.some(m => m.target === cm && m.attributeName === A_HIDDEN)) {
      if (!hasA(cm, A_HIDDEN)) deferRun(settingCommentsVideoId, cm);
      schedule(removeKeepCommentsScroller);
    }
    if (flexy && mutations.some(m => m.target === cm)) {
      const st = +getA(cm, A_CM_STATUS);
      if (st === 2) setAttr(flexy, A_CM_DISABLED, "");
      else if (st === 1) delA(flexy, A_CM_DISABLED);
      schedule(checkCommentsShouldBeHidden);
      syncCommentsTab(cm);
    }
  });

  const ioComment = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const cnt = insp(target);
      if (isIntersecting && isEl(target) && isFn(cnt.calculateCanCollapse)) {
        jobs.delete(removeKeepCommentsScroller);
        cnt.calculateCanCollapse(true);
        setAttr(target, "io-intersected", "");
        if (elements.flexy && !hasA(elements.flexy, A_KEEP_CM)) setAttr(elements.flexy, A_KEEP_CM, "");
      } else if (hasA(target, "io-intersected")) {
        delA(target, "io-intersected");
      }
    }
  }, { threshold: [0], rootMargin: "32px" });

  let bFixForResizedTabLater = false;
  let lastRoRightTabsWidth = 0;
  const roRightTabs = new ResizeObserver(entries => {
    const entry = entries[entries.length - 1];
    const box = entry.borderBoxSize?.[0] ?? entry.borderBoxSize;
    const width = Math.round(box?.inlineSize ?? entry.contentRect.width);
    if (lastRoRightTabsWidth !== width) {
      lastRoRightTabsWidth = width;
      if (tabAStatus & S_TAB) {
        bFixForResizedTabLater = false;
        deferRun(fixForTabDisplay, 1);
      } else {
        bFixForResizedTabLater = true;
      }
    }
  });

  let lastPanel = "";
  let lastTab = "";
  let defaultCommentsPending = true;
  let tabs;

  function switchToTab(activeLink) {
    const flexy = elements.flexy;
    if (!flexy) return;
    if (typeof activeLink === "string") activeLink = qs(`a[${A_TAB_CONTENT}="${activeLink}"]`) || null;
    for (const link of qsa(`#material-tabs a[${A_TAB_CONTENT}]`)) {
      const content = qs(getA(link, A_TAB_CONTENT));
      if (!content) continue;
      const active = link === activeLink;
      link.classList.toggle("active", active);
      link.setAttribute("aria-selected", String(active));
      content.classList.toggle("tab-content-hidden", !active);
      togA(content, "tyt-hidden", !active);
    }
    const switchingTo = activeLink ? getA(activeLink, A_TAB_CONTENT) : "";
    if (switchingTo) lastTab = lastPanel = switchingTo;
    if (switchingTo === P_COMMENTS) defaultCommentsPending = false;
    if (getA(flexy, "tyt-chat") === "") delA(flexy, "tyt-chat");
    setAttr(flexy, "tyt-tab", switchingTo);
    if (switchingTo) {
      bFixForResizedTabLater = false;
      deferRun(fixForTabDisplay, 0);
    }
  }

  const S_THEATER = 1, S_TAB = 2, S_CHAT_OFF = 4, S_CHAT_ON = 8;
  const S_TWO_COL = 16, S_PANEL = 32, S_FS = 64, S_LIST = 128, S_YTLSTM = 4096;
  let tabAStatus = 0;

  function layoutStatus(flexy) {
    const chat = getA(flexy, "tyt-chat");
    return (hasA(flexy, "theater") ? S_THEATER : 0)
      | (getA(flexy, "tyt-tab") ? S_TAB : 0)
      | (chat === "-" ? S_CHAT_OFF : chat === "+" ? S_CHAT_ON : 0)
      | (hasA(flexy, "is-two-columns_") ? S_TWO_COL : 0)
      | (hasA(flexy, A_EGM) ? S_PANEL : 0)
      | (doc.fullscreenElement ? S_FS : 0)
      | (hasA(flexy, "tyt-playlist-expanded") ? S_LIST : 0)
      | (getA(flexy, "tyt-external-ytlstm") === "1" ? S_YTLSTM : 0);
  }

  const updateChatLocation498 = function() {
    if (this.is !== "ytd-watch-grid") {
      secondaryInnerFn(() => {
        this.updatePageMediaQueries();
        this.schedulePlayerSizeUpdate_();
      });
    }
  };

  // Mirror metadata cards with data-identity guard to prevent redundant re-renders.
  const mirrorObservers = new Map();
  function releaseMirror(source, record) {
    record.observer.disconnect();
    mirrorObservers.delete(source);
  }

  function mirrorCard(source) {
    let record = mirrorObservers.get(source);
    if (!record) {
      const node = doc.createElement(source.localName);
      node.setAttribute("tyt-mirror", "");
      let lastData;
      const refresh = () => {
        const data = insp(source).data;
        if (data && data !== lastData && node.isConnected) {
          lastData = data;
          insp(node).data = { ...data };
        }
      };
      const observer = makeMO(refresh);
      const observe = () => observeWatch(observer, source, MIRROR_OBS);
      observe();
      record = { node, observer, refresh, observe };
      mirrorObservers.set(source, record);
    }
    return record;
  }

  const infoFix = () => {
    const infoExp = elements.infoExpander;
    const container = infoExp?.parentNode || qs(P_INFO);
    const flexy = elements.flexy;
    if (!container || !flexy) return;
    if (infoExp && !infoExp.matches(`${P_INFO} > [class], ${P_INFO} > [${A_MAIN_INFO}]`)) return;
    const sources = new Set();
    for (const card of qsa('ytd-watch-metadata :is([slot="extra-content"], #extra-content) > *', flexy)) {
      if (!card.is) continue;
      const src = insp(card).data ? card : [...qsa(card.is, card.parentNode)].find(el => insp(el).data);
      if (src) sources.add(src);
    }
    for (const [src, rec] of mirrorObservers) {
      if (!sources.has(src)) releaseMirror(src, rec);
    }
    const cards = [...sources].map(mirrorCard);
    const nodes = cards.map(c => c.node);
    if (infoExp) nodes.unshift(infoExp);
    if (nodes.length !== container.childNodes.length || nodes.some((n, i) => n !== container.childNodes[i])) {
      rearrange(() => {
        for (const ch of [...container.childNodes]) if (ch !== infoExp) ch.remove();
        container.append(...cards.map(c => c.node));
      });
    }
    for (const c of cards) c.refresh();
  };

  const layoutFix = () => {
    const wrapper = elements.secondaryWrapper;
    if (!wrapper?.isConnected) return;
    const chat = elements.chat;
    const container = chat?.closest("#columns [tyt-chat-container]");
    const siblings = [...wrapper.parentNode.childNodes].filter(n => n !== wrapper && n !== container);
    const ref = tabs?.parentNode === wrapper ? tabs : null;
    const inPlace = !!container && container.parentNode === wrapper &&
      (!ref || container.nextSibling === ref ||
        Boolean(container.compareDocumentPosition(ref) & Node.DOCUMENT_POSITION_FOLLOWING));
    const moveContainer = !!container && container !== wrapper && !inPlace;
    if (!siblings.length && !moveContainer) return;
    rearrange(() => {
      if (siblings.length) wrapper.prepend(...siblings);
      if (moveContainer) wrapper.insertBefore(container, ref);
    });
    if (moveContainer && wrapper.contains(chat)) insp(chat).urlChanged?.();
  };

  const checkElementExist = (css, exclude) => {
    for (const p of qsa(css)) if (!p.closest(exclude)) return p;
    return null;
  };

  const switchToDefaultCommentsTab = () => {
    const flexy = elements.flexy;
    if (!defaultCommentsPending || !flexy || hasA(flexy, "theater") || hasA(flexy, A_EGM)) return;
    if (checkElementExist(S_LIST_EL, S_EXCLUDED) || checkElementExist(S_CHAT, S_EXCLUDED)) return;
    const btn = qs(`a${S_CM_BTN}:not(.${C_BTN_HIDDEN})`);
    if (btn) switchToTab(btn);
  };

  const panelObservers = new Map();
  const pendingPanels = new Map();
  const changedPanels = new Set();
  const visiblePanels = new Set();
  const panelChanged = host => { changedPanels.add(host); schedule(updateEgmPanels); };
  const releasePendingPanel = host => {
    pendingPanels.get(host)?.disconnect();
    pendingPanels.delete(host);
    delA(host, "tyt-egm-panel-jclmd");
  };

  const removeKeepCommentsScroller = async lockId => {
    await Promise.resolve();
    if (jobs.get(removeKeepCommentsScroller) === lockId && elements.flexy) delA(elements.flexy, A_KEEP_CM);
  };

  const updateEgmPanels = async lockId => {
    await navigateFinishedPromise;
    if (lockId !== jobs.get(updateEgmPanels)) return;
    syncEgmPanels();
  };

  function syncEgmPanels() {
    const flexy = elements.flexy;
    if (!flexy) return;
    let targetVisible = null;
    for (const panel of changedPanels) {
      const visible = flexy.contains(panel) && getA(panel, A_VIS) === V_EXPANDED && !panel.closest(S_HIDDEN);
      if (!visible) {
        visiblePanels.delete(panel);
      } else {
        const newlyVisible = !visiblePanels.has(panel);
        visiblePanels.add(panel);
        if (newlyVisible && (!targetVisible ||
            (targetVisible.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING))) {
          targetVisible = panel;
        }
      }
    }
    changedPanels.clear();
    if (targetVisible && visiblePanels.size > 1) {
      hideEgmPanels([...visiblePanels].filter(p => p !== targetVisible));
    }
    togA(flexy, A_EGM, visiblePanels.size > 0);
  }

  let tmpLastVideoId = "";
  const getCurrentVideoId = () => {
    const flexy = elements.flexy;
    const cnt = insp(flexy);
    return typeof cnt?.videoId === "string" ? cnt.videoId
      : typeof flexy?.videoId === "string" ? flexy.videoId
      : flexy ? (getA(flexy, "video-id") || "") : "";
  };

  function fixInlineExpanderDisplay(cnt) {
    for (const name of ["updateIsAttributedExpanded", "updateIsFormattedExpanded", "updateTextOnSnippetTypeChange", "updateStyles"]) {
      try { cnt?.[name]?.(); } catch {}
    }
  }

  const setExpand = cnt => {
    if (!cnt) return;
    if (isFn(cnt.set)) cnt.set("isExpanded", true);
    else if (cnt.isExpanded === false) cnt.isExpanded = true;
    else return;
    cnt.isExpandedChanged?.();
  };

  const cloneMethods = {
    updateTextOnSnippetTypeChange() {
      if (this.isExpanded === true) this.isExpanded = false;
      setExpand(this);
      if (this.isResetMutation === false) this.isResetMutation = true;
    },
    collapse() {},
    computeExpandButtonOffset() { return 0; },
    dataChanged() {}
  };
  const fixedExpanders = new WeakSet();
  function fixInlineExpanderMethods(cnt) {
    if (!cnt || fixedExpanders.has(cnt)) return;
    fixedExpanders.add(cnt);
    Object.assign(cnt, cloneMethods);
    if (typeof cnt.isResetMutation === "boolean") cnt.isResetMutation = true;
    if (typeof cnt.collapseLabel === "string") cnt.collapseLabel = "";
    fixInlineExpanderDisplay(cnt);
  }

  let uploadHost, resizeDeadline;
  const channelResize = new ResizeObserver(entries => {
    if (Date.now() > resizeDeadline) return;
    for (const { target, contentRect } of entries) {
      if (contentRect.width && contentRect.height) {
        target.closest("ytd-watch-metadata.tyt-metadata-hover")?.classList.add("tyt-metadata-hover-resized");
      }
    }
  });
  function channelHover(event) {
    const meta = event.target.closest("ytd-watch-metadata");
    if (!meta) return;
    resizeDeadline = Date.now() + 300;
    meta.classList.remove("tyt-metadata-hover-resized");
    meta.classList.toggle("tyt-metadata-hover", event.type === "pointerenter");
  }
  function bindChannel(flexy) {
    const next = flexy?.querySelector("#primary ytd-watch-metadata #upload-info") || null;
    if (uploadHost === next) { observeWatch(channelResize, next); return; }
    channelResize.disconnect();
    for (const type of ["pointerenter", "pointerleave"]) {
      uploadHost?.removeEventListener(type, channelHover);
      next?.addEventListener(type, channelHover);
    }
    uploadHost = next;
    observeWatch(channelResize, next);
  }

  const invalidFlexyParent = host => {
    if (!isEl(host)) return false;
    const owner = HTMLElement.prototype.closest.call(host, T_FLEXY);
    return !owner || (!!elements.flexy && elements.flexy.isConnected && !elements.flexy.closest(S_HIDDEN) && elements.flexy !== owner);
  };

  const nsTemplateObtain = () => {
    let ns = qs(`${T_FLEXY} noscript[ns-template]`);
    if (!ns) {
      ns = htmlElm("noscript", { "ns-template": "" });
      qs(T_FLEXY)?.appendChild(ns);
    }
    return ns;
  };

  let headerMutationObserver = null;
  let headerParent, headerHost, inlineObserver, inlineHost;
  let headerQueued = false;
  const queueHeaderUpdate = () => {
    if (headerQueued) return;
    headerQueued = true;
    queueMicrotask(() => {
      headerQueued = false;
      if (headerParent?.isConnected) deferredCounterUpdate();
    });
  };

  let layoutDeferred = false;
  const flexyFilters = [
    "theater", "full-bleed-player", "full-bleed-no-max-width-columns", "is-two-columns_",
    "tyt-tab", "tyt-chat", A_EGM, "tyt-playlist-expanded", "tyt-external-ytlstm", "video-id"
  ];
  const FLEXY_OBS = { attributeFilter: flexyFilters };
  let flexyHost, flexyObserver, dirtyLayout = 0;

  const reconcileLayout = flags => {
    const pending = dirtyLayout;
    dirtyLayout |= flags;
    if (pending) return;
    queueMicrotask(() => {
      const work = dirtyLayout;
      dirtyLayout = 0;
      if (watchPaused || !flexyHost?.isConnected) return;
      if (work & 1) {
        checkCommentsShouldBeHidden();
        const vid = getCurrentVideoId();
        if (tmpLastVideoId !== vid) {
          tmpLastVideoId = vid;
          deferRun(updateOnVideoIdChanged);
        }
      }
      if (work & 2) refreshSecondaryInner();
      if (work & 4) tabsStatusCorrection();
    });
  };

  const reconcileRecords = records => {
    let flags = 0;
    for (const { attributeName } of records) {
      flags |= attributeName === "video-id" ? 7 : flexyFilters.indexOf(attributeName) < 4 ? 6 : 4;
    }
    if (flags) reconcileLayout(flags);
  };

  const bindFlexy = (host, force = false) => {
    if (host === flexyHost) {
      if (host && !watchPaused) {
        flexyObserver ||= makeMO(reconcileRecords);
        flexyObserver.observe(host, FLEXY_OBS);
        if (force) reconcileLayout(7);
      }
      return;
    }
    flexyObserver?.disconnect();
    for (const [elm, rec] of mirrorObservers) if (!host?.contains(elm)) releaseMirror(elm, rec);
    for (const panel of panelObservers.keys()) panelChanged(panel);
    flexyHost = host;
    if (!host) return;
    flexyObserver ||= makeMO(reconcileRecords);
    observeWatch(flexyObserver, host, FLEXY_OBS);
    reconcileLayout(7);
  };

  on(doc, "fullscreenchange", () => { if (flexyHost && !watchPaused) reconcileLayout(6); });
  on(doc, "visibilitychange", () => {
    if (!doc.hidden && layoutDeferred && !watchPaused) {
      layoutDeferred = false;
      fixForTabDisplay(0);
    }
  });

  // Per-controller chat iframe readiness waiter; detach/pause/supersede cancels cleanly.
  const pendingChat = new Map();
  const pausedChat = new WeakMap();
  function releaseChat(cnt) {
    pausedChat.delete(cnt);
    pendingChat.get(cnt)?.cancel();
    pendingChat.delete(cnt);
  }

  function resumeChatRequests() {
    for (const host of qsa("ytd-live-chat-frame")) {
      const cnt = insp(host);
      const request = pausedChat.get(cnt);
      if (!request) continue;
      pausedChat.delete(cnt);
      const frame = cnt.chatframe || cnt.$?.chatframe;
      if (frame === request.frame && frame.isConnected && cnt.data && !cnt.collapsed) {
        cnt.urlChangedAsync12(...request.args).catch(console.warn);
      }
    }
  }

  function patchChat(cProto) {
    if (!isFn(cProto.urlChanged) || cProto.urlChanged66 ||
        cProto.urlChangedAsync12 || cProto.urlChanged.length !== 0) return;
    cProto.urlChanged66 = cProto.urlChanged;
    cProto.urlChangedAsync12 = async function(...args) {
      releaseChat(this);
      const frame = this.chatframe || this.$?.chatframe;
      if (!(frame instanceof HTMLIFrameElement) || !this.data || this.collapsed) {
        return this.urlChanged66(...args);
      }
      const host = this.hostElement || this;
      if (watchPaused) {
        if (host.isConnected && frame.isConnected) pausedChat.set(this, { frame, args });
        return;
      }
      let cancel;
      const ready = await new Promise(resolve => {
        let settled = false;
        const finish = ok => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          observer.disconnect();
          resolve(ok);
        };
        const observer = new IntersectionObserver(entries => {
          if (entries.some(({ boundingClientRect: r }) => r.width > 0 && r.height > 0)) finish(true);
        });
        const timer = setTimeout(() => finish(true), 706);
        cancel = () => finish(false);
        pendingChat.set(this, { cancel, frame, args });
        observer.observe(frame);
      });
      if (ready && pendingChat.get(this)?.cancel === cancel) {
        pendingChat.delete(this);
        if (!watchPaused && host.isConnected && frame.isConnected) return this.urlChanged66(...args);
      }
    };
    cProto.urlChanged = function(...args) { return this.urlChangedAsync12(...args); };
  }

  function fixForTabDisplay(isResize) {
    if (doc.hidden) { layoutDeferred = true; return; }
    bFixForResizedTabLater = false;
    for (const el of qsa("[io-intersected]")) {
      try { insp(el).calculateCanCollapse?.(true); } catch {}
    }
    if (isResize || !lastTab) return;
    const active = qs(".tab-content-cld:not(.tab-content-hidden)");
    if (!active) return;
    const cards = "ytd-video-description-infocards-section-renderer, yt-chip-cloud-renderer, ytd-horizontal-card-list-renderer, yt-horizontal-list-renderer";
    for (const node of qsa(lastTab === P_INFO ? cards : "yt-chip-cloud-renderer", active)) {
      try { insp(node).notifyResize?.(); } catch {}
    }
    for (const node of qsa(T_INLINE, active)) {
      insp(node).resize?.(false);
      fixInlineExpanderDisplay(insp(node));
    }
  }

  function patchFlexy(cProto) {
    if (!cProto.updateChatLocation498 && isFn(cProto.updateChatLocation) && cProto.updateChatLocation.length === 0) {
      cProto.updateChatLocation498 = cProto.updateChatLocation;
      cProto.updateChatLocation = updateChatLocation498;
    }
    for (const name of [
      "isTwoColumnsChanged_", "defaultTwoColumnLayoutChanged", "updatePlayerLocation",
      "updateCinematicsLocation", "updatePanelsLocation", "swatcherooUpdatePanelsLocation",
      "updateErrorScreenLocation", "updateFullBleedElementLocations", "updateWatchFeedLocation"
    ]) {
      const orig = cProto[name];
      if (isFn(orig)) cProto[name] = function(...args) { return secondaryInnerFn(() => orig.apply(this, args)); };
    }
  }

  function onVideosAttached(host) {
    if (isEl(host) && host.matches(`#columns #related ${T_VIDEOS}`) &&
        !host.matches(`#right-tabs ${T_VIDEOS}, ${S_HIDDEN} ${T_VIDEOS}`)) {
      onRelatedProvided(host.closest("#related"));
      setAttr(host, "tyt-videos-list", "");
    }
  }

  function onVideosDetached(host) {
    if (hasA(host, "tyt-videos-list")) {
      if (elements.related?.contains(host)) elements.related = null;
      delA(host, "tyt-videos-list");
    }
  }

  function settingCommentsVideoId(host) {
    if (!isEl(host) || !host.classList.length || host.closest("noscript")) return;
    const cnt = insp(host);
    if (elements.comments !== host || !host.isConnected || cnt.isAttached !== true || !cnt.data || cnt.hidden !== false) return;
    const vid = insp(elements.flexy)?.videoId;
    if (vid) setAttr(host, A_CM_VID, vid);
    else delA(host, A_CM_VID);
  }

  function checkCommentsShouldBeHidden() {
    const { comments: cm, flexy } = elements;
    if (!cm || !flexy || hasA(cm, A_HIDDEN)) return;
    const vid = insp(flexy).videoId;
    const cVid = typeof vid === "string" && getA(cm, A_CM_VID);
    if (cVid && cVid !== vid) setAttr(cm, A_HIDDEN, "");
  }

  function onCommentsDataChanged([host, passedData]) {
    if (!host || !hasA(host, A_CM_AREA)) return;
    const contents = (passedData ?? insp(host)?.data)?.contents;
    const status = contents?.length === 1 && contents[0]?.messageRenderer ? 2
      : contents?.length >= 1 && contents[0]?.commentThreadRenderer ? 1 : 0;
    if (status) setAttr(host, A_CM_STATUS, status);
    else delA(host, A_CM_STATUS);
    deferRun(settingCommentsVideoId, host);
  }

  function patchComments(cProto) {
    cProto._createPropertyObserver?.("data", "_dataChanged498", void 0);
    cProto._dataChanged498 = function(data) {
      deferRun(onCommentsDataChanged, [this.hostElement || this, data]);
    };
  }

  function onCommentsAttached(host) {
    if (!host || host.id !== "comments" || hasA(host, "engagement-panel")) return;
    if (elements.comments !== host) aoComment.disconnect();
    elements.comments = host;
    deferRun(settingCommentsVideoId, host);
    observeWatch(aoComment, host, CM_OBS);
    setAttr(host, A_CM_AREA, "");
    syncCommentsTab(host);
  }

  function onCommentsDetached(host) {
    if (!hasA(host, A_CM_AREA)) return;
    delA(host, A_CM_AREA);
    if (elements.comments !== host) return;
    aoComment.disconnect();
    elements.comments = null;
    qs(S_CM_BTN)?.classList.add(C_BTN_HIDDEN);
    schedule(removeKeepCommentsScroller);
  }

  function findWatchComments(flexy) {
    if (!flexy) return null;
    const cur = elements.comments;
    if (cur?.isConnected && flexy.contains(cur) && !cur.closest("noscript") && !hasA(cur, "engagement-panel")) {
      return cur;
    }
    for (const node of qsa("ytd-comments#comments", flexy)) {
      if (!node.closest("noscript") && !hasA(node, "engagement-panel")) return node;
    }
    return null;
  }

  function adoptComments(flexy = elements.flexy) {
    const cm = findWatchComments(flexy);
    if (!cm) return;
    if (elements.comments !== cm || !hasA(cm, A_CM_AREA)) {
      onCommentsAttached(cm);
    } else {
      observeWatch(aoComment, cm, CM_OBS);
      syncCommentsTab(cm);
    }
    if (tabs?.isConnected && cm.isConnected && !cm.closest("#right-tabs")) {
      place(qs(P_COMMENTS, tabs), cm);
      qs(S_CM_BTN)?.classList.toggle(C_BTN_HIDDEN, !!cm.closest(S_HIDDEN));
      switchToDefaultCommentsTab();
    }
    const hdr = cm.closest(P_COMMENTS) && qs(T_CM_HDR, cm);
    if (hdr && !hasA(hdr, A_H_FIELD)) deferRun(onCommentsHeaderDataChanged, hdr);
  }

  let belowRoot = null;
  const rescueComments = () => { if (!watchPaused && elements.flexy) adoptComments(elements.flexy); };
  const belowObserver = makeMO(() => {
    if (watchPaused || !elements.flexy || !belowRoot?.isConnected) return;
    for (const box of belowRoot.children) {
      if (box.classList?.contains("box")) belowObserver.observe(box, { childList: true });
    }
    if (qs("ytd-comments#comments", belowRoot)) schedule(rescueComments);
  });

  function bindBelow(flexy) {
    belowObserver.disconnect();
    belowRoot = flexy ? qs("#below", flexy) : null;
    if (!belowRoot || watchPaused) return;
    belowObserver.observe(belowRoot, { childList: true });
    for (const box of belowRoot.children) {
      if (box.classList?.contains("box")) belowObserver.observe(box, { childList: true });
    }
  }

  function patchCommentsHeader(cProto) {
    if (!cProto.dataChanged498 && isFn(cProto.dataChanged)) {
      cProto.dataChanged498 = cProto.dataChanged;
      cProto.dataChanged = function() {
        deferRun(onCommentsHeaderDataChanged, this.hostElement || this);
        return this.dataChanged498();
      };
    }
  }

  function onCommentsHeaderAttached(host) {
    if (!host?.classList.contains("ytd-item-section-renderer")) return;
    if (host === qs(`[${A_CM_AREA}] ${T_CM_HDR}`) || host.parentNode?.querySelector?.(`[${A_H_FIELD}]`)) {
      setAttr(host, A_H_FIELD, "");
    }
  }

  function onCommentsHeaderDetached(host) {
    if (host === headerHost) {
      headerMutationObserver?.disconnect();
      headerHost = headerParent = null;
    }
    if (hasA(host, A_CM_CNT)) {
      delA(host, A_CM_CNT);
      const cmCount = qs("#tyt-cm-count");
      if (cmCount && !qs(`${P_COMMENTS} ${T_CM_HDR}[${A_CM_CNT}]`)) cmCount.textContent = "";
    }
    delA(host, A_H_FIELD);
  }

  function onCommentsHeaderDataChanged(host) {
    if (!isEl(host) || !host.classList.length || host.closest("noscript")) return;
    const isTarget = (insp(host) && host.closest(P_COMMENTS) && qs(`${P_COMMENTS} ${T_CM_HDR}`) === host) ||
      !!host.parentNode?.querySelector?.(`[${A_H_FIELD}]`);
    if (isTarget) {
      setAttr(host, A_H_FIELD, "");
      if (elements.flexy) delA(elements.flexy, A_CM_DISABLED);
    }
    if (hasA(host, A_H_FIELD) && host.isConnected) {
      headerMutationObserver ||= makeMO(queueHeaderUpdate);
      headerHost = host;
      if (headerParent !== host.parentNode) {
        headerMutationObserver.disconnect();
        headerParent = host.parentNode;
        observeWatch(headerMutationObserver, headerParent, { childList: true });
      }
      queueHeaderUpdate();
    }
  }

  function deferredCounterUpdate() {
    const nodes = qsa(`${P_COMMENTS} ${T_CM_HDR}[class]`);
    if (nodes.length !== 1) return;
    const host = nodes[0];
    const data = insp(host).data;
    if (!data) return;
    const runs = data.commentsCount?.runs?.length ? data.commentsCount.runs : data.countText?.runs || [];
    let best = "";
    let digits = -1;
    for (const { text } of runs) {
      const count = text.replace(/\D/g, "").length;
      if (count > digits) { digits = count; best = text; }
    }
    const cmCount = qs("#tyt-cm-count");
    if (best) {
      setAttr(host, A_CM_CNT, "");
      if (cmCount && cmCount.textContent !== best.trim()) cmCount.textContent = best.trim();
    } else {
      delA(host, A_CM_CNT);
      if (cmCount) cmCount.textContent = "";
    }
  }

  function patchExpander(cProto) {
    if (!cProto.calculateCanCollapse498 && isFn(cProto.calculateCanCollapse)) {
      cProto.calculateCanCollapse498 = cProto.calculateCanCollapse;
      cProto.calculateCanCollapse = funcCanCollapse;
    }
    if (!cProto.childrenChanged498 && isFn(cProto.childrenChanged)) {
      cProto.childrenChanged498 = cProto.childrenChanged;
      cProto.childrenChanged = function() {
        deferRun(onExpanderChildrenChanged, this.hostElement || this);
        return this.childrenChanged498();
      };
    }
  }

  function onExpanderChildrenChanged(host) {
    if (host instanceof Node && hasA(host, A_HIDDEN) && hasA(host, A_MAIN_INFO) && host.firstElementChild) {
      delA(host, A_HIDDEN);
    }
  }

  function onExpanderAttached(host) {
    if (isEl(host) && host.matches(`[${A_CM_AREA}] #contents ${T_EXP}#expander`) &&
        !host.matches(`${S_HIDDEN} ${T_EXP}#expander`)) {
      setAttr(host, A_CM_ENTRY, "");
      observeWatch(ioComment, host);
    }
  }

  function onExpanderDetached(host) {
    if (hasA(host, A_CM_ENTRY)) {
      ioComment.unobserve(host);
      delA(host, A_CM_ENTRY);
    }
  }

  const expansionKey = "__$tmp_UseAutoExpandInfoDesc$__";
  async function onDescBodyAttached(host) {
    if (isEl(host) && isPageDOM(host, "[tyt-info-renderer]") && !hasA(host, A_MAIN_INFO)) {
      elements.infoExpander = host;
      infoExpanderElementProvidedPromise.resolve();
      setAttr(host, A_MAIN_INFO, "");
      const lockId = infoReady = Symbol();
      await rightTabsProvidedPromise;
      if (infoReady !== lockId || elements.infoExpander !== host || !host.isConnected) return;
      host.classList.add(A_MAIN_INFO);
      const inlineExp = qs(T_INLINE, host);
      if (inlineHost !== inlineExp) {
        inlineObserver?.disconnect();
        inlineHost = inlineExp;
        if (inlineHost) {
          const cnt = insp(inlineHost);
          if (readStore("sessionStorage", expansionKey) && !cnt.isExpanded) setExpand(cnt);
          fixInlineExpanderMethods(cnt);
          fixInlineExpanderDisplay(cnt);
          inlineObserver = makeMO(records => {
            if (inlineHost !== inlineExp || elements.infoExpander !== host) return;
            if (records.some(r => r.target === inlineHost && r.attributeName === A_IS_EXP)) {
              writeStore("sessionStorage", expansionKey, hasA(inlineHost, A_IS_EXP) ? "1" : "");
            }
            const cur = insp(inlineHost);
            if (readStore("sessionStorage", expansionKey) && !cur.isExpanded) setExpand(cur);
            fixInlineExpanderMethods(cur);
          });
          observeWatch(inlineObserver, inlineHost, INLINE_OBS);
        }
      }
      if (!host.closest("#right-tabs")) place(qs(P_INFO), host);
      else qs(`[${A_TAB_CONTENT}="${P_INFO}"]`)?.classList.toggle(C_BTN_HIDDEN, !elements.infoExpander?.closest(P_INFO));
      schedule(infoFix);
    }
    if (!isEl(host) || !host.classList.length || host.closest("noscript") || !host.isConnected) return;
    if (!isPageDOM(host, `${P_INFO} [${A_MAIN_INFO}]`) && !host.closest(P_INFO)) {
      let mirror = qs(`${T_DESC}[tyt-info-renderer]`);
      if (!mirror) {
        mirror = htmlElm(T_DESC, { "tyt-info-renderer": "" });
        nsTemplateObtain()?.appendChild(mirror);
      }
      insp(mirror).data = { ...insp(host).data };
      fixInlineExpanderMethods(insp(qs(T_INLINE, mirror)));
      elements.infoExpanderRendererBack = host;
      elements.infoExpanderRendererFront = mirror;
      host.setAttribute("tyt-info-renderer-back", "");
      mirror.setAttribute("tyt-info-renderer-front", "");
    }
  }

  function onDescBodyDetached(host) {
    if (!hasA(host, A_MAIN_INFO)) return;
    if (elements.infoExpander === host) {
      elements.infoExpander = null;
      inlineObserver?.disconnect();
      inlineHost = null;
    }
    delA(host, A_MAIN_INFO);
  }

  function onChatAttached(host) {
    if (!host || host.id !== "chat" || !host.isConnected) return;
    if (qs(`#columns.style-scope.${T_FLEXY} ${S_CHAT}`) !== host) return;
    if (elements.chat !== host) aoChat.disconnect();
    elements.chat = host;
    observeWatch(aoChat, host, CHAT_OBS);
    setAttr(host, A_CHAT_ACTIVE, elements.flexy instanceof Element ? "CF" : "C");
    const container = host.closest("#chat-container") || host;
    if (container && !hasA(container, "tyt-chat-container")) {
      for (const prev of qsa("[tyt-chat-container]")) delA(prev, "tyt-chat-container");
      setAttr(container, "tyt-chat-container", "");
    }
    schedule(aoChatAttrChangeFn);
    schedule(layoutFix);
  }

  function onChatDetached(host) {
    releaseChat(insp(host));
    if (!hasA(host, A_CHAT_ACTIVE)) return;
    delA(host, A_CHAT_ACTIVE);
    if (elements.chat !== host) return;
    aoChat.disconnect();
    elements.chat = null;
    if (elements.flexy) {
      delA(elements.flexy, "tyt-chat-collapsed");
      setAttr(elements.flexy, "tyt-chat", "");
    }
  }

  const egmSel = `#panels.${T_FLEXY} > ${T_EGM}`;
  function bindEgmPanelTarget(host) {
    if (!host.isConnected || !host.matches(`${egmSel}[${A_TID}][${A_VIS}]`)) return;
    setAttr(host, "tyt-egm-panel", "");
    panelChanged(host);
    if (panelObservers.has(host)) return;
    const obs = makeMO(() => panelChanged(host));
    panelObservers.set(host, obs);
    observeWatch(obs, host, PANEL_OBS);
  }

  function onEgmPanelAttached(host, immediate = false) {
    if (!host.matches(egmSel)) return;
    if (!hasA(host, A_TID) && getA(host, A_VIS)?.includes("ENGAGEMENT_PANEL_VISIBILITY_")) {
      host.setAttribute(A_TID, "tid051-" + crypto.randomUUID());
    }
    if (hasA(host, A_TID) && hasA(host, A_VIS)) {
      if (immediate) bindEgmPanelTarget(host);
      else deferRun(bindEgmPanelTarget, host);
    } else {
      host.setAttribute("tyt-egm-panel-jclmd", "");
      if (!pendingPanels.has(host)) {
        const obs = makeMO(() => {
          if (!hasA(host, A_TID) || !hasA(host, A_VIS)) return;
          releasePendingPanel(host);
          bindEgmPanelTarget(host);
        });
        pendingPanels.set(host, obs);
        observeWatch(obs, host, PEND_OBS);
      }
    }
  }

  function onEgmPanelDetached(host) {
    if (hasA(host, "tyt-egm-panel")) {
      panelObservers.get(host)?.disconnect();
      panelObservers.delete(host);
      changedPanels.delete(host);
      visiblePanels.delete(host);
      delA(host, "tyt-egm-panel");
      schedule(updateEgmPanels);
    } else if (hasA(host, "tyt-egm-panel-jclmd")) {
      releasePendingPanel(host);
    }
  }

  function onPlaylistAttached(host) {
    if (elements.playlist !== host) aoPlayList.disconnect();
    elements.playlist = host;
    observeWatch(aoPlayList, host, LIST_OBS);
    schedule(aoPlayListAttrChangeFn);
  }

  function onPlaylistDetached(host) {
    if (elements.playlist === host) {
      aoPlayList.disconnect();
      elements.playlist = null;
      schedule(aoPlayListAttrChangeFn);
    }
  }

  function onRelatedProvided(target) {
    if (!target || target.closest(S_HIDDEN)) return;
    elements.related = target;
    videosElementProvidedPromise.resolve();
    if (isRightTabsInserted && !watchPaused) reconcileLayout(6);
  }

  function refreshSecondaryInner() {
    const flexy = elements.flexy;
    if (flexy?.matches(`${T_FLEXY}[theater][full-bleed-player]:not([full-bleed-no-max-width-columns])`)) {
      setAttr(flexy, "full-bleed-no-max-width-columns", "");
    }
    mountTabs();
  }

  function twoColumnChanged10() {
    for (const cont of qsa(`#tab-videos ${T_VIDEOS} ytd-continuation-item-renderer`)) {
      if (cont.closest(S_HIDDEN)) continue;
      const cnt = insp(cont);
      if (cnt.showButton === true) {
        cnt.showButton = false;
        (cnt.ytRendererBehavior || cnt).invalidate?.(false);
      }
    }
  }

  function tabsStatusCorrection() {
    const flexy = elements.flexy;
    if (!flexy) return;
    const p = tabAStatus;
    const q = layoutStatus(flexy);
    if (p === q) return;
    const tr = (m, from, to) => (p & m) === from && (q & m) === to;
    const closeTab = () => { switchToTab(null); actioned = true; };
    const hideChat = () => { setChatCollapsed(true); actioned = true; };
    let resetForPanel = false;
    let actioned = false;
    let special = 0;

    if (root.classList.contains("external-ytlstm")) {
      const mY = S_THEATER | S_TAB | S_CHAT_OFF | S_CHAT_ON | S_TWO_COL | S_YTLSTM;
      if (q & S_FS) {
      } else if (tr(mY, S_THEATER | S_CHAT_ON | S_TWO_COL | S_YTLSTM, S_THEATER | S_CHAT_OFF | S_TWO_COL | S_YTLSTM)) {
        special = 3;
      } else if ((q & (S_THEATER | S_TWO_COL)) === (S_THEATER | S_TWO_COL) && qs("[data-ytlstm-theater-mode]")) {
        special = 1;
      } else if ((q & (S_THEATER | S_CHAT_ON | S_TWO_COL)) === (S_THEATER | S_CHAT_ON | S_TWO_COL) &&
          qs('[is-two-columns_][theater][tyt-chat="+"]')) {
        special = 2;
      }
    }

    if (!special) {
      const chatMask = S_CHAT_OFF | S_CHAT_ON;
      if (tr(S_LIST, 0, S_LIST)) lastPanel = "playlist";
      else if (tr(S_CHAT_ON, 0, S_CHAT_ON)) lastPanel = "chat";
      else if ((((p & chatMask) && !(q & chatMask)) || tr(chatMask, S_CHAT_ON, S_CHAT_OFF)) && lastPanel === "chat") {
        lastPanel = lastTab || "";
        resetForPanel = true;
      } else if (tr(S_LIST, S_LIST, 0) && lastPanel === "playlist") {
        lastPanel = lastTab || "";
        resetForPanel = true;
      }
    }

    tabAStatus = q;
    if (special) {
      if (special === 1) {
        if (getA(flexy, "tyt-chat") !== "+") setChatCollapsed(false);
        if (getA(flexy, "tyt-tab")) switchToTab(null);
      } else if (special === 2) {
        setChatCollapsed(true);
      } else {
        ytBtnCancelTheater();
        if (lastTab) switchToTab(lastTab);
      }
      return;
    }

    const closeList = () => { lastPanel = lastTab || ""; setPlaylistCollapsed(true); actioned = true; };
    const closeChat = () => { lastPanel = lastTab || ""; hideChat(); };
    const cancelTh = () => { ytBtnCancelTheater(); actioned = true; };
    const bFix = ((q & S_TAB) && bFixForResizedTabLater) || tr(S_TAB, 0, S_TAB);
    if (tr(S_TWO_COL, S_TWO_COL, 0)) schedule(twoColumnChanged10);

    if (tr(S_TAB | S_LIST, S_LIST, S_TAB | S_LIST)) closeList();
    if (tr(S_CHAT_ON | S_LIST, S_LIST, S_CHAT_ON | S_LIST) && lastPanel === "chat") closeList();
    if (tr(255, S_THEATER | S_TAB | S_CHAT_ON | S_TWO_COL, S_TAB | S_CHAT_ON | S_TWO_COL)) closeChat();
    if (tr(S_TAB | S_LIST, S_TAB, S_TAB | S_LIST) && lastPanel === "playlist") closeTab();
    if (tr(S_CHAT_ON | S_LIST, S_CHAT_ON, S_CHAT_ON | S_LIST) && lastPanel === "playlist") closeChat();
    if (tr(S_THEATER | S_TWO_COL | S_LIST, S_THEATER | S_TWO_COL, S_THEATER | S_TWO_COL | S_LIST)) cancelTh();
    if (tr(S_THEATER | S_TWO_COL | S_LIST, S_TWO_COL | S_LIST, S_THEATER | S_TWO_COL | S_LIST)) closeList();

    if (q & S_FS) {
      actioned = false;
    } else if (tr(S_FS, S_FS, 0)) {
      if (q & S_PANEL) ytBtnCloseEngagementPanels();
      if ((q & (S_TAB | S_CHAT_ON)) === (S_TAB | S_CHAT_ON)) {
        if (lastPanel === "chat") closeTab();
        else if (lastPanel) hideChat();
      }
    } else if (tr(S_THEATER | S_TAB | S_CHAT_ON | S_TWO_COL | S_PANEL, S_THEATER | S_TWO_COL, S_THEATER | S_CHAT_ON | S_TWO_COL)) {
      cancelTh();
    } else if (tr(S_THEATER | S_TWO_COL | S_PANEL, S_TWO_COL, S_TWO_COL | S_PANEL) && (q & (S_TAB | S_CHAT_ON))) {
      if (q & S_TAB) closeTab();
      if (q & S_CHAT_ON) hideChat();
    } else if (tr(S_THEATER | S_TWO_COL | S_CHAT_ON | S_TAB, S_TWO_COL | S_CHAT_ON, S_TWO_COL) && !(q & S_LIST)) {
      if (lastTab) { switchToTab(lastTab); actioned = true; }
    } else if (tr(S_THEATER, 0, S_THEATER)) {
      if (q & S_PANEL) ytBtnCloseEngagementPanels();
      if (tr(S_THEATER | S_CHAT_ON, S_CHAT_ON, S_THEATER | S_CHAT_ON)) setChatCollapsed(true);
      closeTab();
    } else if (tr(S_THEATER | S_TAB, S_THEATER, S_THEATER | S_TAB)) {
      cancelTh();
    } else if (tr(S_TAB | S_CHAT_ON, S_TAB, S_TAB | S_CHAT_ON)) {
      closeTab();
    } else if (tr(S_CHAT_ON | S_PANEL, S_PANEL, S_CHAT_ON | S_PANEL) || tr(S_TAB | S_PANEL, S_PANEL, S_TAB | S_PANEL)) {
      ytBtnCloseEngagementPanels();
      actioned = true;
    } else if (tr(S_TAB | S_CHAT_ON, S_CHAT_ON, S_TAB | S_CHAT_ON)) {
      hideChat();
    } else if ((p & S_THEATER) && (q & (S_THEATER | S_PANEL)) === 0) {
      if (lastPanel === "chat") { setChatCollapsed(false); actioned = true; }
      else if (lastPanel === lastTab && lastTab) { switchToTab(lastTab); actioned = true; }
    }

    if (!actioned && (q & S_LIST)) {
      lastPanel = "playlist";
      if (q & S_TAB) closeTab();
    }

    const blocked = ((p & S_TAB) && (q & (S_TAB | S_LIST)) === S_LIST) ||
      ((p & S_CHAT_ON) && (q & (S_CHAT_ON | S_LIST)) === S_LIST);
    const autoFix = !blocked && (
      (!actioned && (p & (S_THEATER | S_TWO_COL)) === S_TWO_COL &&
        (q & (S_THEATER | S_TWO_COL | S_CHAT_ON | S_TAB | S_PANEL | S_FS)) === S_TWO_COL) ||
      (q & 255) === (S_CHAT_OFF | S_TWO_COL)
    );
    if (autoFix) {
      if (lastPanel === "chat") setChatCollapsed(false);
      else if (lastPanel === "playlist") setPlaylistCollapsed(false);
      else if (lastTab) switchToTab(lastTab);
      else if (resetForPanel) schedule(fixInitialTabStateFn);
    }
    if (bFix) {
      bFixForResizedTabLater = false;
      deferRun(fixForTabDisplay, 0);
    }
    if ((p & S_TWO_COL) !== (q & S_TWO_COL)) {
      schedule(infoFix);
      schedule(removeKeepCommentsScroller);
      schedule(layoutFix);
    }
  }

  function updateOnVideoIdChanged() {
    if (!tmpLastVideoId) return;
    defaultCommentsPending = true;
    schedule(rescueComments);
    switchToDefaultCommentsTab();
    const { infoExpanderRendererBack: back, infoExpanderRendererFront: front } = elements;
    if (front && back) insp(front).data = insp(back).data;
    schedule(infoFix);
  }

  let fixInitialTabStateK = 0;
  function fixInitialTabStateFn(lockId) {
    clearTimeout(initTabTimer);
    initTabTimer = setTimeout(() => {
      initTabTimer = 0;
      if (watchPaused || jobs.get(fixInitialTabStateFn) !== lockId) return;
      const kTab = qs("[tyt-tab]");
      const qTab = !kTab || getA(kTab, "tyt-tab") === "" ? checkElementExist(`${T_FLEXY}[is-two-columns_]`, S_HIDDEN) : null;
      if (checkElementExist(S_LIST_EL, S_EXCLUDED)) {
        switchToTab(null);
      } else if (checkElementExist(S_CHAT, S_EXCLUDED)) {
        switchToTab(null);
        if (checkElementExist(`${T_FLEXY}[theater]`, S_HIDDEN)) setChatCollapsed(true);
      } else if (qTab && !hasA(qTab, A_EGM)) {
        const btn = !hasA(qTab, "theater") && (
          qs(`a${S_CM_BTN}:not(.${C_BTN_HIDDEN})`) ||
          qs(`a[${A_TAB_CONTENT}="#tab-videos"]:not(.${C_BTN_HIDDEN})`) ||
          qs(`.tab-btn:not(.${C_BTN_HIDDEN})`)
        );
        switchToTab(btn || null);
      }
      fixInitialTabStateK++;
    }, fixInitialTabStateK > 0 ? 200 : 1);
  }

  function onTabActivate(evt) {
    const target = evt.target.closest(".tab-btn");
    if (!target) return;
    const font = evt.target.closest(".font-size-btn");
    if (font) {
      evt.preventDefault();
      evt.stopPropagation();
      const panel = tabs?.querySelector(getA(target, A_TAB_CONTENT));
      if (!panel) return;
      const step = font.classList.contains("font-size-plus") ? 1 : -1;
      const next = Math.min(20, Math.max(5, Math.round((+panel.style.zoom || 1) * 10) + step)) / 10;
      panel.style.zoom = String(next);
      writeStore("localStorage", zoomKey(panel.id), String(next));
      return;
    }
    if (hasA(target, A_TAB_CONTENT)) {
      evt.preventDefault();
      evt.stopPropagation();
      evt.stopImmediatePropagation();
      defaultCommentsPending = false;
      switchToTab(target);
    }
  }

  const ceHooks = [
    { tag: T_FLEXY, defined: patchFlexy },
    { tag: T_VIDEOS, attached: onVideosAttached, detached: onVideosDetached },
    { tag: "ytd-comments", defined: patchComments, attached: onCommentsAttached, detached: onCommentsDetached },
    { tag: T_CM_HDR, defined: patchCommentsHeader, attached: onCommentsHeaderAttached, detached: onCommentsHeaderDetached, dataChanged: onCommentsHeaderDataChanged },
    { tag: T_EXP, defined: patchExpander, attached: onExpanderAttached, detached: onExpanderDetached },
    { tag: T_DESC, attached: onDescBodyAttached, detached: onDescBodyDetached, rawAttach: true },
    { tag: "ytd-live-chat-frame", defined: patchChat, attached: onChatAttached, detached: onChatDetached },
    { tag: T_EGM, attached: onEgmPanelAttached, detached: onEgmPanelDetached },
    { tag: "ytd-watch-metadata", attached: () => bindChannel(elements.flexy) },
    { tag: "ytd-playlist-panel-renderer", attached: onPlaylistAttached, detached: onPlaylistDetached }
  ];
  const hooksByTag = new Map(ceHooks.map(h => [h.tag, h]));

  function dispatchHook(hook, method, host) {
    const fn = hook[method];
    if (!fn) return;
    deferRun(node => {
      if (method === "detached") {
        if (isEl(node) && !node.isConnected && !node.closest("noscript")) return fn(node);
        return;
      }
      if (hook.rawAttach) return fn(node);
      if (isEl(node) && node.isConnected && (node.classList.length || (node.localName === "ytd-comments" && node.id === "comments")) &&
          !node.closest("noscript") && !invalidFlexyParent(node)) {
        return fn(node);
      }
    }, host);
  }

  function mountTabs() {
    const flexy = elements.flexy;
    const inner = flexy?.querySelector("#secondary-inner");
    if (!inner?.isConnected) return;
    const related = qs("#related:not(#right-tabs *)", inner) ||
      (flexy.contains(elements.related) ? elements.related : qs("#related", flexy));
    if (!related || related.closest(S_HIDDEN)) return;
    elements.related = related;
    const first = !tabs;
    const restoring = !first && !tabs.isConnected;
    if (first) {
      getLangForPage();
      tabs = buildTabs();
      qs("#tab-btn3", tabs).classList.add(C_BTN_HIDDEN);
      const bar = qs("#material-tabs", tabs);
      on(bar, "click", onTabActivate, true);
      on(bar, "keydown", evt => {
        if (evt.target.matches(".tab-btn") && (evt.key === "Enter" || evt.key === " ")) onTabActivate(evt);
      });
      observeWatch(roRightTabs, tabs);
    }

    // Preserve tab selection and observers across replacements of either sidebar ancestor.
    let wrapper = qs(":scope > secondary-wrapper", inner);
    rearrange(() => {
      if (!wrapper) {
        wrapper = htmlElm("secondary-wrapper", { class: "tabview-secondary-wrapper", id: "secondary-inner-wrapper" });
        wrapper.append(...inner.childNodes);
        inner.append(wrapper);
      }
      if (tabs.parentNode !== wrapper) wrapper.append(tabs);
    });
    elements.secondaryWrapper = wrapper;
    place(qs("#tab-videos", tabs), related);
    const infoPlaced = elements.infoExpander?.isConnected && place(qs(P_INFO, tabs), elements.infoExpander);
    adoptComments(flexy);
    bindBelow(flexy);
    if (infoPlaced) schedule(infoFix);

    if (restoring) {
      for (const host of qsa(`ytd-comments, ${T_CM_HDR}, ${T_EXP}, [tyt-info-renderer]`, tabs)) {
        const hook = hooksByTag.get(host.localName);
        if (hook?.attached) dispatchHook(hook, "attached", host);
        if (host.localName === T_CM_HDR) deferRun(onCommentsHeaderDataChanged, host);
      }
      schedule(infoFix);
      layoutFix();
    }
    if (first) {
      isRightTabsInserted = true;
      rightTabsProvidedPromise.resolve();
      bindFlexy(flexy);
      schedule(fixInitialTabStateFn);
    }
  }

  const staticWatchObs = [aoChat, aoComment, aoPlayList, ioComment, roRightTabs, channelResize, belowObserver];
  function disconnectWatchObservers() {
    clearTimeout(initTabTimer);
    initTabTimer = 0;
    jobs.clear();
    for (const obs of staticWatchObs) obs.disconnect();
    headerMutationObserver?.disconnect();
    inlineObserver?.disconnect();
    flexyObserver?.disconnect();
    for (const obs of panelObservers.values()) obs.disconnect();
    for (const obs of pendingPanels.values()) obs.disconnect();
    for (const rec of mirrorObservers.values()) rec.observer.disconnect();
    for (const [cnt, { cancel, frame, args }] of pendingChat) {
      cancel();
      if ((cnt.hostElement || cnt).isConnected && frame.isConnected) {
        pausedChat.set(cnt, { frame, args });
      }
    }
    pendingChat.clear();
  }

  function pauseWatch() {
    watchPaused = true;
    hasNavigated = true;
    disconnectWatchObservers();
  }

  function rebindWatch(flexy) {
    // Read the current DOM before bindFlexy queues its full layout correction.
    const chat = qs(`#columns ${S_CHAT}`, flexy);
    if (chat && chat !== elements.chat) onChatAttached(chat);
    elements.chat = chat;
    if (chat) aoChatAttrChangeFn();
    else {
      delA(flexy, "tyt-chat-collapsed");
      delA(flexy, "tyt-chat");
    }
    elements.playlist = qs(S_LIST_EL, flexy);
    aoPlayListAttrChangeFn();
    for (const [obs, el, opts] of [
      [roRightTabs, tabs],
      [aoChat, elements.chat, CHAT_OBS],
      [aoComment, elements.comments, CM_OBS],
      [aoPlayList, elements.playlist, LIST_OBS]
    ]) if (el?.isConnected) obs.observe(el, opts);
    for (const exp of qsa(`[${A_CM_ENTRY}]`, flexy)) ioComment.observe(exp);
    if (headerParent?.isConnected) headerMutationObserver?.observe(headerParent, { childList: true });
    else headerHost = headerParent = null;
    if (inlineHost?.isConnected) inlineObserver?.observe(inlineHost, INLINE_OBS);
    else inlineHost = null;
    const panels = new Set(qsa(egmSel, flexy));
    for (const panel of panelObservers.keys()) {
      if (!panels.has(panel) || !hasA(panel, A_TID) || !hasA(panel, A_VIS)) onEgmPanelDetached(panel);
    }
    for (const panel of pendingPanels.keys()) releasePendingPanel(panel);
    for (const panel of panels) {
      const obs = panelObservers.get(panel);
      if (obs) {
        obs.observe(panel, PANEL_OBS);
        changedPanels.add(panel);
      } else {
        onEgmPanelAttached(panel, true);
      }
    }
    syncEgmPanels();
    for (const [src, rec] of [...mirrorObservers]) {
      if (flexy.contains(src)) rec.observe();
      else releaseMirror(src, rec);
    }
    bindFlexy(flexy, true);
    adoptComments(flexy);
    bindBelow(flexy);
    resumeChatRequests();
  }

  function onNavigateFinish() {
    if (flexyObserver && !watchPaused) reconcileRecords(flexyObserver.takeRecords());
    const mgr = doc.getElementById("page-manager");
    const pageType = insp(mgr?.matches("ytd-page-manager.style-scope.ytd-app") ? mgr : null)?.data?.page ?? null;

    const flexyArr = Array.from(doc.getElementsByTagName(T_FLEXY)).filter(owner =>
      !owner.closest(S_HIDDEN) && !!qs("#player", owner));
    const flexy = flexyArr.length === 1 ? flexyArr[0] : null;
    const leaving = !flexy || (pageType && pageType !== "watch") || (!isWatchRoute() && (hasNavigated || isRightTabsInserted));

    if (leaving) {
      disconnectWatchObservers();
      belowRoot = null;
      if (!flexy) { bindFlexy(null); bindChannel(null); }
      if (hasNavigated || isRightTabsInserted || (pageType && pageType !== "watch")) watchPaused = true;
      return;
    }

    const wasPaused = watchPaused;
    watchPaused = false;
    elements.flexy = flexy;
    if (wasPaused) rebindWatch(flexy);

    if (isRightTabsInserted) {
      if (!wasPaused) bindFlexy(flexy);
      schedule(refreshSecondaryInner);
      schedule(removeKeepCommentsScroller);
    } else {
      navigateFinishedPromise.resolve();
      const existingRelated = qs("#secondary-inner #related:not(#right-tabs *)", flexy);
      if (existingRelated && !existingRelated.closest(S_HIDDEN)) onRelatedProvided(existingRelated);
    }
    bindBelow(flexy);
    schedule(rescueComments);
    if (elements.chat instanceof Element) setAttr(elements.chat, A_CHAT_ACTIVE, "CF");
    if (elements.infoExpander?.closest("#right-tabs")) schedule(infoFix);
    schedule(layoutFix);
    bindChannel(flexy);
  }

  async function retrieveCE(tag) {
    await customElements.whenDefined(tag);
    return insp(qs(tag) || doc.createElement(tag)).constructor.prototype;
  }

  function ceHack() {
    markLoaded(2);
    for (const hook of ceHooks) {
      retrieveCE(hook.tag).then(proto => {
        if (hook.attached) {
          for (const method of ["attached", "detached"]) {
            const orig = proto[method];
            const backup = method + "498";
            if (proto[backup] || !isFn(orig)) continue;
            proto[backup] = orig;
            proto[method] = function(...args) {
              const host = this.hostElement || this;
              if (!inPageRearrange) dispatchHook(hook, method, host);
              if (method === "attached" && hook.dataChanged) deferRun(hook.dataChanged, host);
              return orig.apply(this, args);
            };
          }
        }
        hook.defined?.(proto);
        if (proto.attached498 && hook.attached) {
          for (const node of qsa(hook.tag)) dispatchHook(hook, "attached", node);
        }
      }).catch(console.warn);
    }
  }

  Promise.all([videosElementProvidedPromise, navigateFinishedPromise]).then(mountTabs).catch(console.warn);
  Promise.all([navigateFinishedPromise, infoExpanderElementProvidedPromise]).then(() => {
    if (elements.flexy) setAttr(elements.flexy, "hide-default-text-inline-expander", "");
  }).catch(console.warn);

  const playerReadyEvents = new AbortController();
  const markPlayerReady = () => {
    if (!window._yt_player) return;
    playerReadyEvents.abort();
    markLoaded(4);
  };
  const untilPlayerReady = { capture: true, signal: playerReadyEvents.signal };
  for (const name of ["yt-player-updated", "yt-navigate-finish", "loadedmetadata"]) on(doc, name, markPlayerReady, untilPlayerReady);
  on(doc, "load", ev => { if (ev.target instanceof HTMLScriptElement) markPlayerReady(); }, untilPlayerReady);
  markPlayerReady();

  on(doc, "yt-navigate-start", pauseWatch, true);
  on(doc, "yt-navigate-finish", onNavigateFinish, false);
  on(doc, "yt-page-data-updated", () => {
    if (!watchPaused && elements.flexy) {
      bindBelow(elements.flexy);
      schedule(rescueComments);
    }
  }, false);
  on(window, "pagehide", pauseWatch);
  on(window, "pageshow", onNavigateFinish);
  on(window, "popstate", onNavigateFinish);
  on(doc, "animationstart", evt => {
    if (evt.animationName === "relatedElementProvided") onRelatedProvided(evt.target);
  }, { capture: true, passive: true });

  markLoaded(1);
  ceHack();
}
