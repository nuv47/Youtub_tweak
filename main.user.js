// ==UserScript==
// @name        youtub
// @name:en     youtub
// @name:ko     youtub
// @description       A userscript that enhances YouTube with multiple useful features: optimized video details layout, screenshot capture, dark/light theme toggle, fast-forward controls, and more.
// @description:ko    YouTube를 다양한 유용한 기능으로 개선하는 사용자 스크립트로, 최적화된 비디오 상세 페이지 레이아웃, 스크린샷 캡처, 다크/라이트 테마 전환, 빠른 앞으로 감기 제어 등을 제공합니다.
// @namespace   youtub_adguard_local
// @version     1.1.5.24
// @updateURL   https://raw.githubusercontent.com/nuv47/Youtub_tweak/main/main.user.js
// @downloadURL https://raw.githubusercontent.com/nuv47/Youtub_tweak/main/main.user.js
// @author      Thalrien.vx,CY Fung
// @icon        data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACsAAAAgCAYAAACLmoEDAAABo0lEQVR4AdSXAZKDIBAEiR878zL1Zbmf5aY3txaWpqKyWCS1I4jotiMi6VLh75lSv1eFqdIKNks8qv7I9FR9JQE89mrr/KzNc5HXpOsuYgGrE0cd9eSD6n0mVauG5yKvCR7kWWdYNSoSnfxYCyU8g8C4kdcw0A6OtgD3jgHoF6x62I7KVsNe4k6umsWtUmZcA2P2W2DnYZDdQLPVHmd/AvB+A67x8RLAfuy0o8N0S0mRplTxFwVriKJlCqwGDGzoCwawpIh3GVhzJXoj2lFSxEFXg/WbF60PjeLhUR0WaICR6kXAl8AK0oMpDvn+ofISWD7pki89T7/Q1WEFyZgF9DSk218NFkhJEbdGBvb0GPI7zkvRsZzDyfBlJ7B5rtP1DBLQ4ke+BRIFi4vVIB08CvaQk578aAls0UR9NGFJf2BLzr/y3KnTZzB0NqhJ7842PxRk6miwVORIyw6bmQYr0CTgu0prVNlKYOBdbHyyl/9uaZQUCWhEZ3QFPHlc5AYS0Wb5Z2dt738jWlb5iM7opraV1J2ncVhb11IbeVzkniGVx+IPAAD///H503IAAAAGSURBVAMApvWIs8xfbPkAAAAASUVORK5CYII=
// @match       https://www.youtube.com/*
// @exclude     /^https?://\w+\.youtube\.com\/live_chat.*$/
// @exclude     /^https?://\S+\.(txt|png|jpg|jpeg|gif|xml|svg|manifest|log|ini)[^\/]*$/
// @noframes
// @license     MIT
// @run-at      document-start
// @grant       GM_registerMenuCommand
// @grant       GM_addStyle
// @grant       GM_setValue
// @grant       GM_getValue
// @grant       GM_addElement
// ==/UserScript==

/*
MIT License

Copyright (c) 2024 - 2026, Thalrien.vx,CY Fung.
All rights reserved.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
"use strict";
(() => {
  // src/watch.js
  var playerSelector = "#movie_player, .html5-video-player";
  var ads = ".ad-showing, .ad-interrupting";
  var excluded = "[hidden], [aria-hidden=true], ytd-miniplayer, ytd-video-preview, ytd-inline-preview-player-renderer, .ytp-player-minimized";
  function readRoute() {
    const { pathname, search } = location;
    const [, kind, slug] = /^\/(live|clip|shorts)\/([^/]+)/.exec(pathname) || [];
    if (pathname === "/watch") {
      const id = new URLSearchParams(search).get("v");
      if (id) return { kind: "watch", id, key: "watch/" + id };
    }
    if (kind) return { kind, id: kind === "live" ? slug : null, key: kind + "/" + slug };
    return { kind: pathname === "/" ? "home" : "other", key: pathname };
  }
  function rendered(node) {
    return node.checkVisibility ? node.checkVisibility({ visibilityProperty: true }) : node.getClientRects().length > 0 && getComputedStyle(node).visibility !== "hidden";
  }
  function findWatchPage(id) {
    for (const owner of document.getElementsByTagName("ytd-watch-flexy"))
      if (owner.getAttribute("video-id") === id && !owner.closest(excluded)) return owner;
  }
  function matchesContent(host2, id) {
    const owner = host2.closest("ytd-watch-flexy");
    if (!owner && !host2.closest("#player-container-outer, #player-full-bleed-container")) return false;
    if (!id) return true;
    const content = owner?.getAttribute("video-id") || host2.getAttribute("video-id");
    if (content) return content === id;
    try {
      const native = host2.getVideoData?.()?.video_id;
      if (native) return native === id;
    } catch {
    }
    return !owner || !owner.hasAttribute("video-id") && document.getElementsByTagName("ytd-watch-flexy").length === 1;
  }
  function mainVideo(host2) {
    let first;
    for (const video of host2.getElementsByTagName("video")) {
      if (video.closest(playerSelector) !== host2 || video.closest(excluded) || !rendered(video)) continue;
      if (video.classList.contains("html5-main-video")) return video;
      first ||= video;
    }
    return first;
  }
  function resolvePlayer(route) {
    const candidates = [];
    for (const host2 of document.querySelectorAll(playerSelector)) {
      if (host2.parentElement?.closest(playerSelector) || host2.closest(excluded) || !matchesContent(host2, route.id) || !rendered(host2)) continue;
      const owner = host2.closest("ytd-watch-flexy");
      const video = mainVideo(host2);
      candidates.push({ host: host2, video, owner });
    }
    if (candidates.length <= 1) return candidates[0] || {};
    const active = candidates.filter((item) => item.video);
    if (active.length === 1) return active[0];
    const selected = active.filter(({ owner }) => owner?.matches(".iron-selected, [active], [aria-current=page]"));
    if (selected.length === 1) return selected[0];
    const theater = active.filter(({ host: host2, owner }) => owner?.matches("[theater], [full-bleed-player]") && host2.closest("#player-full-bleed-container"));
    if (theater.length === 1) return theater[0];
    const playing = active.filter(({ video }) => !video.paused && !video.ended && video.readyState >= 2);
    return playing.length === 1 ? playing[0] : {};
  }
  function findControls(host2) {
    if (!host2) return;
    let first;
    for (const item of host2.getElementsByClassName("ytp-right-controls")) {
      if (item.closest(playerSelector) !== host2 || item.closest("[hidden]")) continue;
      if (rendered(item)) return item;
      first ||= item;
    }
    return first;
  }

  // src/automation.js
  function added(records, selector) {
    for (const record of records) {
      for (const node of record.addedNodes)
        if (node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))) return true;
    }
    return false;
  }
  function createHome() {
    const attribute = "data-youtub-block-home-miniplayer";
    const selector = "ytd-miniplayer, #movie_player, .ytp-miniplayer-close-button";
    let clicked = /* @__PURE__ */ new WeakSet();
    let host2, mini, timeout, minimized;
    const observer = new MutationObserver((records) => {
      if (records.some((record) => record.type === "attributes") || added(records, selector) || host2 && !host2.isConnected || mini && !mini.isConnected) update();
    });
    const state = new MutationObserver(() => {
      if (host2.classList.contains("ytp-player-minimized") !== minimized) update();
    });
    function pause() {
      observer.disconnect();
      state.disconnect();
      clearTimeout(timeout);
      timeout = void 0;
    }
    function update() {
      if (location.pathname !== "/") return;
      document.documentElement.setAttribute(attribute, "");
      observer.disconnect();
      state.disconnect();
      mini = document.querySelector("ytd-miniplayer");
      host2 = mini?.querySelector("#movie_player") || document.getElementById("movie_player");
      const app = document.querySelector("ytd-app") || document.getElementById("page-manager")?.parentElement || document.body;
      observer.observe(app, { childList: true });
      if (mini) observer.observe(mini, { childList: true, subtree: true });
      if (!host2) {
        observer.observe(document.querySelector("#page-manager, #feed") || app, { childList: true, subtree: true });
        timeout ??= setTimeout(pause, 15e3);
        return;
      }
      clearTimeout(timeout);
      timeout = void 0;
      minimized = host2.classList.contains("ytp-player-minimized");
      const active = mini?.contains(host2) || minimized;
      const close = active && host2.getElementsByClassName("ytp-miniplayer-close-button")[0];
      state.observe(host2, { attributeFilter: ["class"] });
      if (!active) return;
      if (!close && !mini?.contains(host2)) observer.observe(host2, { childList: true, subtree: true });
      for (const video of host2.getElementsByTagName("video")) if (!video.paused) video.pause();
      if (close?.disabled) observer.observe(close, { attributeFilter: ["disabled"] });
      else if (close && !clicked.has(close)) {
        clicked.add(close);
        close.click();
      }
      if (minimized) host2.setMinimized?.(false);
    }
    return {
      update,
      pause,
      playing(event) {
        if (event.target.matches?.("ytd-miniplayer #movie_player video, #movie_player.ytp-player-minimized video")) {
          clicked = /* @__PURE__ */ new WeakSet();
          update();
        }
      },
      dispose() {
        document.documentElement?.removeAttribute(attribute);
      }
    };
  }
  var framegenSelector = '.fc-controls-root button.fc-side[aria-label="Toggle Framegen"]';
  function playable(video) {
    return video?.isConnected && !video.paused && !video.ended && video.readyState >= 2 && !video.closest(`${ads}, ${excluded}`);
  }
  function visibleArea(video) {
    const rect = video.getBoundingClientRect();
    return Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0)) * Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
  }
  function createFramegen(route, delaySeconds) {
    const shorts = route.kind === "shorts";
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
      timer = video = buttons = void 0;
    }
    function done() {
      handled = true;
      pause();
    }
    function attempt() {
      if (!playable(video) || readRoute().key !== route.key) return;
      const host2 = video.closest(playerSelector);
      let button2 = document.querySelector(framegenSelector);
      if (button2?.closest(playerSelector) && !host2?.contains(button2)) button2 = host2?.querySelector(framegenSelector);
      if (button2 && !button2.disabled && button2.getAttribute("aria-disabled") !== "true" && visibleArea(video)) {
        if (button2.getAttribute("aria-pressed") === "true" || button2.dataset.active === "true") return done();
        if (button2.getAttribute("aria-pressed") === "false") {
          done();
          button2.click();
          return;
        }
      }
      const root = button2?.closest(".fc-controls-root") || host2?.querySelector(".fc-controls-root");
      if (root && buttons === root) return;
      buttons = root;
      observer.disconnect();
      if (root) {
        observer.observe(root.parentElement, { childList: true });
        observer.observe(root, { subtree: true, childList: true, attributeFilter: [
          "class",
          "aria-pressed",
          "aria-disabled",
          "disabled",
          "aria-label",
          "data-active"
        ] });
      } else {
        if (host2) {
          observer.observe(host2, { childList: true });
          const controls = host2.querySelector(".ytp-chrome-bottom, .ytp-right-controls, #controls");
          if (controls) observer.observe(controls, { childList: true, subtree: true });
        }
        observer.observe(document.body, { childList: true });
      }
    }
    function currentShort() {
      let best, area = 0;
      for (const candidate of document.getElementsByTagName("video")) {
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
        const host2 = video.closest(playerSelector);
        if (host2) shortAds.observe(host2, { attributeFilter: ["class"] });
      }
      timer = setTimeout(() => {
        timer = setTimeout(() => {
          attempt();
          done();
        }, 15e3);
        attempt();
      }, delaySeconds * 1e3);
    }
    return {
      update,
      pause,
      stopped(event) {
        if (event.target === video) pause();
      },
      click(event) {
        if (!handled && event.target.closest?.(framegenSelector)) done();
      }
    };
  }
  var panelSelector = 'ytd-engagement-panel-section-list-renderer[target-id="PAyouchat"][visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]';
  var isSummary = (button2) => button2.textContent.replace(/\s/g, "") === "동영상을요약해줘";
  var clickable = (button2) => !button2.disabled && !button2.closest("[hidden], [aria-hidden=true], [inert]") && button2.getAttribute("aria-disabled") !== "true" && button2.dataset.disabled !== "true" && rendered(button2);
  function createSummary(route) {
    let timer;
    let asked = false;
    let finished = false;
    const observer = new MutationObserver(step);
    function pause() {
      observer.disconnect();
      clearTimeout(timer);
      timer = void 0;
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
      }, 1e4);
    }
    function step() {
      if (finished || timer == null || readRoute().key !== route.key) return;
      observer.disconnect();
      const page = findWatchPage(route.id);
      if (!page) {
        observer.observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ["video-id", "hidden"] });
        return;
      }
      const panel = page.querySelector(panelSelector);
      const summary = panel && Array.from(panel.querySelectorAll("button")).find((b) => isSummary(b) && clickable(b));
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
      const metadata = page.querySelector("ytd-watch-metadata") || page.querySelector("#below, #primary");
      const targets = [metadata, page.querySelector("#panels"), panel].filter(Boolean);
      const visibility = ["hidden", "aria-hidden", "inert", "class", "style"];
      observer.observe(page, { childList: true, attributeFilter: visibility });
      for (const target of targets) {
        for (let parent = target.parentElement; parent && parent !== page; parent = parent.parentElement)
          observer.observe(parent, { childList: parent === target.parentElement, attributeFilter: visibility });
      }
      for (const target of targets) observer.observe(target, {
        childList: true,
        subtree: true,
        characterData: true,
        attributeFilter: [...visibility, "visibility", "aria-disabled", "disabled", "data-disabled", "aria-label"]
      });
    }
    return {
      pause,
      schedule() {
        if (finished || timer != null) return;
        timer = setTimeout(() => {
          startDeadline();
          step();
        }, 3e3);
      },
      click(event) {
        if (finished) return;
        const button2 = event.target.closest?.("button");
        if (button2?.closest(panelSelector) && isSummary(button2)) done();
      }
    };
  }

  // src/interaction.js
  var menus = ".ytp-contextmenu, .ytp-settings-menu";
  var interactive = `input, textarea, select, button, a, [contenteditable]:not([contenteditable=false]),
  [role=textbox], [role=combobox], [role=button], [role=slider], [role^=menuitem], [role=dialog],
  dialog, .dialog-gcc-mask, .fc-controls-root, .ytp-chrome-bottom, ${menus}`;
  var idle = "data-youtub-controls-hidden";
  var idleDelay = 1500;
  var nativeListen = EventTarget.prototype.addEventListener;
  function hasOpenMenu() {
    for (const node of document.querySelectorAll(menus))
      if (node.getClientRects().length && getComputedStyle(node).visibility === "visible") return true;
    return false;
  }
  function isFocusableControl(node) {
    const hasTabIndex = node.hasAttribute("tabindex");
    const validTabIndex = hasTabIndex && node.tabIndex >= 0 && node.tabIndex < 32768;
    switch (node.tagName) {
      case "A":
        return node.hasAttribute("href") ? !node.disabled && (!hasTabIndex || validTabIndex) : validTabIndex;
      case "INPUT":
      case "TEXTAREA":
      case "SELECT":
      case "BUTTON":
        return !node.disabled && (!hasTabIndex || validTabIndex);
      default:
        return validTabIndex;
    }
  }
  function feedback(host2) {
    const overlay = document.createElement("div");
    overlay.className = "youtub-playback-feedback";
    overlay.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("fill", "currentColor");
    svg.append(path);
    overlay.append(svg);
    host2.append(overlay);
    let animation;
    return {
      show(paused, size) {
        overlay.style.setProperty("--feedback-size", `${size}px`);
        overlay.dataset.state = paused ? "pause" : "play";
        path.setAttribute("d", paused ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M8 5v14l11-7z");
        animation?.cancel();
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        animation = overlay.animate([
          { opacity: 0.7, transform: `translate(-50%, -50%) scale(${reduce ? 1 : 0.85})` },
          { opacity: 0.7, transform: "translate(-50%, -50%) scale(1)", offset: 0.25 },
          { opacity: 0, transform: `translate(-50%, -50%) scale(${reduce ? 1 : 1.15})` }
        ], { duration: 600, easing: "ease-out" });
      },
      remove() {
        animation?.cancel();
        overlay.remove();
      }
    };
  }
  function createInteraction(getMedia, isPlaying = () => true) {
    let host2, hostEvents, overlay, timer, leaveTimer, hideAt, held, hoveredControl;
    let lastX = NaN;
    let lastY = NaN;
    let space = false;
    let hidden = false;
    let manualAmbient = false;
    let generation = 0;
    function findControlTarget(node) {
      if (!(node instanceof Element) || !host2?.contains(node)) return null;
      for (let current = node; current && current !== host2; current = current.parentElement) {
        if (isFocusableControl(current) || current.classList.contains("youtub-panel") && !current.hidden) return current;
      }
      return null;
    }
    function isHoveringControl() {
      if (!hoveredControl) return false;
      if (hoveredControl.isConnected && host2?.contains(hoveredControl) && !(hoveredControl.classList.contains("youtub-panel") && hoveredControl.hidden)) return true;
      hoveredControl = void 0;
      return false;
    }
    function isLocked() {
      if (!host2?.isConnected) return true;
      if (!isPlaying(host2)) return true;
      if (held != null || isHoveringControl() || hasOpenMenu()) return true;
      if (host2.classList.contains("ytp-menu-shown")) return true;
      return !!host2.querySelector(".ytp-chrome-top :focus-visible, .ytp-chrome-bottom :focus-visible, .youtub-panel:not([hidden])");
    }
    function clearLeaveTimer() {
      clearTimeout(leaveTimer);
      leaveTimer = void 0;
    }
    function show() {
      clearLeaveTimer();
      clearTimeout(timer);
      timer = void 0;
      if (hidden && host2) {
        hidden = false;
        host2.removeAttribute(idle);
      }
    }
    function schedule(delay = idleDelay) {
      if (!host2) return;
      clearLeaveTimer();
      hideAt = performance.now() + delay;
      timer ??= setTimeout(hide, delay);
    }
    function hide() {
      timer = void 0;
      if (!host2?.isConnected) return;
      const remaining = hideAt - performance.now();
      if (remaining > 0) {
        timer = setTimeout(hide, Math.ceil(remaining));
        return;
      }
      if (isLocked()) return;
      host2.setAttribute(idle, "");
      hidden = true;
    }
    function reveal() {
      if (!host2) return;
      clearLeaveTimer();
      if (hidden) {
        hidden = false;
        host2.removeAttribute(idle);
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
      hoveredControl = void 0;
      if (event.relatedTarget instanceof Node && host2?.contains(event.relatedTarget)) reveal();
    }
    function onPointerLeave(event) {
      if (!event.isTrusted) return;
      hoveredControl = void 0;
      lastX = lastY = NaN;
      if (!host2?.isConnected) return;
      if (!isLocked()) {
        clearLeaveTimer();
        clearTimeout(timer);
        timer = void 0;
        host2.setAttribute(idle, "");
        hidden = true;
      } else if (host2.querySelector(".youtub-panel:not([hidden])")) {
        clearLeaveTimer();
        leaveTimer = setTimeout(() => {
          leaveTimer = void 0;
          if (!host2?.isConnected || host2.matches(":hover") || isLocked()) return;
          clearTimeout(timer);
          timer = void 0;
          host2.setAttribute(idle, "");
          hidden = true;
        }, 150);
      }
    }
    function onWheel(event) {
      if (event.isTrusted) reveal();
    }
    function sync() {
      if (!host2?.isConnected) return;
      if (!isPlaying(host2)) {
        if (hidden || timer != null || leaveTimer != null) show();
      } else if (!hidden && !timer && !leaveTimer && !isHoveringControl() && held == null) {
        schedule(idleDelay);
      }
    }
    function pause() {
      generation++;
      held = void 0;
      lastX = lastY = NaN;
      space = false;
      clearLeaveTimer();
      clearTimeout(timer);
      timer = void 0;
      overlay?.remove();
      overlay = void 0;
    }
    function bind(next) {
      if (next === host2) return;
      pause();
      hoveredControl = void 0;
      hostEvents?.abort();
      hostEvents = void 0;
      host2?.removeAttribute(idle);
      hidden = false;
      host2 = next;
      if (host2) {
        hostEvents = new AbortController();
        const opts = { passive: true, signal: hostEvents.signal };
        nativeListen.call(host2, "pointermove", onPointerMove, opts);
        nativeListen.call(host2, "pointerover", onPointerOver, opts);
        nativeListen.call(host2, "pointerout", onPointerOut, opts);
        nativeListen.call(host2, "pointerleave", onPointerLeave, opts);
        nativeListen.call(host2, "wheel", onWheel, opts);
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
        if (current !== generation || !host2?.contains(video)) return;
        const bounds = host2.getBoundingClientRect();
        overlay ??= feedback(host2);
        overlay.show(video.paused, Math.min(bounds.width, bounds.height) / 4);
      } catch (error) {
        console.warn(error);
      }
    }
    function input(event) {
      if (!event.isTrusted) return;
      const { target, type } = event;
      if (type === "blur" || type === "pointercancel" || type === "pointerup") {
        if (type === "blur") {
          space = false;
          hoveredControl = void 0;
          lastX = lastY = NaN;
        }
        if (held != null && (type === "blur" || event.pointerId === held)) {
          held = void 0;
          if (!isHoveringControl()) reveal();
        }
        return;
      }
      if (type === "keyup") {
        if (event.key === " " && space) {
          space = false;
          consume(event);
        }
        return;
      }
      if (!(target instanceof Element)) return;
      if (type === "click") {
        const item = target.closest("[role=menuitemcheckbox]");
        if (item && host2?.contains(item) && /^(영화 조명|Ambient mode)$/i.test(item.getAttribute("aria-label") || item.textContent.trim())) {
          manualAmbient = true;
          document.documentElement.removeAttribute("data-youtub-ambient-off");
        }
        if (!hidden && !timer && !leaveTimer && host2?.isConnected && !host2.contains(target)) schedule(idleDelay);
      } else if (type !== "input" && (host2?.contains(target) || target.closest(menus))) {
        if ((type === "focusin" || type === "focusout") && target === host2) return;
        if (type === "pointerdown" && event.button === 0) held = event.pointerId;
        if (isHoveringControl() && type !== "focusout") show();
        else reveal();
      }
      if (type !== "keydown" && type !== "click" || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.isComposing) return;
      if (type === "keydown") {
        if (event.key !== " ") return;
        if (event.repeat) {
          if (space) consume(event);
          return;
        }
      } else if (event.button !== 0 || !target.matches(`video, canvas, .html5-video-container, ${playerSelector}`) || target.closest(playerSelector) !== host2 || hasOpenMenu()) return;
      if (event.composedPath().some((node) => node instanceof Element && node.matches(interactive))) return;
      const media = getMedia(host2);
      if (!media || media.controls || media.readyState < 2 || target instanceof HTMLVideoElement && target !== media) return;
      consume(event);
      if (type === "keydown") space = true;
      else host2.focus({ preventScroll: true });
      void toggle(media);
    }
    return {
      input,
      bind,
      sync,
      media: sync,
      pause,
      resume() {
        document.documentElement?.toggleAttribute("data-youtub-ambient-off", !manualAmbient);
        sync();
      },
      dispose() {
        bind(null);
        document.documentElement?.removeAttribute("data-youtub-ambient-off");
      }
    };
  }

  // src/rate.js
  var slider = 'input[type="range"], [role="slider"]';
  var radio = '[role="menuitemradio"], .ytp-menuitem[aria-checked]';
  var speedPanel = ".ytp-playbackrate-menu, .ytp-speedslider, .ytp-speedslider-container, [data-playback-rate], [data-playback-speed]";
  function isRateSlider(item) {
    if (item.closest(speedPanel)) return true;
    const min = item.getAttribute("min") ?? item.getAttribute("aria-valuemin");
    const max = item.getAttribute("max") ?? item.getAttribute("aria-valuemax");
    const step = Number(item.getAttribute("step") ?? item.getAttribute("data-step"));
    return min !== null && min >= 0 && min <= 0.5 && max > 1 && max <= 4 && step > 0 && step < 1;
  }
  function isRateChoice(item) {
    if (item.closest(speedPanel)) return true;
    if (!item.closest(".ytp-settings-menu")) return false;
    if (item.matches(slider)) return isRateSlider(item);
    const panel = item.closest(".ytp-panel-menu, .ytp-panel");
    if (!panel) return false;
    if (Array.from(panel.querySelectorAll(slider)).some(isRateSlider)) return true;
    const rates = /* @__PURE__ */ new Set();
    for (const option of panel.querySelectorAll(radio)) {
      const match = /^(\d+(?:[.,]\d+)?)\s*[×x]?$/i.exec(option.textContent.trim());
      if (!match) continue;
      const rate = Number(match[1].replace(",", "."));
      if (rate > 0 && rate <= 4) rates.add(rate);
    }
    return rates.size >= 2 && Array.from(rates).some((rate) => !Number.isInteger(rate));
  }
  function createRateSession(host2, video, target, remember, now = () => performance.now()) {
    let pending, pointer, key, native;
    let started = false;
    let settled = false;
    let remaining = 2;
    let until = now() + 1e3;
    function syncNative() {
      try {
        const setter = host2.setPlaybackRate;
        if (!setter || !host2.getAvailablePlaybackRates?.()?.includes(target)) return;
        let actual = host2.getPlaybackRate?.() ?? video.playbackRate;
        if (actual !== target && (setter !== native?.setter || actual !== native.actual || target !== native.target)) {
          setter.call(host2, target);
          actual = host2.getPlaybackRate?.() ?? target;
        }
        native = { setter, actual, target };
      } catch {
        native = void 0;
      }
    }
    function apply() {
      syncNative();
      if (video.playbackRate !== target) {
        try {
          video.playbackRate = target;
        } catch {
        }
        if (video.playbackRate !== target) settled = true;
      }
    }
    function choose(value) {
      pending = void 0;
      target = value;
      settled = true;
      remember(value);
    }
    function input(event) {
      if (!event.isTrusted) return;
      const item = event.target;
      switch (event.type) {
        case "blur":
          key = pointer = pending = void 0;
          return;
        case "keyup":
          if (key === event.code) key = void 0;
          return;
        case "pointerup":
        case "pointercancel":
          if (pointer === event.pointerId) pointer = void 0;
          return;
        case "pointerdown":
          if (event.button === 0 && host2.contains(item) && !item.closest(`${speedPanel}, .ytp-settings-menu, button, input`))
            pointer = event.pointerId;
          return;
        case "keydown":
          if (event.ctrlKey || event.metaKey || event.altKey || item.closest("input, textarea, [contenteditable=true]")) return;
          if (event.key === " " || event.key === "ArrowRight") key = event.code;
          if (event.key !== "<" && event.key !== ">") return;
          break;
        default: {
          const control = item.closest(`${radio}, ${slider}, .ytp-speedslider`);
          if (!control || !host2.contains(control) || !isRateChoice(control)) {
            pending = void 0;
            return;
          }
          if (event.type === "click" && pending?.control === control && now() <= pending.until) return;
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
      if (!started && type === "playing") {
        started = true;
        remaining = 2;
        until = now() + 1e3;
      }
      if (actual === target) {
        if (type !== "ratechange") syncNative();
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
      release() {
        key = pointer = pending = void 0;
      }
    };
  }

  // src/messages.json
  var messages_default = {
    en: {
      function_setting_title: "Setting",
      function_is_comment_table_open: "Enable video details page interface optimization.",
      function_is_theme_progress_bar_open: "Enable video playback progress bar beautification.",
      function_is_speed_control_open: "Enable video fast forward (playback speed selectable).",
      function_is_mark_or_remove_ad_open: "Strike through ad text.",
      function_block_home_miniplayer: "Block automatic miniplayer on Home",
      function_framegen_auto: "Turn on Framegen automatically",
      function_framegen_delay: "Delay after playback starts",
      function_framegen_seconds: "sec",
      function_framegen_hint: "0–60 seconds. Close settings to apply."
    },
    ja: {
      function_setting_title: "設定",
      function_is_comment_table_open: "動画詳細ページのインターフェース最適化を有効にする。",
      function_is_theme_progress_bar_open: "動画再生の進行状況バーの装飾を有効にする。",
      function_is_speed_control_open: "動画の早送り（再生速度選択可能）を有効にする。",
      function_is_mark_or_remove_ad_open: "ページ広告のラベリングを有効にする。"
    },
    ko: {
      function_setting_title: "설정",
      function_is_comment_table_open: "동영상 상세 페이지 인터페이스 최적화 활성화.",
      function_is_theme_progress_bar_open: "동영상 재생 진행 바 장식 활성화.",
      function_is_speed_control_open: "동영상 빨리감기(재생 속도 선택 가능) 활성화.",
      function_is_mark_or_remove_ad_open: "광고 글자에 취소선 표시",
      function_block_home_miniplayer: "홈에서 자동 미니플레이어 차단",
      function_framegen_auto: "Framegen 자동 켜기",
      function_framegen_delay: "재생 후 대기 시간",
      function_framegen_seconds: "초",
      function_framegen_hint: "0~60초 · 창을 닫으면 적용됩니다."
    },
    ru: {
      function_setting_title: "Настройки",
      function_is_comment_table_open: "Включить оптимизацию интерфейса страницы деталей видео.",
      function_is_theme_progress_bar_open: "Включить улучшение панели прогресса воспроизведения видео.",
      function_is_speed_control_open: "Включить перемотку видео (выбор скорости воспроизведения).",
      function_is_mark_or_remove_ad_open: "Включить маркировку рекламы на странице."
    },
    id: {
      function_setting_title: "Pengaturan",
      function_is_comment_table_open: "Aktifkan pengoptimalan antarmuka halaman detail video.",
      function_is_theme_progress_bar_open: "Aktifkan pempercantik bilah progres pemutaran video.",
      function_is_speed_control_open: "Aktifkan percepatan video (kecepatan pemutaran dapat dipilih).",
      function_is_mark_or_remove_ad_open: "Aktifkan pelabelan iklan di halaman."
    },
    fr: {
      function_setting_title: "Paramètres",
      function_is_comment_table_open: "Activer l’optimisation de l’interface de la page de détails de la vidéo.",
      function_is_theme_progress_bar_open: "Activer l’embellissement de la barre de progression de la vidéo.",
      function_is_speed_control_open: "Activer l’avance rapide de la vidéo (vitesse de lecture sélectionnable).",
      function_is_mark_or_remove_ad_open: "Activer l’étiquetage des publicités sur la page."
    },
    pt: {
      function_setting_title: "Configurações",
      function_is_comment_table_open: "Ativar otimização da interface da página de detalhes do vídeo.",
      function_is_theme_progress_bar_open: "Ativar embelezamento da barra de progresso do vídeo.",
      function_is_speed_control_open: "Ativar avanço rápido do vídeo (velocidade de reprodução selecionável).",
      function_is_mark_or_remove_ad_open: "Ativar rotulagem de anúncios na página."
    },
    tr: {
      function_setting_title: "Ayarlar",
      function_is_comment_table_open: "Video detay sayfası arayüz optimizasyonunu etkinleştir.",
      function_is_theme_progress_bar_open: "Video oynatma ilerleme çubuğu güzelleştirmesini etkinleştir.",
      function_is_speed_control_open: "Video hızlı oynatmayı etkinleştir (oynatma hızı seçilebilir).",
      function_is_mark_or_remove_ad_open: "Sayfadaki reklam etiketlemesini etkinleştir."
    },
    "zh-CN": {
      function_setting_title: "设置",
      function_is_comment_table_open: "启用视频详情页面界面优化。",
      function_is_theme_progress_bar_open: "启用视频播放进度条美化。",
      function_is_speed_control_open: "启用视频快进（播放速度可选择）。",
      function_is_mark_or_remove_ad_open: "启用页面广告标记。"
    },
    "zh-TW": {
      function_setting_title: "設定",
      function_is_comment_table_open: "啟用影片詳情頁面介面優化。",
      function_is_theme_progress_bar_open: "啟用影片播放進度條美化。",
      function_is_speed_control_open: "啟用影片快轉（播放速度可選擇）。",
      function_is_mark_or_remove_ad_open: "啟用頁面廣告標記。"
    }
  };

  // src/settings.js
  var keys = {
    features: "yt/functionState_01",
    speed: "yt/videoPlaySpeed",
    loop: "py/videoLoop",
    theme: "yt/theme",
    framegen: "yt/framegenAuto",
    home: "yt/blockHomeMiniplayer"
  };
  var featureFields = [
    ["isCommentTableOpen", "isOpenCommentTable", "function_is_comment_table_open"],
    ["isThemeProgressBarOpen", "isOpenThemeProgressBar", "function_is_theme_progress_bar_open"],
    ["isSpeedControlOpen", "isOpenSpeedControl", "function_is_speed_control_open"],
    ["isMarkOrRemoveAdOpen", "isOpenMarkOrRemoveAd", "function_is_mark_or_remove_ad_open"]
  ];
  var seconds = (value) => Math.max(0, Math.min(60, Math.round(value)));
  function loadSettings() {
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
  function applyTheme(theme) {
    const previous = document.cookie.split(/;\s*/).find((field) => field.startsWith("PREF="))?.slice(5) || "";
    const fields = previous ? previous.split("&") : [];
    const index = fields.findIndex((field) => field.startsWith("f6="));
    const hex = fields[index]?.slice(3) || "0";
    const flags = /^[\da-f]+$/i.test(hex) ? BigInt("0x" + hex) : 0n;
    const updated = flags & ~0x80400n | (theme === "dark" ? 0x400n : 0x80000n);
    fields[index < 0 ? fields.length : index] = "f6=" + updated.toString(16);
    const value = fields.join("&");
    if (value !== previous) document.cookie = `PREF=${value}; path=/; domain=.youtube.com; secure`;
  }
  var host;
  function openSettings() {
    if (host?.isConnected) return;
    const { features, framegen, home } = loadSettings();
    const language = navigator.language;
    const locale = language.startsWith("zh") ? language === "zh-CN" ? "zh-CN" : "zh-TW" : language.split("-")[0];
    const text = { ...messages_default.en, ...messages_default[locale] };
    host = document.createElement("div");
    host.className = "dialog-gcc-mask";
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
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
    const dialog = document.createElement("dialog");
    dialog.lang = messages_default[locale] ? locale : "en";
    dialog.dir = "ltr";
    dialog.setAttribute("aria-labelledby", "settings-title");
    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.id = "settings-title";
    title.textContent = text.function_setting_title;
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close");
    close.addEventListener("click", (event) => {
      if (event.isTrusted) dialog.close();
    });
    header.append(title, close);
    dialog.append(header);
    dialog.addEventListener("close", () => {
      host.remove();
      location.reload();
    });
    dialog.addEventListener("click", (event) => {
      if (!event.isTrusted) event.preventDefault();
    }, true);
    const changes = /* @__PURE__ */ new Map();
    const field = (id, labelKey, type, save) => {
      const row = document.createElement("section");
      const label = document.createElement("label");
      label.htmlFor = id;
      label.textContent = text[labelKey];
      const input = document.createElement("input");
      input.id = id;
      input.type = type;
      changes.set(input, save);
      row.append(label, input);
      dialog.append(row);
      return input;
    };
    for (const [id, key, label] of featureFields) {
      field(id, label, "checkbox", (input) => {
        features[key] = input.checked;
        GM_setValue(keys.features, features);
      }).checked = features[key];
    }
    field(
      "blockHomeMiniplayer",
      "function_block_home_miniplayer",
      "checkbox",
      (input) => GM_setValue(keys.home, input.checked)
    ).checked = home;
    field("isFramegenAutoOpen", "function_framegen_auto", "checkbox", (input) => {
      framegen.enabled = input.checked;
      delay.disabled = !framegen.enabled;
      GM_setValue(keys.framegen, framegen);
    }).checked = framegen.enabled;
    let editing = false;
    let entered = framegen.delaySeconds;
    const delay = field("framegenDelaySeconds", "function_framegen_delay", "number", (input) => {
      if (Number.isFinite(entered) && seconds(entered) !== framegen.delaySeconds) {
        framegen.delaySeconds = seconds(entered);
        GM_setValue(keys.framegen, framegen);
      }
      input.value = entered = framegen.delaySeconds;
    });
    Object.assign(delay, { min: 0, max: 60, step: 1, value: entered, disabled: !framegen.enabled });
    delay.after(text.function_framegen_seconds);
    const hint = document.createElement("p");
    hint.id = "framegenSettingsHint";
    hint.textContent = text.function_framegen_hint;
    delay.setAttribute("aria-describedby", hint.id);
    dialog.append(hint);
    delay.addEventListener("beforeinput", (event) => {
      editing = event.isTrusted;
    });
    delay.addEventListener("input", (event) => {
      if (editing && event.isTrusted) entered = delay.valueAsNumber;
      editing = false;
    });
    dialog.addEventListener("change", (event) => {
      if (event.isTrusted && dialog.isConnected && dialog.getRootNode() === root)
        changes.get(event.target)?.(event.target);
    });
    root.append(style, dialog);
    document.body.append(host);
    dialog.showModal();
  }

  // src/icons.json
  var icons_default = {
    Setting: [
      "M449.194667 82.346667a128 128 0 0 1 125.610666 0l284.16 160a128 128 0 0 1 65.194667 111.530666v316.245334a128 128 0 0 1-65.194667 111.530666l-284.16 160a128 128 0 0 1-125.610666 0l-284.16-160a128 128 0 0 1-65.194667-111.530666V353.877333A128 128 0 0 1 165.034667 242.346667z m83.754666 74.410666a42.666667 42.666667 0 0 0-41.898666 0L206.933333 316.714667a42.666667 42.666667 0 0 0-21.76 37.162666v316.245334a42.666667 42.666667 0 0 0 21.76 37.162666l284.16 160a42.666667 42.666667 0 0 0 41.898667 0l284.16-160a42.666667 42.666667 0 0 0 21.76-37.162666V353.877333a42.666667 42.666667 0 0 0-21.76-37.162666zM512 341.333333a170.666667 170.666667 0 1 1 0 341.333334 170.666667 170.666667 0 0 1 0-341.333334z m0 85.333334a85.333333 85.333333 0 1 0 0 170.666666 85.333333 85.333333 0 0 0 0-170.666666z"
    ],
    Tool: [
      "M364.999 128.853H158.28c-52.383 0-95 42.617-95 95v206.719c0 52.383 42.617 95 95 95h206.719c52.383 0 95-42.617 95-95V223.853c0-52.384-42.617-95-95-95zM364.999 562.39H158.28c-52.383 0-95 42.617-95 95v206.719c0 52.383 42.617 95 95 95h206.719c52.383 0 95-42.617 95-95V657.39c0-52.383-42.617-95-95-95zM943.066 230.037L796.895 83.865c-17.943-17.943-41.8-27.825-67.175-27.825-25.376 0-49.232 9.881-67.175 27.825L516.372 230.037c-37.041 37.041-37.041 97.31 0 134.35l146.172 146.172c17.943 17.943 41.8 27.825 67.176 27.825 25.375 0 49.231-9.882 67.175-27.825l146.172-146.172c17.943-17.943 27.825-41.8 27.825-67.175s-9.882-49.233-27.826-67.175z m-21.212 113.137L775.682 489.346c-12.277 12.277-28.601 19.038-45.962 19.038-17.362 0-33.686-6.761-45.963-19.038L537.585 343.174c-25.343-25.344-25.343-66.581 0-91.924l146.173-146.172c12.276-12.277 28.6-19.038 45.962-19.038 17.361 0 33.685 6.761 45.962 19.038L921.854 251.25c12.276 12.277 19.038 28.6 19.038 45.962s-6.762 33.685-19.038 45.962zM798.887 562.39H592.168c-52.383 0-95 42.617-95 95v206.719c0 52.383 42.617 95 95 95h206.719c52.383 0 95-42.617 95-95V657.39c0-52.383-42.617-95-95-95z"
    ],
    Screenshot: [
      "M924.49999971 755.74999971h-93.74999942V287c0-52.49999971-41.24999971-93.75000029-93.75000029-93.75000029H268.25000029V99.50000029c0-22.5-15.00000029-37.50000029-37.50000029-37.50000029s-37.50000029 15.00000029-37.50000029 37.50000029v93.74999942H99.50000029c-22.5 0-37.50000029 15.00000029-37.50000029 37.50000029s15.00000029 37.50000029 37.50000029 37.50000029h93.74999942V737c0 52.49999971 41.24999971 93.75000029 93.75000029 93.75000029h468.74999971V924.49999971c0 22.5 15.00000029 37.50000029 37.50000029 37.50000029s37.50000029-15.00000029 37.50000029-37.50000029v-93.74999942H924.49999971c22.5 0 37.50000029-15.00000029 37.50000029-37.50000029s-15.00000029-37.50000029-37.50000029-37.50000029z m-187.49999971-487.49999942c11.25 0 18.74999971 7.49999971 18.74999971 18.74999971v299.99999971l-127.49999942-123.75c-15.00000029-15.00000029-37.50000029-15.00000029-52.50000058 0l-123.75 127.50000029L399.5 538.25000029c-15.00000029-15.00000029-33.75-15.00000029-48.75000029-3.75000029l-78.75 63.74999971V268.25000029H737z m-450 487.49999942c-11.25 0-18.74999971-7.49999971-18.74999971-18.74999971v-37.50000029l101.25-82.49999942 56.25 56.25c7.49999971 7.49999971 15.00000029 11.25 26.24999942 11.25s18.74999971-3.75000029 26.25000029-11.25l123.75-127.50000029 153.74999971 146.25v63.74999971H287z",
      "M399.5 485.74999971c45 0 82.50000029-37.50000029 82.50000029-82.49999942s-37.50000029-82.50000029-82.50000029-82.50000029-82.50000029 33.75-82.50000029 78.75 37.50000029 86.24999971 82.50000029 86.24999971z m0-112.5c15.00000029 0 29.99999971 11.25 29.99999971 30.00000058s-15.00000029 26.25000029-29.99999971 26.24999942-29.99999971-15.00000029-29.99999971-29.99999971 15.00000029-26.25000029 29.99999971-26.25000029z"
    ],
    SwitchTheme: [
      "M873.91601563 358.72753906A393.42480469 393.42480469 0 0 0 512 118.25c-217.546875 0.47460938-393.75 176.57226563-393.75 393.75s176.203125 393.27539063 393.75 393.75a393.95214844 393.95214844 0 0 0 361.91601563-547.02246094zM749.77050781 750.65820313A335.27636719 335.27636719 0 0 1 512 849.5V174.5a337.5 337.5 0 0 1 237.77050781 576.15820313z"
    ],
    PictureToPicture: [
      "M0 0h24v24H0z",
      "M11 19h-6a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v4",
      "M14 14m0 1a1 1 0 0 1 1 -1h5a1 1 0 0 1 1 1v3a1 1 0 0 1 -1 1h-5a1 1 0 0 1 -1 -1z"
    ],
    Loop: [
      "M286.95 286.95h450.1v134.61l178.78-178.78L737.05 64v134.61H198.61v269.22h88.34V286.95z m450.1 450.1h-450.1V602.44L108.17 781.22 286.95 960V825.39h538.44V556.17h-88.34v180.88z"
    ],
    NotLoop: [
      "M759.14 198.61V64l178.78 178.78-178.78 178.78V286.95H391.06l-90.44-88.34h458.52z m0 357.56h88.34v189.3l-88.34-90.44v-98.86zM86.09 209.13l56.79-56.79 750.87 750.87L836.96 960 702.35 825.39H309.03V960L130.25 781.22l178.78-178.78v134.61H611.9L309.03 434.18v33.65H220.7V343.74L86.09 209.13z"
    ]
  };

  // src/toolbar.js
  function icon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    const pip = name === "PictureToPicture";
    svg.setAttribute("viewBox", pip ? "0 0 24 24" : "0 0 1024 1024");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("fill", pip ? "none" : "currentColor");
    if (pip) {
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
    }
    for (const d of pip ? icons_default[name].slice(1) : icons_default[name]) {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    return svg;
  }
  function screenshot(video) {
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    const title = video.closest("ytd-watch-flexy")?.querySelector("ytd-watch-metadata h1") || document.querySelector("h1.title.ytd-video-primary-info-renderer, h1.watch-title-container");
    const seconds2 = Math.floor(video.currentTime);
    const hours = Math.floor(seconds2 / 3600);
    const timestamp = [hours || null, Math.floor(seconds2 / 60) % 60, seconds2 % 60].filter((n) => n !== null).join("-");
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.download = [title?.textContent.trim(), timestamp, "screenshot.png"].filter(Boolean).join(" ");
      link.href = url;
      try {
        link.click();
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1e3);
      }
    }, "image/png");
  }
  function button(name) {
    const node = document.createElement("button");
    node.type = "button";
    node.title = name;
    node.setAttribute("aria-label", name);
    return node;
  }
  function popup(trigger, id, name) {
    const panel = document.createElement("div");
    panel.hidden = true;
    panel.id = id;
    panel.className = "youtub-panel";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", name);
    trigger.setAttribute("aria-controls", id);
    trigger.setAttribute("aria-expanded", "false");
    let timeout;
    function hide() {
      clearTimeout(timeout);
      panel.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
    }
    function show() {
      clearTimeout(timeout);
      if (!panel.hidden) return;
      const anchor = trigger.getBoundingClientRect();
      const bounds = panel.parentElement.getBoundingClientRect();
      panel.style.setProperty("--button-x", `${anchor.left + anchor.width / 2 - bounds.left}px`);
      panel.style.setProperty("--button-y", `${anchor.top - bounds.top}px`);
      panel.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
    }
    trigger.addEventListener("mouseenter", show);
    trigger.addEventListener("mouseleave", () => {
      timeout = setTimeout(() => {
        if (!panel.matches(":focus-within")) hide();
      }, 100);
    });
    panel.addEventListener("mouseenter", () => clearTimeout(timeout));
    panel.addEventListener("mouseleave", () => {
      if (!panel.querySelector(":focus-visible")) hide();
    });
    trigger.addEventListener("click", (event) => {
      if (!event.isTrusted) return;
      show();
      if (!event.detail) (panel.querySelector("[aria-pressed=true]") || panel.querySelector("button")).focus();
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        hide();
        trigger.focus();
      }
    });
    panel.addEventListener("focusout", (event) => {
      if (!panel.contains(event.relatedTarget)) hide();
    });
    return { trigger, panel, hide };
  }
  var speedClass = "SpeedControl_Extension_Speed-Option-Item";
  function createToolbar(settings, getMedia, selectSpeed) {
    const tools = button("Toolbox");
    tools.id = "toolBox_extension_codehemu_x";
    tools.className = "ytp-button";
    tools.append(icon("Tool"));
    const toolbox = popup(tools, "toolbox_extension_container", "Video tools");
    toolbox.panel.classList.add("toolbox_extension_container");
    const actions = document.createElement("div");
    actions.className = "toolbox_extension_tools";
    toolbox.panel.append(actions);
    const menus2 = [toolbox];
    let host2, controls, speed, label;
    const options = /* @__PURE__ */ new Map();
    function action(title, image, run) {
      const item = button(title);
      item.className = "toolbox_extension_tool_btn";
      if (image) item.append(icon(image));
      item.addEventListener("click", (event) => {
        if (event.isTrusted && item.parentElement === actions && host2?.contains(item)) run(getMedia(host2));
      });
      actions.append(item);
      return item;
    }
    action("Setting", "Setting", openSettings);
    action("Switch the theme", "SwitchTheme", () => {
      const theme = settings.theme === "dark" ? "light" : "dark";
      GM_setValue(keys.theme, theme);
      applyTheme(theme);
      location.reload();
    });
    action("Screenshot", "Screenshot", screenshot);
    action("Picture to picture", "PictureToPicture", (video) => {
      if (video?.requestPictureInPicture && document.pictureInPictureEnabled && !document.pictureInPictureElement)
        video.requestPictureInPicture().catch(console.warn);
    });
    const loop = action("Loop", null, (video) => {
      if (!video) return;
      settings.loop = video.loop = !settings.loop;
      GM_setValue(keys.loop, settings.loop);
      renderLoop();
    });
    function renderLoop() {
      loop.setAttribute("aria-pressed", settings.loop);
      loop.replaceChildren(icon(settings.loop ? "Loop" : "NotLoop"));
    }
    renderLoop();
    if (settings.features.isOpenSpeedControl) {
      speed = button("Playback speed");
      speed.className = "ytp-button SpeedControl_Extension_Btn_X";
      const picker = popup(speed, "SpeedControl_Extension_Speed-Options", "Playback speed");
      picker.panel.classList.add("SpeedControl_Extension_Speed-Options");
      menus2.unshift(picker);
      for (const text of ["0.5", "0.75", "1.0", "1.25", "1.5", "2.0", "3.0"]) {
        const option = button(text + "x");
        option.className = speedClass;
        option.dataset.speed = text;
        option.textContent = text + "x";
        options.set(option, Number(text));
        picker.panel.append(option);
      }
      picker.panel.addEventListener("click", (event) => {
        const value = options.get(event.target);
        if (!event.isTrusted || !value || event.target.parentElement !== picker.panel || !host2?.contains(picker.panel)) return;
        const media = getMedia(host2);
        if (!media || !selectSpeed(value)) return;
        display(media.playbackRate);
        label?.remove();
        const feedback2 = document.createElement("div");
        label = feedback2;
        feedback2.id = "youtube-extension-text-box";
        feedback2.textContent = speed.textContent;
        host2.append(feedback2);
        feedback2.animate([{ opacity: 0.8 }, { opacity: 0 }], 1500).onfinish = () => feedback2.remove();
      });
    }
    function display(value) {
      if (!speed || !host2) return;
      const text = value + "×";
      if (speed.textContent === text) return;
      speed.textContent = text;
      speed.setAttribute("aria-label", `Playback speed ${text}`);
      for (const [option, rate] of options) {
        option.setAttribute("aria-pressed", rate === value);
        option.classList.toggle(speedClass + "-Active", rate === value);
      }
    }
    function intact() {
      return controls?.isConnected && host2.contains(controls) && menus2.every(({ trigger, panel }) => trigger.parentElement === controls && panel.parentElement === host2);
    }
    function detach() {
      label?.remove();
      for (const menu of menus2) {
        menu.hide();
        menu.trigger.remove();
        menu.panel.remove();
      }
      host2 = controls = null;
    }
    function mount(player, bar) {
      if (bar === controls && host2 === player && intact()) return;
      if (host2) detach();
      if (!bar) return;
      host2 = player;
      controls = bar;
      for (const node of player.querySelectorAll("#toolBox_extension_codehemu_x, .SpeedControl_Extension_Btn_X, #toolbox_extension_container, #SpeedControl_Extension_Speed-Options"))
        node.remove();
      bar.prepend(...menus2.map((menu) => menu.trigger));
      player.append(...menus2.map((menu) => menu.panel));
    }
    return { mount, display, intact, detach };
  }

  // src/player.js
  var overrides = /* @__PURE__ */ new Map();
  var wasAd = (record) => /(?:^|\s)ad-(showing|interrupting)(?:\s|$)/.test(record.oldValue || "");
  var structure = "video, .ytp-right-controls, .ytp-chrome-bottom, #movie_player, .html5-video-player, ytd-watch-flexy";
  function createPlayer(route, settings, framegen) {
    const speedEnabled = settings.features.isOpenSpeedControl;
    const watch = route.kind === "watch";
    const interaction = watch ? createInteraction(getMedia, isPlaying) : null;
    let host2, owner, video, controls, key, rate, toolbar, discoveryTimer;
    let ad = false;
    let ready = false;
    let watching = false;
    const parents = /* @__PURE__ */ new Map();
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
      if (expected === host2 && !ad) return video;
    }
    function isPlaying(expected) {
      if (!expected?.isConnected || expected.matches(".paused-mode, .ended-mode, .unstarted-mode")) return false;
      const current = expected === host2 ? video : expected.querySelector("video.html5-main-video, video");
      return !!current?.isConnected && !current.paused && !current.ended;
    }
    function disconnect() {
      observer.disconnect();
      parents.clear();
      clearTimeout(discoveryTimer);
      discoveryTimer = void 0;
      watching = false;
    }
    function observe(discover = true) {
      disconnect();
      watching = true;
      for (const leaf of [controls, video, host2]) {
        for (let node = leaf; node && !parents.has(node); node = node.parentElement) {
          parents.set(node, node.parentElement);
          if (node === owner || node === document.body) break;
        }
      }
      if (owner?.parentElement) parents.set(owner.parentElement, owner.parentElement.parentElement);
      for (const node of parents.keys()) {
        const attributes = node === owner ? ["video-id", "hidden", "aria-hidden", "theater", "full-bleed-player", "active", "aria-current", "class"] : node === host2 ? ["class", "hidden", "aria-hidden", "video-id"] : node === controls || node === video ? ["hidden", "aria-hidden", "class"] : ["hidden", "aria-hidden"];
        observer.observe(node, { childList: node !== video, attributeFilter: attributes, attributeOldValue: true });
      }
      if (!discover || host2 && video && controls) return;
      const pendingBar = video && host2.querySelector(".ytp-chrome-bottom, #controls");
      const root = pendingBar || host2 || route.id && findWatchPage(route.id) || document.getElementById("page-manager") || document.body || document.documentElement;
      if (!root) return;
      observer.observe(root, {
        subtree: true,
        childList: true,
        attributeOldValue: true,
        attributeFilter: ["class", "hidden", "aria-hidden", "video-id", "active", "aria-current", "theater", "full-bleed-player"]
      });
      discoveryTimer = setTimeout(() => observe(false), 15e3);
    }
    function onMutation(records) {
      let changed = false;
      let boundary = false;
      for (const record of records) {
        const node = record.target;
        if (record.type === "attributes") {
          if (record.attributeName !== "class") {
            changed = true;
          } else if (node === host2) {
            boundary ||= wasAd(record) && !host2.matches(ads);
            changed ||= ad !== host2.matches(ads) || host2.classList.contains("ytp-player-minimized");
            interaction?.sync();
          } else if (node === owner || node === video || node === controls || node.matches(structure)) {
            changed = true;
          }
        } else if (record.removedNodes.length && (parents.has(node) || node === owner?.parentElement)) {
          changed ||= controls && !toolbar.intact() || [...parents].some(([item, parent]) => item.parentElement !== parent);
        }
        if (!changed && record.addedNodes.length && (!host2 || !controls || !video || parents.has(node))) {
          for (const item of record.addedNodes) {
            if (item.nodeType === 1 && (item.matches(structure) || item.firstElementChild && item.querySelector(structure))) {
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
      const bar = ready ? findControls(next.host) : void 0;
      const nextKey = route.kind === "clip" ? `${route.key}/${next.owner?.getAttribute("video-id") || ""}` : route.key;
      const changed = host2 !== next.host || video !== next.video || key !== nextKey;
      const rebind = changed || !watching || owner !== next.owner || controls !== bar || bar && !toolbar?.intact() || [...parents].some(([item, parent]) => item.parentElement !== parent);
      if (!changed && host2 && !boundary) boundary = observer.takeRecords().some((r) => r.target === host2 && wasAd(r));
      key = nextKey;
      host2 = next.host;
      owner = next.owner;
      video = next.video;
      controls = bar;
      const wasAdvertising = ad;
      ad = !!host2?.matches(ads);
      if (changed || boundary || ad || wasAdvertising) rate = void 0;
      if (video && !ad) {
        if (ready && video.loop !== settings.loop) video.loop = settings.loop;
        if (speedEnabled) {
          rate ??= createRateSession(host2, video, overrides.get(key) ?? settings.speed, remember);
          if (!event || !(event.target instanceof HTMLVideoElement) || event.target === video) rate.sync(event?.type);
        }
      }
      if (!ready) return;
      if (host2 || !document.getElementById("movie_player")?.isConnected) interaction?.bind(host2);
      if (changed || boundary || ad !== wasAdvertising) interaction?.sync();
      if (rebind) {
        if (bar) toolbar ??= createToolbar(settings, getMedia, selectSpeed);
        toolbar?.mount(host2, bar);
        observe();
      }
      if (video && !ad) toolbar?.display(video.playbackRate);
      framegen?.update(ad ? null : video);
    }
    function media(event) {
      const target = event.target;
      if (!(target instanceof HTMLVideoElement)) return;
      if (target !== video && target.closest(excluded)) return;
      const playbackEvent = event.type === "playing" || event.type === "pause" || event.type === "ended";
      if (target !== video || route.kind === "clip" || !host2?.contains(video) || owner && route.id && owner.hasAttribute("video-id") && owner.getAttribute("video-id") !== route.id || ad !== host2.matches(ads) || ready && !toolbar?.intact()) {
        sync(event);
        if (playbackEvent && target === video) interaction?.media();
        return;
      }
      if (playbackEvent) interaction?.media();
      if (ad || video.closest(excluded) || video.closest(playerSelector) !== host2 || !rendered(video)) return;
      if (event.type === "loadedmetadata" && ready && video.loop !== settings.loop) video.loop = settings.loop;
      if (rate) {
        rate.sync(event.type);
        toolbar?.display(video.playbackRate);
      }
      if (event.type === "playing") framegen?.update(video);
    }
    function input(event) {
      if (event.type !== "focusin" && event.type !== "focusout" && !ad) rate?.input(event);
      interaction?.input(event);
    }
    return {
      sync,
      input,
      media,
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

  // src/vendor/tabview.js
  function tabview() {
    const doc = document;
    const root = doc.documentElement;
    const qs = (sel, base = doc) => base.querySelector(sel);
    const qsa = (sel, base = doc) => base.querySelectorAll(sel);
    const insp = (o) => (o ? o.polymerController || o.inst || o : 0) || 0;
    const isEl = (el) => el instanceof HTMLElement;
    const isFn = (fn) => typeof fn === "function";
    const hasA = (el, k) => el.hasAttribute(k);
    const getA = (el, k) => el.getAttribute(k);
    const delA = (el, k) => el.removeAttribute(k);
    const togA = (el, k, v) => el.toggleAttribute(k, v);
    const setAttr = (el, k, v) => {
      if (getA(el, k) !== String(v)) el.setAttribute(k, v);
    };
    const on = (t, e, fn, o) => t.addEventListener(e, fn, o);
    const makeMO = (fn) => new MutationObserver(fn);
    const deferRun = (fn, arg) => Promise.resolve(arg).then(fn).catch(console.warn);
    const readStore = (type, key) => {
      try {
        return window[type].getItem(key);
      } catch {
        return null;
      }
    };
    const writeStore = (type, key, val) => {
      try {
        window[type].setItem(key, val);
      } catch {
      }
    };
    const isPageDOM = (el, sel) => el instanceof Element && el.isConnected && !!el.closest(sel);
    const isWatchRoute = () => /^\/(watch|live|clip)(\/|$)/.test(location.pathname);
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
    const CHAT_OBS = { attributeFilter: [A_COLLAPSED, A_CHAT_ACTIVE] };
    const CM_OBS = { attributeFilter: [A_HIDDEN, A_CM_VID, A_CM_STATUS] };
    const LIST_OBS = { attributes: true, attributeFilter: [A_HIDDEN, A_COLLAPSED] };
    const INLINE_OBS = { attributeFilter: [A_IS_EXP, A_HIDDEN], subtree: true };
    const PANEL_OBS = { attributes: true, attributeFilter: [A_VIS, A_HIDDEN] };
    const PEND_OBS = { attributeFilter: [A_VIS, A_TID] };
    const MIRROR_OBS = { attributes: true, childList: true, characterData: true, subtree: true };
    function deferred() {
      let resolve;
      const promise = new Promise((done) => {
        resolve = done;
      });
      return Object.assign(promise, { resolve });
    }
    const configEvents = new AbortController();
    function applyConfig(config = window.yt?.config_ || window.ytcfg?.data_) {
      if (configEvents.signal.aborted || typeof config?.INNERTUBE_API_KEY !== "string" || !config?.EXPERIMENT_FLAGS || typeof config.EXPERIMENT_FLAGS !== "object") return;
      configEvents.abort();
      for (const flags of [config.EXPERIMENT_FLAGS, config.EXPERIMENTS_FORCED_FLAGS]) {
        if (!flags) continue;
        flags.web_watch_chat_hide_button_killswitch = false;
        flags.web_watch_theater_chat = false;
        flags.suppress_error_204_logging = true;
        flags.kevlar_watch_grid = false;
        for (const k of [
          "scoped_node_methods",
          "scoped_query_methods",
          "scoped_readonly_properties_batch_one",
          "parent_node",
          "children",
          "last_child"
        ]) flags["enable_shadydom_free_" + k] = false;
      }
    }
    if (window._ytConfigHacks) window._ytConfigHacks.add(applyConfig);
    for (const ev of ["yt-page-data-fetched", "yt-navigate-finish", "yt-action", "DOMContentLoaded"]) {
      on(doc, ev, () => applyConfig(), { signal: configEvents.signal, capture: true });
    }
    applyConfig();
    if (!configEvents.signal.aborted && !window._ytConfigHacks) {
      const watchConfig = (api) => {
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
          set(api) {
            delete window.ytcsi;
            if (api) watchConfig(api);
          }
        });
      }
    }
    let loadedFlag = 0;
    const markLoaded = (bit) => {
      loadedFlag |= bit;
      setAttr(root, "tabview-loaded", [..."icp"].filter((_, i) => loadedFlag & 1 << i).join(""));
    };
    const elements = new Proxy({}, {
      get(target, key) {
        return target[key]?.deref();
      },
      set(target, key, node) {
        target[key] = node ? new WeakRef(node) : null;
        return true;
      }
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
    const getWord = (idx) => langWords[pageLang][idx] || langWords.en[idx] || "";
    function getLangForPage() {
      const raw = root.lang || "";
      const lang = raw.split("-")[0].toLowerCase();
      const key = /^zh-(Hant|TW|HK|MO)/i.test(raw) ? "tw" : lang === "zh" ? "cn" : { ja: "jp", ko: "kr" }[lang] || lang;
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
    const zoomKey = (id) => "tyt-zoom-" + id;
    function buildTabs() {
      const bar = htmlElm("div", { id: "material-tabs", role: "tablist" });
      const content = htmlElm("div", { class: "tab-content" });
      for (const [num, name, hidden, vb, icon2, wIdx] of tabDefs) {
        const btnId = "tab-btn" + num;
        const panelId = "tab-" + name;
        const label = wIdx >= 0 ? htmlElm("span", {}, getWord(wIdx)) : htmlElm("span", { id: "tyt-cm-count" });
        const font = htmlElm("div", { class: "font-size-right" }, ...fontDefs.map(
          ([cls, aria, d]) => htmlElm(
            "button",
            { type: "button", class: "font-size-btn font-size-" + cls, "aria-label": aria, "tyt-di": "8rdLQ" },
            svgElm(12, 12, 50, 50, d, true)
          )
        ));
        const ripple = htmlElm(
          "paper-ripple",
          { class: "style-scope yt-icon-button" },
          htmlElm("div", { id: "background", class: "style-scope paper-ripple", style: "opacity:0;" }),
          htmlElm("div", { id: "waves", class: "style-scope paper-ripple" })
        );
        bar.append(htmlElm("a", {
          id: btnId,
          "tyt-di": "q9Kjc",
          [A_TAB_CONTENT]: "#" + panelId,
          class: hidden ? "tab-btn " + C_BTN_HIDDEN : "tab-btn",
          role: "tab",
          tabindex: "0",
          "aria-selected": "false",
          "aria-controls": panelId
        }, svgElm(16, 16, vb, vb, icon2), label, ripple, font));
        const panel = htmlElm("div", {
          id: panelId,
          class: "tab-content-cld tab-content-hidden",
          "tyt-hidden": "",
          "userscript-scrollbar-render": "",
          role: "tabpanel",
          "aria-labelledby": btnId
        });
        const saved = Number(readStore("localStorage", zoomKey(panelId)));
        if (saved >= 0.5 && saved <= 2) panel.style.zoom = String(Math.round(saved * 10) / 10);
        content.append(panel);
      }
      return htmlElm("div", { id: "right-tabs" }, htmlElm("tabview-view-pos-thead", {}), htmlElm("header", {}, bar), content);
    }
    let inPageRearrange = false;
    function rearrange(move) {
      const prev = inPageRearrange;
      inPageRearrange = true;
      try {
        return move();
      } finally {
        inPageRearrange = prev;
      }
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
      try {
        return cb();
      } finally {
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
      const chat = elements.chat?.isConnected ? elements.chat : [...qsa(S_CHAT)].sort((a, b) => b.getElementsByTagName("*").length - a.getElementsByTagName("*").length)[0];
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
        (qs("#show-hide-button .yt-spec-touch-feedback-shape", chat) || qs("#show-hide-button ytd-toggle-button-renderer", chat))?.click();
      }
    }
    const setPlaylistCollapsed = (collapsed) => {
      const cnt = insp(elements.playlist);
      if (cnt && typeof cnt.collapsed === "boolean") cnt.collapsed = collapsed;
    };
    const getPanelId = (p) => {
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
      hideEgmPanels([...qsa(`${T_FLEXY}[tyt-tab] #panels.${T_FLEXY} ${T_EGM}[${A_TID}][${A_VIS}]:not(${S_HIDDEN})`)].filter((p) => getA(p, A_VIS) === V_EXPANDED && !p.closest(S_HIDDEN)));
    };
    const jobs = /* @__PURE__ */ new Map();
    function schedule(task) {
      const token = /* @__PURE__ */ Symbol();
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
    const pluginAttributes = {
      attributeFilter: ["data-ytlstm-new-layout", "data-ytlstm-overlay-text-shadow", "data-ytlstm-theater-mode"]
    };
    const pluginDetectObserver = makeMO(() => {
      if (elements.flexy) setAttr(elements.flexy, "tyt-external-ytlstm", qs("[data-ytlstm-theater-mode]") ? "1" : "0");
      root.classList.add("external-ytlstm");
    });
    pluginDetectObserver.observe(root, pluginAttributes);
    if (doc.body) pluginDetectObserver.observe(doc.body, pluginAttributes);
    navigateFinishedPromise.then(() => {
      if (doc.body) pluginDetectObserver.observe(doc.body, pluginAttributes);
    });
    const funcCanCollapse = function() {
      const c = this.content || this.$.content;
      this.canToggle = this.shouldUseNumberOfLines && (this.alwaysCollapsed || this.collapsed || this.isToggled === false) ? this.alwaysToggleable || this.isToggled || c && c.offsetHeight < c.scrollHeight : this.alwaysToggleable || this.isToggled || c && c.scrollHeight > this.collapsedHeight;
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
      const lockId = commentsReady = /* @__PURE__ */ Symbol();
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
    const aoComment = makeMO((mutations) => {
      const cm = elements.comments;
      const flexy = elements.flexy;
      if (!cm) return;
      if (mutations.some((m) => m.target === cm && m.attributeName === A_HIDDEN)) {
        if (!hasA(cm, A_HIDDEN)) deferRun(settingCommentsVideoId, cm);
        schedule(removeKeepCommentsScroller);
      }
      if (flexy && mutations.some((m) => m.target === cm)) {
        const st = +getA(cm, A_CM_STATUS);
        if (st === 2) setAttr(flexy, A_CM_DISABLED, "");
        else if (st === 1) delA(flexy, A_CM_DISABLED);
        schedule(checkCommentsShouldBeHidden);
        syncCommentsTab(cm);
      }
    });
    const ioComment = new IntersectionObserver((entries) => {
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
    const roRightTabs = new ResizeObserver((entries) => {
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
      return (hasA(flexy, "theater") ? S_THEATER : 0) | (getA(flexy, "tyt-tab") ? S_TAB : 0) | (chat === "-" ? S_CHAT_OFF : chat === "+" ? S_CHAT_ON : 0) | (hasA(flexy, "is-two-columns_") ? S_TWO_COL : 0) | (hasA(flexy, A_EGM) ? S_PANEL : 0) | (doc.fullscreenElement ? S_FS : 0) | (hasA(flexy, "tyt-playlist-expanded") ? S_LIST : 0) | (getA(flexy, "tyt-external-ytlstm") === "1" ? S_YTLSTM : 0);
    }
    const updateChatLocation498 = function() {
      if (this.is !== "ytd-watch-grid") {
        secondaryInnerFn(() => {
          this.updatePageMediaQueries();
          this.schedulePlayerSizeUpdate_();
        });
      }
    };
    const mirrorObservers = /* @__PURE__ */ new Map();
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
      const sources = /* @__PURE__ */ new Set();
      for (const card of qsa('ytd-watch-metadata :is([slot="extra-content"], #extra-content) > *', flexy)) {
        if (!card.is) continue;
        const src = insp(card).data ? card : [...qsa(card.is, card.parentNode)].find((el) => insp(el).data);
        if (src) sources.add(src);
      }
      for (const [src, rec] of mirrorObservers) {
        if (!sources.has(src)) releaseMirror(src, rec);
      }
      const cards = [...sources].map(mirrorCard);
      const nodes = cards.map((c) => c.node);
      if (infoExp) nodes.unshift(infoExp);
      if (nodes.length !== container.childNodes.length || nodes.some((n, i) => n !== container.childNodes[i])) {
        rearrange(() => {
          for (const ch of [...container.childNodes]) if (ch !== infoExp) ch.remove();
          container.append(...cards.map((c) => c.node));
        });
      }
      for (const c of cards) c.refresh();
    };
    const layoutFix = () => {
      const wrapper = elements.secondaryWrapper;
      if (!wrapper?.isConnected) return;
      const chat = elements.chat;
      const container = chat?.closest("#columns [tyt-chat-container]");
      const siblings = [...wrapper.parentNode.childNodes].filter((n) => n !== wrapper && n !== container);
      const ref = tabs?.parentNode === wrapper ? tabs : null;
      const inPlace = !!container && container.parentNode === wrapper && (!ref || container.nextSibling === ref || Boolean(container.compareDocumentPosition(ref) & Node.DOCUMENT_POSITION_FOLLOWING));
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
    const panelObservers = /* @__PURE__ */ new Map();
    const pendingPanels = /* @__PURE__ */ new Map();
    const changedPanels = /* @__PURE__ */ new Set();
    const visiblePanels = /* @__PURE__ */ new Set();
    const panelChanged = (host2) => {
      changedPanels.add(host2);
      schedule(updateEgmPanels);
    };
    const releasePendingPanel = (host2) => {
      pendingPanels.get(host2)?.disconnect();
      pendingPanels.delete(host2);
      delA(host2, "tyt-egm-panel-jclmd");
    };
    const removeKeepCommentsScroller = async (lockId) => {
      await Promise.resolve();
      if (jobs.get(removeKeepCommentsScroller) === lockId && elements.flexy) delA(elements.flexy, A_KEEP_CM);
    };
    const updateEgmPanels = async (lockId) => {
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
          if (newlyVisible && (!targetVisible || targetVisible.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING)) {
            targetVisible = panel;
          }
        }
      }
      changedPanels.clear();
      if (targetVisible && visiblePanels.size > 1) {
        hideEgmPanels([...visiblePanels].filter((p) => p !== targetVisible));
      }
      togA(flexy, A_EGM, visiblePanels.size > 0);
    }
    let tmpLastVideoId = "";
    const getCurrentVideoId = () => {
      const flexy = elements.flexy;
      const cnt = insp(flexy);
      return typeof cnt?.videoId === "string" ? cnt.videoId : typeof flexy?.videoId === "string" ? flexy.videoId : flexy ? getA(flexy, "video-id") || "" : "";
    };
    function fixInlineExpanderDisplay(cnt) {
      for (const name of ["updateIsAttributedExpanded", "updateIsFormattedExpanded", "updateTextOnSnippetTypeChange", "updateStyles"]) {
        try {
          cnt?.[name]?.();
        } catch {
        }
      }
    }
    const setExpand = (cnt) => {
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
      collapse() {
      },
      computeExpandButtonOffset() {
        return 0;
      },
      dataChanged() {
      }
    };
    const fixedExpanders = /* @__PURE__ */ new WeakSet();
    function fixInlineExpanderMethods(cnt) {
      if (!cnt || fixedExpanders.has(cnt)) return;
      fixedExpanders.add(cnt);
      Object.assign(cnt, cloneMethods);
      if (typeof cnt.isResetMutation === "boolean") cnt.isResetMutation = true;
      if (typeof cnt.collapseLabel === "string") cnt.collapseLabel = "";
      fixInlineExpanderDisplay(cnt);
    }
    let uploadHost, resizeDeadline;
    const channelResize = new ResizeObserver((entries) => {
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
      if (uploadHost === next) {
        observeWatch(channelResize, next);
        return;
      }
      channelResize.disconnect();
      for (const type of ["pointerenter", "pointerleave"]) {
        uploadHost?.removeEventListener(type, channelHover);
        next?.addEventListener(type, channelHover);
      }
      uploadHost = next;
      observeWatch(channelResize, next);
    }
    const invalidFlexyParent = (host2) => {
      if (!isEl(host2)) return false;
      const owner = HTMLElement.prototype.closest.call(host2, T_FLEXY);
      return !owner || !!elements.flexy && elements.flexy.isConnected && !elements.flexy.closest(S_HIDDEN) && elements.flexy !== owner;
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
      "theater",
      "full-bleed-player",
      "full-bleed-no-max-width-columns",
      "is-two-columns_",
      "tyt-tab",
      "tyt-chat",
      A_EGM,
      "tyt-playlist-expanded",
      "tyt-external-ytlstm",
      "video-id"
    ];
    const FLEXY_OBS = { attributeFilter: flexyFilters };
    let flexyHost, flexyObserver, dirtyLayout = 0;
    const reconcileLayout = (flags) => {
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
    const reconcileRecords = (records) => {
      let flags = 0;
      for (const { attributeName } of records) {
        flags |= attributeName === "video-id" ? 7 : flexyFilters.indexOf(attributeName) < 4 ? 6 : 4;
      }
      if (flags) reconcileLayout(flags);
    };
    const bindFlexy = (host2, force = false) => {
      if (host2 === flexyHost) {
        if (host2 && !watchPaused) {
          flexyObserver ||= makeMO(reconcileRecords);
          flexyObserver.observe(host2, FLEXY_OBS);
          if (force) reconcileLayout(7);
        }
        return;
      }
      flexyObserver?.disconnect();
      for (const [elm, rec] of mirrorObservers) if (!host2?.contains(elm)) releaseMirror(elm, rec);
      for (const panel of panelObservers.keys()) panelChanged(panel);
      flexyHost = host2;
      if (!host2) return;
      flexyObserver ||= makeMO(reconcileRecords);
      observeWatch(flexyObserver, host2, FLEXY_OBS);
      reconcileLayout(7);
    };
    on(doc, "fullscreenchange", () => {
      if (flexyHost && !watchPaused) reconcileLayout(6);
    });
    on(doc, "visibilitychange", () => {
      if (!doc.hidden && layoutDeferred && !watchPaused) {
        layoutDeferred = false;
        fixForTabDisplay(0);
      }
    });
    const pendingChat = /* @__PURE__ */ new Map();
    const pausedChat = /* @__PURE__ */ new WeakMap();
    function releaseChat(cnt) {
      pausedChat.delete(cnt);
      pendingChat.get(cnt)?.cancel();
      pendingChat.delete(cnt);
    }
    function resumeChatRequests() {
      for (const host2 of qsa("ytd-live-chat-frame")) {
        const cnt = insp(host2);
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
      if (!isFn(cProto.urlChanged) || cProto.urlChanged66 || cProto.urlChangedAsync12 || cProto.urlChanged.length !== 0) return;
      cProto.urlChanged66 = cProto.urlChanged;
      cProto.urlChangedAsync12 = async function(...args) {
        releaseChat(this);
        const frame = this.chatframe || this.$?.chatframe;
        if (!(frame instanceof HTMLIFrameElement) || !this.data || this.collapsed) {
          return this.urlChanged66(...args);
        }
        const host2 = this.hostElement || this;
        if (watchPaused) {
          if (host2.isConnected && frame.isConnected) pausedChat.set(this, { frame, args });
          return;
        }
        let cancel;
        const ready = await new Promise((resolve) => {
          let settled = false;
          const finish = (ok) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            observer.disconnect();
            resolve(ok);
          };
          const observer = new IntersectionObserver((entries) => {
            if (entries.some(({ boundingClientRect: r }) => r.width > 0 && r.height > 0)) finish(true);
          });
          const timer = setTimeout(() => finish(true), 706);
          cancel = () => finish(false);
          pendingChat.set(this, { cancel, frame, args });
          observer.observe(frame);
        });
        if (ready && pendingChat.get(this)?.cancel === cancel) {
          pendingChat.delete(this);
          if (!watchPaused && host2.isConnected && frame.isConnected) return this.urlChanged66(...args);
        }
      };
      cProto.urlChanged = function(...args) {
        return this.urlChangedAsync12(...args);
      };
    }
    function fixForTabDisplay(isResize) {
      if (doc.hidden) {
        layoutDeferred = true;
        return;
      }
      bFixForResizedTabLater = false;
      for (const el of qsa("[io-intersected]")) {
        try {
          insp(el).calculateCanCollapse?.(true);
        } catch {
        }
      }
      if (isResize || !lastTab) return;
      const active = qs(".tab-content-cld:not(.tab-content-hidden)");
      if (!active) return;
      const cards = "ytd-video-description-infocards-section-renderer, yt-chip-cloud-renderer, ytd-horizontal-card-list-renderer, yt-horizontal-list-renderer";
      for (const node of qsa(lastTab === P_INFO ? cards : "yt-chip-cloud-renderer", active)) {
        try {
          insp(node).notifyResize?.();
        } catch {
        }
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
        "isTwoColumnsChanged_",
        "defaultTwoColumnLayoutChanged",
        "updatePlayerLocation",
        "updateCinematicsLocation",
        "updatePanelsLocation",
        "swatcherooUpdatePanelsLocation",
        "updateErrorScreenLocation",
        "updateFullBleedElementLocations",
        "updateWatchFeedLocation"
      ]) {
        const orig = cProto[name];
        if (isFn(orig)) cProto[name] = function(...args) {
          return secondaryInnerFn(() => orig.apply(this, args));
        };
      }
    }
    function onVideosAttached(host2) {
      if (isEl(host2) && host2.matches(`#columns #related ${T_VIDEOS}`) && !host2.matches(`#right-tabs ${T_VIDEOS}, ${S_HIDDEN} ${T_VIDEOS}`)) {
        onRelatedProvided(host2.closest("#related"));
        setAttr(host2, "tyt-videos-list", "");
      }
    }
    function onVideosDetached(host2) {
      if (hasA(host2, "tyt-videos-list")) {
        if (elements.related?.contains(host2)) elements.related = null;
        delA(host2, "tyt-videos-list");
      }
    }
    function settingCommentsVideoId(host2) {
      if (!isEl(host2) || !host2.classList.length || host2.closest("noscript")) return;
      const cnt = insp(host2);
      if (elements.comments !== host2 || !host2.isConnected || cnt.isAttached !== true || !cnt.data || cnt.hidden !== false) return;
      const vid = insp(elements.flexy)?.videoId;
      if (vid) setAttr(host2, A_CM_VID, vid);
      else delA(host2, A_CM_VID);
    }
    function checkCommentsShouldBeHidden() {
      const { comments: cm, flexy } = elements;
      if (!cm || !flexy || hasA(cm, A_HIDDEN)) return;
      const vid = insp(flexy).videoId;
      const cVid = typeof vid === "string" && getA(cm, A_CM_VID);
      if (cVid && cVid !== vid) setAttr(cm, A_HIDDEN, "");
    }
    function onCommentsDataChanged([host2, passedData]) {
      if (!host2 || !hasA(host2, A_CM_AREA)) return;
      const contents = (passedData ?? insp(host2)?.data)?.contents;
      const status = contents?.length === 1 && contents[0]?.messageRenderer ? 2 : contents?.length >= 1 && contents[0]?.commentThreadRenderer ? 1 : 0;
      if (status) setAttr(host2, A_CM_STATUS, status);
      else delA(host2, A_CM_STATUS);
      deferRun(settingCommentsVideoId, host2);
    }
    function patchComments(cProto) {
      cProto._createPropertyObserver?.("data", "_dataChanged498", void 0);
      cProto._dataChanged498 = function(data) {
        deferRun(onCommentsDataChanged, [this.hostElement || this, data]);
      };
    }
    function onCommentsAttached(host2) {
      if (!host2 || host2.id !== "comments" || hasA(host2, "engagement-panel")) return;
      if (elements.comments !== host2) aoComment.disconnect();
      elements.comments = host2;
      deferRun(settingCommentsVideoId, host2);
      observeWatch(aoComment, host2, CM_OBS);
      setAttr(host2, A_CM_AREA, "");
      syncCommentsTab(host2);
    }
    function onCommentsDetached(host2) {
      if (!hasA(host2, A_CM_AREA)) return;
      delA(host2, A_CM_AREA);
      if (elements.comments !== host2) return;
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
    const rescueComments = () => {
      if (!watchPaused && elements.flexy) adoptComments(elements.flexy);
    };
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
    function onCommentsHeaderAttached(host2) {
      if (!host2?.classList.contains("ytd-item-section-renderer")) return;
      if (host2 === qs(`[${A_CM_AREA}] ${T_CM_HDR}`) || host2.parentNode?.querySelector?.(`[${A_H_FIELD}]`)) {
        setAttr(host2, A_H_FIELD, "");
      }
    }
    function onCommentsHeaderDetached(host2) {
      if (host2 === headerHost) {
        headerMutationObserver?.disconnect();
        headerHost = headerParent = null;
      }
      if (hasA(host2, A_CM_CNT)) {
        delA(host2, A_CM_CNT);
        const cmCount = qs("#tyt-cm-count");
        if (cmCount && !qs(`${P_COMMENTS} ${T_CM_HDR}[${A_CM_CNT}]`)) cmCount.textContent = "";
      }
      delA(host2, A_H_FIELD);
    }
    function onCommentsHeaderDataChanged(host2) {
      if (!isEl(host2) || !host2.classList.length || host2.closest("noscript")) return;
      const isTarget = insp(host2) && host2.closest(P_COMMENTS) && qs(`${P_COMMENTS} ${T_CM_HDR}`) === host2 || !!host2.parentNode?.querySelector?.(`[${A_H_FIELD}]`);
      if (isTarget) {
        setAttr(host2, A_H_FIELD, "");
        if (elements.flexy) delA(elements.flexy, A_CM_DISABLED);
      }
      if (hasA(host2, A_H_FIELD) && host2.isConnected) {
        headerMutationObserver ||= makeMO(queueHeaderUpdate);
        headerHost = host2;
        if (headerParent !== host2.parentNode) {
          headerMutationObserver.disconnect();
          headerParent = host2.parentNode;
          observeWatch(headerMutationObserver, headerParent, { childList: true });
        }
        queueHeaderUpdate();
      }
    }
    function deferredCounterUpdate() {
      const nodes = qsa(`${P_COMMENTS} ${T_CM_HDR}[class]`);
      if (nodes.length !== 1) return;
      const host2 = nodes[0];
      const data = insp(host2).data;
      if (!data) return;
      const runs = data.commentsCount?.runs?.length ? data.commentsCount.runs : data.countText?.runs || [];
      let best = "";
      let digits = -1;
      for (const { text } of runs) {
        const count = text.replace(/\D/g, "").length;
        if (count > digits) {
          digits = count;
          best = text;
        }
      }
      const cmCount = qs("#tyt-cm-count");
      if (best) {
        setAttr(host2, A_CM_CNT, "");
        if (cmCount && cmCount.textContent !== best.trim()) cmCount.textContent = best.trim();
      } else {
        delA(host2, A_CM_CNT);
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
    function onExpanderChildrenChanged(host2) {
      if (host2 instanceof Node && hasA(host2, A_HIDDEN) && hasA(host2, A_MAIN_INFO) && host2.firstElementChild) {
        delA(host2, A_HIDDEN);
      }
    }
    function onExpanderAttached(host2) {
      if (isEl(host2) && host2.matches(`[${A_CM_AREA}] #contents ${T_EXP}#expander`) && !host2.matches(`${S_HIDDEN} ${T_EXP}#expander`)) {
        setAttr(host2, A_CM_ENTRY, "");
        observeWatch(ioComment, host2);
      }
    }
    function onExpanderDetached(host2) {
      if (hasA(host2, A_CM_ENTRY)) {
        ioComment.unobserve(host2);
        delA(host2, A_CM_ENTRY);
      }
    }
    const expansionKey = "__$tmp_UseAutoExpandInfoDesc$__";
    async function onDescBodyAttached(host2) {
      if (isEl(host2) && isPageDOM(host2, "[tyt-info-renderer]") && !hasA(host2, A_MAIN_INFO)) {
        elements.infoExpander = host2;
        infoExpanderElementProvidedPromise.resolve();
        setAttr(host2, A_MAIN_INFO, "");
        const lockId = infoReady = /* @__PURE__ */ Symbol();
        await rightTabsProvidedPromise;
        if (infoReady !== lockId || elements.infoExpander !== host2 || !host2.isConnected) return;
        host2.classList.add(A_MAIN_INFO);
        const inlineExp = qs(T_INLINE, host2);
        if (inlineHost !== inlineExp) {
          inlineObserver?.disconnect();
          inlineHost = inlineExp;
          if (inlineHost) {
            const cnt = insp(inlineHost);
            if (readStore("sessionStorage", expansionKey) && !cnt.isExpanded) setExpand(cnt);
            fixInlineExpanderMethods(cnt);
            fixInlineExpanderDisplay(cnt);
            inlineObserver = makeMO((records) => {
              if (inlineHost !== inlineExp || elements.infoExpander !== host2) return;
              if (records.some((r) => r.target === inlineHost && r.attributeName === A_IS_EXP)) {
                writeStore("sessionStorage", expansionKey, hasA(inlineHost, A_IS_EXP) ? "1" : "");
              }
              const cur = insp(inlineHost);
              if (readStore("sessionStorage", expansionKey) && !cur.isExpanded) setExpand(cur);
              fixInlineExpanderMethods(cur);
            });
            observeWatch(inlineObserver, inlineHost, INLINE_OBS);
          }
        }
        if (!host2.closest("#right-tabs")) place(qs(P_INFO), host2);
        else qs(`[${A_TAB_CONTENT}="${P_INFO}"]`)?.classList.toggle(C_BTN_HIDDEN, !elements.infoExpander?.closest(P_INFO));
        schedule(infoFix);
      }
      if (!isEl(host2) || !host2.classList.length || host2.closest("noscript") || !host2.isConnected) return;
      if (!isPageDOM(host2, `${P_INFO} [${A_MAIN_INFO}]`) && !host2.closest(P_INFO)) {
        let mirror = qs(`${T_DESC}[tyt-info-renderer]`);
        if (!mirror) {
          mirror = htmlElm(T_DESC, { "tyt-info-renderer": "" });
          nsTemplateObtain()?.appendChild(mirror);
        }
        insp(mirror).data = { ...insp(host2).data };
        fixInlineExpanderMethods(insp(qs(T_INLINE, mirror)));
        elements.infoExpanderRendererBack = host2;
        elements.infoExpanderRendererFront = mirror;
        host2.setAttribute("tyt-info-renderer-back", "");
        mirror.setAttribute("tyt-info-renderer-front", "");
      }
    }
    function onDescBodyDetached(host2) {
      if (!hasA(host2, A_MAIN_INFO)) return;
      if (elements.infoExpander === host2) {
        elements.infoExpander = null;
        inlineObserver?.disconnect();
        inlineHost = null;
      }
      delA(host2, A_MAIN_INFO);
    }
    function onChatAttached(host2) {
      if (!host2 || host2.id !== "chat" || !host2.isConnected) return;
      if (qs(`#columns.style-scope.${T_FLEXY} ${S_CHAT}`) !== host2) return;
      if (elements.chat !== host2) aoChat.disconnect();
      elements.chat = host2;
      observeWatch(aoChat, host2, CHAT_OBS);
      setAttr(host2, A_CHAT_ACTIVE, elements.flexy instanceof Element ? "CF" : "C");
      const container = host2.closest("#chat-container") || host2;
      if (container && !hasA(container, "tyt-chat-container")) {
        for (const prev of qsa("[tyt-chat-container]")) delA(prev, "tyt-chat-container");
        setAttr(container, "tyt-chat-container", "");
      }
      schedule(aoChatAttrChangeFn);
      schedule(layoutFix);
    }
    function onChatDetached(host2) {
      releaseChat(insp(host2));
      if (!hasA(host2, A_CHAT_ACTIVE)) return;
      delA(host2, A_CHAT_ACTIVE);
      if (elements.chat !== host2) return;
      aoChat.disconnect();
      elements.chat = null;
      if (elements.flexy) {
        delA(elements.flexy, "tyt-chat-collapsed");
        setAttr(elements.flexy, "tyt-chat", "");
      }
    }
    const egmSel = `#panels.${T_FLEXY} > ${T_EGM}`;
    function bindEgmPanelTarget(host2) {
      if (!host2.isConnected || !host2.matches(`${egmSel}[${A_TID}][${A_VIS}]`)) return;
      setAttr(host2, "tyt-egm-panel", "");
      panelChanged(host2);
      if (panelObservers.has(host2)) return;
      const obs = makeMO(() => panelChanged(host2));
      panelObservers.set(host2, obs);
      observeWatch(obs, host2, PANEL_OBS);
    }
    function onEgmPanelAttached(host2, immediate = false) {
      if (!host2.matches(egmSel)) return;
      if (!hasA(host2, A_TID) && getA(host2, A_VIS)?.includes("ENGAGEMENT_PANEL_VISIBILITY_")) {
        host2.setAttribute(A_TID, "tid051-" + crypto.randomUUID());
      }
      if (hasA(host2, A_TID) && hasA(host2, A_VIS)) {
        if (immediate) bindEgmPanelTarget(host2);
        else deferRun(bindEgmPanelTarget, host2);
      } else {
        host2.setAttribute("tyt-egm-panel-jclmd", "");
        if (!pendingPanels.has(host2)) {
          const obs = makeMO(() => {
            if (!hasA(host2, A_TID) || !hasA(host2, A_VIS)) return;
            releasePendingPanel(host2);
            bindEgmPanelTarget(host2);
          });
          pendingPanels.set(host2, obs);
          observeWatch(obs, host2, PEND_OBS);
        }
      }
    }
    function onEgmPanelDetached(host2) {
      if (hasA(host2, "tyt-egm-panel")) {
        panelObservers.get(host2)?.disconnect();
        panelObservers.delete(host2);
        changedPanels.delete(host2);
        visiblePanels.delete(host2);
        delA(host2, "tyt-egm-panel");
        schedule(updateEgmPanels);
      } else if (hasA(host2, "tyt-egm-panel-jclmd")) {
        releasePendingPanel(host2);
      }
    }
    function onPlaylistAttached(host2) {
      if (elements.playlist !== host2) aoPlayList.disconnect();
      elements.playlist = host2;
      observeWatch(aoPlayList, host2, LIST_OBS);
      schedule(aoPlayListAttrChangeFn);
    }
    function onPlaylistDetached(host2) {
      if (elements.playlist === host2) {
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
      const closeTab = () => {
        switchToTab(null);
        actioned = true;
      };
      const hideChat = () => {
        setChatCollapsed(true);
        actioned = true;
      };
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
        } else if ((q & (S_THEATER | S_CHAT_ON | S_TWO_COL)) === (S_THEATER | S_CHAT_ON | S_TWO_COL) && qs('[is-two-columns_][theater][tyt-chat="+"]')) {
          special = 2;
        }
      }
      if (!special) {
        const chatMask = S_CHAT_OFF | S_CHAT_ON;
        if (tr(S_LIST, 0, S_LIST)) lastPanel = "playlist";
        else if (tr(S_CHAT_ON, 0, S_CHAT_ON)) lastPanel = "chat";
        else if ((p & chatMask && !(q & chatMask) || tr(chatMask, S_CHAT_ON, S_CHAT_OFF)) && lastPanel === "chat") {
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
      const closeList = () => {
        lastPanel = lastTab || "";
        setPlaylistCollapsed(true);
        actioned = true;
      };
      const closeChat = () => {
        lastPanel = lastTab || "";
        hideChat();
      };
      const cancelTh = () => {
        ytBtnCancelTheater();
        actioned = true;
      };
      const bFix = q & S_TAB && bFixForResizedTabLater || tr(S_TAB, 0, S_TAB);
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
      } else if (tr(S_THEATER | S_TWO_COL | S_PANEL, S_TWO_COL, S_TWO_COL | S_PANEL) && q & (S_TAB | S_CHAT_ON)) {
        if (q & S_TAB) closeTab();
        if (q & S_CHAT_ON) hideChat();
      } else if (tr(S_THEATER | S_TWO_COL | S_CHAT_ON | S_TAB, S_TWO_COL | S_CHAT_ON, S_TWO_COL) && !(q & S_LIST)) {
        if (lastTab) {
          switchToTab(lastTab);
          actioned = true;
        }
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
      } else if (p & S_THEATER && (q & (S_THEATER | S_PANEL)) === 0) {
        if (lastPanel === "chat") {
          setChatCollapsed(false);
          actioned = true;
        } else if (lastPanel === lastTab && lastTab) {
          switchToTab(lastTab);
          actioned = true;
        }
      }
      if (!actioned && q & S_LIST) {
        lastPanel = "playlist";
        if (q & S_TAB) closeTab();
      }
      const blocked = p & S_TAB && (q & (S_TAB | S_LIST)) === S_LIST || p & S_CHAT_ON && (q & (S_CHAT_ON | S_LIST)) === S_LIST;
      const autoFix = !blocked && (!actioned && (p & (S_THEATER | S_TWO_COL)) === S_TWO_COL && (q & (S_THEATER | S_TWO_COL | S_CHAT_ON | S_TAB | S_PANEL | S_FS)) === S_TWO_COL || (q & 255) === (S_CHAT_OFF | S_TWO_COL));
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
          const btn = !hasA(qTab, "theater") && (qs(`a${S_CM_BTN}:not(.${C_BTN_HIDDEN})`) || qs(`a[${A_TAB_CONTENT}="#tab-videos"]:not(.${C_BTN_HIDDEN})`) || qs(`.tab-btn:not(.${C_BTN_HIDDEN})`));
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
    const hooksByTag = new Map(ceHooks.map((h) => [h.tag, h]));
    function dispatchHook(hook, method, host2) {
      const fn = hook[method];
      if (!fn) return;
      deferRun((node) => {
        if (method === "detached") {
          if (isEl(node) && !node.isConnected && !node.closest("noscript")) return fn(node);
          return;
        }
        if (hook.rawAttach) return fn(node);
        if (isEl(node) && node.isConnected && (node.classList.length || node.localName === "ytd-comments" && node.id === "comments") && !node.closest("noscript") && !invalidFlexyParent(node)) {
          return fn(node);
        }
      }, host2);
    }
    function mountTabs() {
      const flexy = elements.flexy;
      const inner = flexy?.querySelector("#secondary-inner");
      if (!inner?.isConnected) return;
      const related = qs("#related:not(#right-tabs *)", inner) || (flexy.contains(elements.related) ? elements.related : qs("#related", flexy));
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
        on(bar, "keydown", (evt) => {
          if (evt.target.matches(".tab-btn") && (evt.key === "Enter" || evt.key === " ")) onTabActivate(evt);
        });
        observeWatch(roRightTabs, tabs);
      }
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
        for (const host2 of qsa(`ytd-comments, ${T_CM_HDR}, ${T_EXP}, [tyt-info-renderer]`, tabs)) {
          const hook = hooksByTag.get(host2.localName);
          if (hook?.attached) dispatchHook(hook, "attached", host2);
          if (host2.localName === T_CM_HDR) deferRun(onCommentsHeaderDataChanged, host2);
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
      const flexyArr = Array.from(doc.getElementsByTagName(T_FLEXY)).filter((owner) => !owner.closest(S_HIDDEN) && !!qs("#player", owner));
      const flexy = flexyArr.length === 1 ? flexyArr[0] : null;
      const leaving = !flexy || pageType && pageType !== "watch" || !isWatchRoute() && (hasNavigated || isRightTabsInserted);
      if (leaving) {
        disconnectWatchObservers();
        belowRoot = null;
        if (!flexy) {
          bindFlexy(null);
          bindChannel(null);
        }
        if (hasNavigated || isRightTabsInserted || pageType && pageType !== "watch") watchPaused = true;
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
        retrieveCE(hook.tag).then((proto) => {
          if (hook.attached) {
            for (const method of ["attached", "detached"]) {
              const orig = proto[method];
              const backup = method + "498";
              if (proto[backup] || !isFn(orig)) continue;
              proto[backup] = orig;
              proto[method] = function(...args) {
                const host2 = this.hostElement || this;
                if (!inPageRearrange) dispatchHook(hook, method, host2);
                if (method === "attached" && hook.dataChanged) deferRun(hook.dataChanged, host2);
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
    on(doc, "load", (ev) => {
      if (ev.target instanceof HTMLScriptElement) markPlayerReady();
    }, untilPlayerReady);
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
    on(doc, "animationstart", (evt) => {
      if (evt.animationName === "relatedElementProvided") onRelatedProvided(evt.target);
    }, { capture: true, passive: true });
    markLoaded(1);
    ceHack();
  }

  // src/vendor/tabview.css
  var tabview_default = '@keyframes relatedElementProvided{0%{background-position-x:3px}to{background-position-x:4px}}\r\nhtml[tabview-loaded=icp] #related.ytd-watch-flexy{animation:relatedElementProvided 1ms linear 0s 1 normal forwards}\r\nhtml[tabview-loaded=icp] :is(#right-tabs,[hidden]) #related.ytd-watch-flexy{animation:initial}\r\n#secondary.style-scope.ytd-watch-flexy{position:relative}\r\n#secondary-inner.style-scope.ytd-watch-flexy{height:100%}\r\nytd-watch-flexy #secondary{--tyt-mt:var(--ytd-margin-6x);--tyt-mr:var(--ytd-margin-6x)}\r\nytd-watch-flexy[reduced-top-margin] #secondary{--tyt-mt:var(--ytd-margin-3x)}\r\nsecondary-wrapper{border:0;box-sizing:border-box;contain:size style;height:100%;inset:0 0 auto 0;max-height:calc(100vh - var(--ytd-toolbar-height,56px));padding:var(--tyt-mt) var(--tyt-mr) var(--tyt-mt) 0;position:absolute}\r\n#right-tabs,secondary-wrapper{display:flex;flex-direction:column;margin:0}\r\n#right-tabs{--tyt-border:var(--ytd-searchbox-legacy-border-color,var(--yt-spec-10-percent-layer));flex-grow:1;padding:0;position:relative}\r\n[tyt-tab=""] #right-tabs{flex-grow:0}\r\n[tyt-tab=""] #right-tabs .tab-content{border:0}\r\n#right-tabs .tab-content{border:1px solid var(--tyt-border);border-radius:0 0 12px 12px!important;border-top:0;box-sizing:border-box;display:flex;flex-grow:1;overflow:hidden;padding:0;position:relative}\r\nytd-watch-flexy[hide-default-text-inline-expander] #primary.style-scope.ytd-watch-flexy ytd-text-inline-expander{display:none}\r\nytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden{border:0;contain:strict;display:block!important;height:90px!important;left:2px;margin:0;overflow:hidden;padding:0;pointer-events:none!important;position:fixed!important;top:2px;visibility:collapse;width:90px!important;z-index:-1}\r\nytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments>ytd-item-section-renderer#sections{border:0;contain:strict;display:block!important;height:90px;margin:0;overflow:hidden;padding:0;width:90px}\r\nytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments>ytd-item-section-renderer#sections>#contents{border:0;contain:strict;display:flex!important;flex-direction:row;gap:60px;height:90px;margin:0;overflow:hidden;padding:0;width:90px}\r\nytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments #contents>*{display:none!important}\r\nytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments #contents>:is(:last-child,:only-of-type){display:block!important}\r\n#right-tabs #material-tabs{border:1px solid var(--tyt-border);border-radius:12px 12px 0 0!important;display:flex;overflow:hidden;padding:0;position:relative}\r\n[tyt-tab=""] #right-tabs #material-tabs{border-radius:12px!important}\r\nytd-watch-flexy:not([is-two-columns_]) #right-tabs #material-tabs{outline:0}\r\n#right-tabs #material-tabs a.tab-btn>*{pointer-events:none}\r\nytd-watch-flexy:not([is-two-columns_]) #right-tabs .tab-content{height:100%}\r\n#right-tabs .tab-content-cld{box-sizing:border-box;contain:layout paint;display:block;overflow:auto;padding:var(--ytd-margin-4x);position:relative;width:100%}\r\n#right-tabs #emojis.ytd-commentbox{inset:auto 0;width:auto}\r\nytd-watch-flexy[is-two-columns_] #right-tabs .tab-content-cld{contain:size style;height:100%;position:absolute;scrollbar-color:var(--yt-spec-icon-inactive) transparent;scrollbar-width:thin}\r\n#right-tabs .tab-content-cld.tab-content-hidden{contain:strict;display:none}\r\nhtml{--tyt-tp:var(--yt-sys-color-baseline--text-primary,var(--yt-spec-text-primary));--tyt-ts:var(--yt-sys-color-baseline--text-secondary,var(--yt-spec-text-secondary));--tabview-text-loading:"Loading"}\r\n#right-tabs .tab-btn{background:var(--ytd-searchbox-legacy-button-color,var(--yt-spec-general-background-a,var(--yt-spec-base-background)));border:0;border-bottom:4px solid transparent;color:var(--tyt-ts);cursor:pointer;display:inline-block;flex:1;font-size:12px;font-weight:500;line-height:18px;overflow:hidden;padding:14px 8px 10px;position:relative;text-align:center;text-decoration:none;text-transform:var(--yt-button-text-transform,inherit);transition:border .2s linear .1s;user-select:none!important;white-space:nowrap}\r\n#right-tabs .tab-btn>svg{fill:var(--iron-icon-fill-color,currentcolor);stroke:var(--iron-icon-stroke-color,none);color:var(--yt-button-color,inherit);height:18px;opacity:.5;pointer-events:none;vertical-align:bottom}\r\nytd-watch-flexy[tyt-comment-disabled] #right-tabs .tab-btn#tab-btn3{--tabview-btn-txt-ml:0px}\r\n#right-tabs .tab-btn>svg+span{margin-left:var(--tabview-btn-txt-ml,8px)}\r\n#right-tabs .tab-btn:is(.active,:hover)>svg{opacity:.9}\r\n#right-tabs .tab-btn.active{background-color:var(--ytd-searchbox-legacy-button-focus-color,var(--yt-spec-badge-chip-background));border-bottom:2px solid var(--main-color,var(--yt-sys-color-baseline--genai-4,var(--yt-sys-color-baseline--static-brand-red,var(--accent-color,var(--yt-brand-light-red)))));color:var(--tyt-tp);outline:0}\r\n#right-tabs .tab-btn:not(.active):hover{background-color:var(--ytd-searchbox-legacy-button-hover-color,var(--yt-spec-10-percent-layer));color:var(--tyt-tp)}\r\n#right-tabs .tab-btn.tab-btn-hidden{display:none}\r\n[tyt-comment-disabled] #right-tabs #tab-btn3{color:var(--yt-sys-color-baseline--text-disabled,var(--yt-spec-text-disabled))}\r\nytd-watch-flexy[tyt-comment-disabled] #right-tabs #tab-btn3 span#tyt-cm-count:empty{display:none}\r\n#right-tabs .tab-btn span#tyt-cm-count:empty:after{color:currentColor;content:var(--tabview-text-loading);display:inline-block;font-size:inherit;letter-spacing:2px;text-align:left;transform:scaleX(.8);width:4em}\r\nhtml:lang(ja){--tabview-text-loading:"読み込み中"}\r\nhtml:lang(ko){--tabview-text-loading:"로딩.."}\r\nhtml:is(:lang(zh-Hant),:lang(zh-TW),:lang(zh-HK)){--tabview-text-loading:"載入中"}\r\nhtml:lang(zh-Hans){--tabview-text-loading:"加载中"}\r\nhtml:lang(ru){--tabview-text-loading:"Загрузка"}\r\n#material-tabs a.tab-btn>.font-size-right{bottom:0;display:none;flex-direction:column;inset-inline-end:0;justify-content:space-evenly;padding:4px 0;pointer-events:auto;position:absolute;top:0;width:16px}\r\n#material-tabs a.tab-btn.active:is(:hover,:focus-within){padding-inline-end:20px}\r\n#material-tabs a.tab-btn.active:is(:hover,:focus-within)>.font-size-right{display:flex}\r\n#material-tabs .font-size-btn{align-items:center;background:var(--yt-spec-badge-chip-background);border:0;color:var(--tyt-ts);cursor:pointer;display:flex;height:12px;justify-content:center;line-height:100%;margin:0;padding:0;pointer-events:auto;width:12px}\r\n#material-tabs .font-size-btn:hover{background-color:var(--tyt-tp);color:var(--yt-spec-general-background-a,var(--yt-spec-base-background))}\r\nbody ytd-watch-flexy:not([is-two-columns_]) #columns.style-scope.ytd-watch-flexy{flex-direction:column}\r\nbody ytd-watch-flexy:not([is-two-columns_]) #secondary.style-scope.ytd-watch-flexy{box-sizing:border-box;display:block;width:100%}\r\nbody ytd-watch-flexy:not([is-two-columns_]) #secondary.style-scope.ytd-watch-flexy secondary-wrapper{contain:content;height:auto;padding-left:var(--ytd-margin-6x)}\r\nbody ytd-watch-flexy:not([is-two-columns_]) #secondary.style-scope.ytd-watch-flexy secondary-wrapper #right-tabs{overflow:auto}\r\n[tyt-chat="+"] secondary-wrapper>[tyt-chat-container]{display:flex;flex-direction:column;flex-grow:1;flex-shrink:0}\r\n[tyt-chat="+"] secondary-wrapper>[tyt-chat-container]>#chat{flex-grow:1}\r\nytd-watch-flexy[is-two-columns_]:not([theater]) #columns.style-scope.ytd-watch-flexy{min-height:calc(100vh - var(--ytd-toolbar-height,56px))}\r\nytd-watch-flexy[is-two-columns_]:not([full-bleed-player]) ytd-live-chat-frame#chat{height:auto!important;min-height:auto!important}\r\nytd-watch-flexy[tyt-tab^="#"]:not([is-two-columns_]):not([tyt-chat="+"]) #right-tabs{min-height:var(--ytd-watch-flexy-chat-max-height)}\r\nbody ytd-watch-flexy:not([is-two-columns_]) #chat.ytd-watch-flexy{margin-top:0}\r\nbody ytd-watch-flexy:not([is-two-columns_]) ytd-watch-metadata.ytd-watch-flexy{margin-bottom:0}\r\nytd-watch-metadata.ytd-watch-flexy ytd-metadata-row-container-renderer{display:none}\r\n#tab-info [show-expand-button] #expand-sizer.ytd-text-inline-expander{visibility:initial}\r\n#tab-info #collapse.button.ytd-text-inline-expander{display:none}\r\n#tab-info #social-links.ytd-video-description-infocards-section-renderer>:is(#left-arrow-container,#right-arrow-container)>:is(#left-arrow,#right-arrow){border:6px solid transparent;opacity:.65}\r\n#tab-info #social-links.ytd-video-description-infocards-section-renderer>:is(#left-arrow-container,#right-arrow-container)>:is(#left-arrow,#right-arrow):hover{opacity:1}\r\n#tab-info #social-links>div:is(#left-arrow-container,#right-arrow-container):before{background:transparent;content:"";display:block;height:40px;position:absolute;top:0;width:40px;z-index:-1}\r\n#tab-info #social-links>div#left-arrow-container:before{left:-20px}\r\n#tab-info #social-links>div#right-arrow-container:before{right:-20px}\r\nbody ytd-watch-flexy[is-two-columns_][tyt-egm-panel_] #columns.style-scope.ytd-watch-flexy #panels.style-scope.ytd-watch-flexy{display:flex;flex-direction:column;flex-grow:1;flex-shrink:0}\r\nbody ytd-watch-flexy[is-two-columns_][tyt-egm-panel_] #columns.style-scope.ytd-watch-flexy #panels.style-scope.ytd-watch-flexy ytd-engagement-panel-section-list-renderer[target-id][visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED]{display:flex;flex-direction:column;flex-grow:1;flex-shrink:0;height:0;max-height:none;min-height:auto}\r\nsecondary-wrapper [visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED] :is(#body.ytd-transcript-renderer,#content.ytd-transcript-renderer,ytd-transcript-renderer):not(:empty){flex-grow:1;height:auto;max-height:none;min-height:auto}\r\nsecondary-wrapper #content.ytd-engagement-panel-section-list-renderer{position:relative}\r\nsecondary-wrapper #content.ytd-engagement-panel-section-list-renderer>[panel-target-id]:only-child{contain:style size}\r\nsecondary-wrapper #content.ytd-engagement-panel-section-list-renderer ytd-transcript-segment-list-renderer.ytd-transcript-search-panel-renderer{contain:strict;flex-grow:1}\r\nbody ytd-watch-flexy[theater] #secondary.style-scope.ytd-watch-flexy{margin-top:var(--ytd-margin-3x);padding-top:0}\r\nbody ytd-watch-flexy[theater] secondary-wrapper{margin-top:0;padding-top:0}\r\nbody ytd-watch-flexy[theater] :is(#chat.ytd-watch-flexy,#playlist.ytd-watch-flexy){margin-bottom:var(--ytd-margin-2x)}\r\n#tab-comments ytd-comments#comments [field-of-cm-count]{margin-top:0}\r\n#tab-info>ytd-expandable-video-description-body-renderer{margin-bottom:var(--ytd-margin-3x)}\r\n#tab-info [class]:last-child{margin-bottom:0;padding-bottom:0}\r\n#tab-info ytd-rich-metadata-row-renderer ytd-rich-metadata-renderer{max-width:none}\r\nytd-watch-flexy[is-two-columns_] secondary-wrapper #chat.ytd-watch-flexy{margin-bottom:var(--ytd-margin-3x)}\r\nytd-watch-flexy[tyt-tab] tp-yt-paper-tooltip{contain:content;white-space:nowrap}\r\nytd-watch-info-text tp-yt-paper-tooltip{margin-bottom:-300px;margin-top:-96px}\r\n[hide-default-text-inline-expander] #bottom-row #description{font-size:1.2rem;line-height:1.8rem}\r\n[hide-default-text-inline-expander] #bottom-row #description yt-animated-rolling-number{font-size:inherit}\r\n[hide-default-text-inline-expander] #bottom-row #description #info-container{align-items:center}\r\nytd-watch-flexy[hide-default-text-inline-expander]{--tyt-bottom-watch-metadata-margin:6px}\r\n[hide-default-text-inline-expander] #bottom-row #description>#description-inner{margin:6px 12px}\r\n[hide-default-text-inline-expander] ytd-watch-metadata[title-headline-xs] h1{font-size:1.8rem}\r\nytd-watch-flexy[is-two-columns_][hide-default-text-inline-expander] #below.style-scope.ytd-watch-flexy ytd-merch-shelf-renderer{border:0;margin:0;padding:0}\r\nytd-watch-flexy[is-two-columns_][hide-default-text-inline-expander] #below.style-scope.ytd-watch-flexy ytd-watch-metadata.ytd-watch-flexy{margin-bottom:6px}\r\n#tab-info .yt-video-attribute-view-model--horizontal .yt-video-attribute-view-model__hero-section{flex-shrink:0}\r\n#tab-info .yt-video-attribute-view-model__overflow-menu{background:var(--yt-emoji-picker-category-background-color);border-radius:99px}\r\n#tab-info .yt-video-attribute-view-model--image-square.yt-video-attribute-view-model--image-large .yt-video-attribute-view-model__hero-section{max-height:128px}\r\n#tab-info .yt-video-attribute-view-model--image-large .yt-video-attribute-view-model__hero-section{max-width:128px}\r\n#tab-info ytd-reel-shelf-renderer #items.yt-horizontal-list-renderer ytd-reel-item-renderer.yt-horizontal-list-renderer{max-width:142px}\r\n#ytd-watch-info-text :is(#date-text,#view-count){align-items:center}\r\nytd-watch-info-text:not([detailed]) #info.ytd-watch-info-text a.yt-simple-endpoint.yt-formatted-string{pointer-events:none}\r\n#tab-info>[tyt-mirror]{overflow:visible!important}\r\n#tab-info #items.ytd-horizontal-card-list-renderer yt-video-attribute-view-model.ytd-horizontal-card-list-renderer{contain:layout}\r\n#tab-info :is(#thumbnail-container.ytd-structured-description-channel-lockup-renderer,ytd-media-lockup-renderer[is-compact] #thumbnail-container.ytd-media-lockup-renderer){flex-shrink:0}\r\nsecondary-wrapper ytd-donation-unavailable-renderer{--ytd-margin-6x:var(--ytd-margin-2x);--ytd-margin-5x:var(--ytd-margin-2x);--ytd-margin-4x:var(--ytd-margin-2x);--ytd-margin-3x:var(--ytd-margin-2x)}\r\n.tyt-metadata-hover-resized :is(#analytics-button,#purchase-button,#sponsor-button,#subscribe-button){display:none!important}\r\n.tyt-metadata-hover #upload-info{flex-basis:100vw;flex-shrink:0;max-width:max-content;min-width:max-content}\r\n#tab-info ytd-structured-description-playlist-lockup-renderer[collections] #playlist-thumbnail.style-scope{max-width:100%}\r\n#tab-info ytd-structured-description-playlist-lockup-renderer[collections] #lockup-container{padding:1px}\r\n#tab-info ytd-structured-description-playlist-lockup-renderer[collections] #thumbnail{outline:1px solid hsla(0,0%,50%,.5)}\r\nytd-live-chat-frame#chat[collapsed] ytd-message-renderer~#show-hide-button.ytd-live-chat-frame>ytd-toggle-button-renderer.ytd-live-chat-frame{padding:0}\r\n[tyt-playlist-expanded] secondary-wrapper>ytd-playlist-panel-renderer#playlist{flex:1 1 auto;overflow:auto}\r\n[tyt-playlist-expanded] secondary-wrapper>ytd-playlist-panel-renderer#playlist,[tyt-playlist-expanded] secondary-wrapper>ytd-playlist-panel-renderer#playlist>#container{max-height:unset!important}\r\nsecondary-wrapper ytd-playlist-panel-renderer{--ytd-margin-6x:var(--ytd-margin-3x)}\r\nytd-watch-flexy[theater] ytd-playlist-panel-renderer[collapsible][collapsed] .header.ytd-playlist-panel-renderer{padding:6px 8px}\r\nytd-watch-flexy[theater] #right-tabs .tab-btn{border-bottom:0;padding:8px 4px 6px}\r\nytd-watch-flexy{--tyt-bottom-watch-metadata-margin:12px}\r\n#bottom-row.style-scope .item{margin-right:var(--tyt-bottom-watch-metadata-margin,12px);margin-top:var(--tyt-bottom-watch-metadata-margin,12px)}\r\nbody[data-ytlstm-theater-mode] #secondary-inner[class]>secondary-wrapper[class]:not(#chat-container):not(#chat){display:flex!important}\r\nbody[data-ytlstm-theater-mode] secondary-wrapper{all:unset;height:100vh}\r\nbody[data-ytlstm-theater-mode] #right-tabs{display:none}\r\nbody[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] [tyt-chat="+"] secondary-wrapper :is([tyt-chat-container],#chat){flex-grow:unset}\r\nbody[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] :is(#chat-container.style-scope,#columns.style-scope.ytd-watch-flexy,#secondary-inner.style-scope.ytd-watch-flexy,#secondary.style-scope.ytd-watch-flexy,[tyt-chat-container].style-scope,secondary-wrapper){pointer-events:none}\r\nbody[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] #chat[class]{pointer-events:auto}\r\n#below ytd-watch-metadata .ytTextCarouselItemViewModelImageType{height:16px;width:16px}\r\n#below ytd-watch-metadata yt-text-carousel-item-view-model{column-gap:6px}\r\n#below ytd-watch-metadata ytd-watch-info-text#ytd-watch-info-text{font-size:inherit;line-height:inherit}\r\n#right-tabs .tab-content-cld::-webkit-scrollbar{width:4px}\r\n#right-tabs .tab-content-cld::-webkit-scrollbar-thumb{background-color:var(--yt-spec-icon-inactive);border-radius:4px}\r\n#right-tabs .tab-content-cld::-webkit-scrollbar-track{background:transparent}\r\n';

  // src/vendor/progress.css
  var progress_default = '.html5-play-progress,.ytp-play-progress{background:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAMCAIAAAAs6UAAAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAyJpVFh0WE1MOmNvbS5hZG9iZS54bXAAAAAAADw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDUuMy1jMDExIDY2LjE0NTY2MSwgMjAxMi8wMi8wNi0xNDo1NjoyNyAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvIiB4bWxuczp4bXBNTT0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL21tLyIgeG1sbnM6c3RSZWY9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9zVHlwZS9SZXNvdXJjZVJlZiMiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9wIENTNiAoV2luZG93cykiIHhtcE1NOkluc3RhbmNlSUQ9InhtcC5paWQ6QUNCQzIyREQ0QjdEMTFFMzlEMDM4Qzc3MEY0NzdGMDgiIHhtcE1NOkRvY3VtZW50SUQ9InhtcC5kaWQ6QUNCQzIyREU0QjdEMTFFMzlEMDM4Qzc3MEY0NzdGMDgiPiA8eG1wTU06RGVyaXZlZEZyb20gc3RSZWY6aW5zdGFuY2VJRD0ieG1wLmlpZDpBQ0JDMjJEQjRCN0QxMUUzOUQwMzhDNzcwRjQ3N0YwOCIgc3RSZWY6ZG9jdW1lbnRJRD0ieG1wLmRpZDpBQ0JDMjJEQzRCN0QxMUUzOUQwMzhDNzcwRjQ3N0YwOCIvPiA8L3JkZjpEZXNjcmlwdGlvbj4gPC9yZGY6UkRGPiA8L3g6eG1wbWV0YT4gPD94cGFja2V0IGVuZD0iciI/PovDFgYAAAAmSURBVHjaYvjPwMAAxjMZmBhA9H8INv4P4TPM/A+m04zBNECAAQBCWQv9SUQpVgAAAABJRU5ErkJggg==") repeat-x!important;background:linear-gradient(180deg,red 0,red 16.5%,#f90 0,#f90 33%,#ff0 0,#ff0 50%,#3f0 0,#3f0 66%,#09f 0,#09f 83.5%,#63f 0,#63f)!important;background:-webkit-linear-gradient(top,red,red 16.5%,#f90 0,#f90 33%,#ff0 0,#ff0 50%,#3f0 0,#3f0 66%,#09f 0,#09f 83.5%,#63f 0,#63f)!important;background:-moz-linear-gradient(top,red 0,red 16.5%,#f90 16.5%,#f90 33%,#ff0 33%,#ff0 50%,#3f0 50%,#3f0 66%,#09f 66%,#09f 83.5%,#63f 83.5%,#63f 100%)!important}.html5-load-progress,.ytp-load-progress{background:url("data:image/gif;base64,R0lGODlhMAAMAIAAAAxBd////yH/C05FVFNDQVBFMi4wAwEAAAAh+QQECgAAACwAAAAAMAAMAAACJYSPqcvtD6MKstpLr24Z9A2GYvJ544mhXQmxoesElIyCcB3dRgEAIfkEBAoAAAAsAQACAC0ACgAAAiGEj6nLHG0enNQdWbPefOHYhSLydVhJoSYXPO04qrAmJwUAIfkEBAoAAAAsBQABACkACwAAAiGEj6nLwQ8jcC5ViW3evHt1GaE0flxpphn6BNTEqvI8dQUAIfkEBAoAAAAsAQABACoACwAAAiGEj6nLwQ+jcU5VidPNvPtvad0GfmSJeicUUECbxnK0RgUAIfkEBAoAAAAsAAAAACcADAAAAiCEj6mbwQ+ji5QGd6t+c/v2hZzYiVpXmuoKIikLm6hXAAAh+QQECgAAACwAAAAALQAMAAACI4SPqQvBD6NysloTXL480g4uX0iW1Wg21oem7ismLUy/LFwAACH5BAQKAAAALAkAAAAkAAwAAAIghI8Joe0Po0yBWTaz3g/z7UXhMX7kYmplmo0rC8cyUgAAIfkEBAoAAAAsBQAAACUACgAAAh2Ejwmh7Q+jbIFZNrPeEXPudU74IVa5kSiYqOtRAAAh+QQECgAAACwEAAAAIgAKAAACHISPELfpD6OcqTGKs4bWRp+B36YFi0mGaVmtWQEAIfkEBAoAAAAsAAAAACMACgAAAh2EjxC36Q+jnK8xirOW1kavgd+2BYtJhmnpiGtUAAAh+QQECgAAACwAAAAALgALAAACIYSPqcvtD+MKicqLn82c7e6BIhZQ5jem6oVKbfdqQLzKBQAh+QQECgAAACwCAAIALAAJAAACHQx+hsvtD2OStDplKc68r2CEm0eW5uSN6aqe1lgAADs=")!important}.html5-scrubber-button,.ytp-scrubber-button{background:url("data:image/gif;base64,R0lGODlhIgAVAKIHAL3/9/+Zmf8zmf/MmZmZmf+Z/wAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh/wtYTVAgRGF0YVhNUDw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDUuMy1jMDExIDY2LjE0NTY2MSwgMjAxMi8wMi8wNi0xNDo1NjoyNyAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wTU09Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9tbS8iIHhtbG5zOnN0UmVmPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvc1R5cGUvUmVzb3VyY2VSZWYjIiB4bWxuczp4bXA9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC8iIHhtcE1NOk9yaWdpbmFsRG9jdW1lbnRJRD0ieG1wLmRpZDpDMkJBNjY5RTU1NEJFMzExOUM4QUM2MDAwNDQzRERBQyIgeG1wTU06RG9jdW1lbnRJRD0ieG1wLmRpZDpCREIzOEIzMzRCN0IxMUUzODhEQjgwOTYzMTgyNTE0QiIgeG1wTU06SW5zdGFuY2VJRD0ieG1wLmlpZDpCREIzOEIzMjRCN0IxMUUzODhEQjgwOTYzMTgyNTE0QiIgeG1wOkNyZWF0b3JUb29sPSJBZG9iZSBQaG90b3Nob3AgQ1M2IChXaW5kb3dzKSI+IDx4bXBNTTpEZXJpdmVkRnJvbSBzdFJlZjppbnN0YW5jZUlEPSJ4bXAuaWlkOkM1QkE2NjlFNTU0QkUzMTE5QzhBQzYwMDA0NDNEREFDIiBzdFJlZjpkb2N1bWVudElEPSJ4bXAuZGlkOkMyQkE2NjlFNTU0QkUzMTE5QzhBQzYwMDA0NDNEREFDIi8+IDwvcmRmOkRlc2NyaXB0aW9uPiA8L3JkZjpSREY+IDwveDp4bXBtZXRhPiA8P3hwYWNrZXQgZW5kPSJyIj8+Af/+/fz7+vn49/b19PPy8fDv7u3s6+rp6Ofm5eTj4uHg397d3Nva2djX1tXU09LR0M/OzczLysnIx8bFxMPCwcC/vr28u7q5uLe2tbSzsrGwr66trKuqqainpqWko6KhoJ+enZybmpmYl5aVlJOSkZCPjo2Mi4qJiIeGhYSDgoGAf359fHt6eXh3dnV0c3JxcG9ubWxramloZ2ZlZGNiYWBfXl1cW1pZWFdWVVRTUlFQT05NTEtKSUhHRkVEQ0JBQD8+PTw7Ojk4NzY1NDMyMTAvLi0sKyopKCcmJSQjIiEgHx4dHBsaGRgXFhUUExIREA8ODQwLCgkIBwYFBAMCAQAAIfkECQcABwAsAAAAACIAFQAAA6J4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93bqCA7f7TFaYoIFAMMwczB5EkTzJllEUttmIGoG5bfPBjDawD7CsJC67uWcv2CRov929C/q2ZpcBbYBmLGk6W1BRY4MUDnMvJEsBAXdlknk2fCeRk2iJliAijpBlEmigjR0plKSgpKWvEUheF4tUZqZID1RHjEe8PsDBBwkAIfkECQcABwAsAAAAACIAFQAAA6B4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93TqS40XiKSYgTLBgIBAMqE/zmQSaZEzns+jQ9pC/5dQJ0VIv5KMVWxqb36opxHrNvu9ptPfGbmsBbgSAeRdydCdjXWRPchQPh1hNAQF4TpM9NnwukpRyi5chGjqJEoSOIh0plaYsZBKvsCuNjY5ptElgDyFIuj6+vwcJACH5BAkHAAcALAAAAAAiABUAAAOfeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GKifWaddvNQAtszXYCxgR/Zy5jYTFeXmSDiIZGdQEBd06QSBQ5e4cEkE9nnZQaG2J4F4MSLx8rkqUSZBeurhlTUqsLsi60DpZxSWBJugcJACH5BAkHAAcALAAAAAAiABUAAAOgeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GuifWaddvNwMkZtmY7AWMEgGcKY2ExXl5khFMVc0Z1AQF3TpJShDl8iASST2efloV5JTyJFpgOch8dgW9KZxexshGNLqgLtbW0SXFwvaJfCQAh+QQJBwAHACwAAAAAIgAVAAADoXi63P7wmUmrnVGOzbvfRsYYXGGe6MmF4kEOaSGYMwq2LizHfDGwIlLPNKGZfi6gZmggEAy2iVPZEKZqzakq+1xUFFYe90lxTsHmim6HGpvf3eR7skYJ3PC5tyystc0AboFnVXQ9XFJTZIQOYUYFTQEBeWaSVF4bbCeRk1meBJYSL3WbaReMIxQfHXh6jaYXsbEQni6oaF21ERR7l0ksvA0JACH5BAkHAAcALAAAAAAiABUAAAOeeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMfFlA4hTITEMxkIBMOuADwmhzqeM6mashTCXKw2TVKQyKuTRSx2wegnNkyJ1ozpOFiMLqcEU8BZHx6NYW8nVlZefQ1tZgQBAXJIi1eHUTRwi0lhl48QL0sogxaGDhMlUo2gh14fHhcVmnOrrxNqrU9joX21Q0IUElm7DQkAIfkECQcABwAsAAAAACIAFQAAA6J4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93bqCA7f7TFaYoIFAMMwczB5EkTzJllEUttmIGoG5bfPBjDawD7CsJC67uWcv2CRov929C/q2ZpcBbYBmLGk6W1BRY4MUDnMvJEsBAXdlknk2fCeRk2iJliAijpBlEmigjR0plKSgpKWvEUheF4tUZqZID1RHjEe8PsDBBwkAIfkECQcABwAsAAAAACIAFQAAA6B4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93TqS40XiKSYgTLBgIBAMqE/zmQSaZEzns+jQ9pC/5dQJ0VIv5KMVWxqb36opxHrNvu9ptPfGbmsBbgSAeRdydCdjXWRPchQPh1hNAQF4TpM9NnwukpRyi5chGjqJEoSOIh0plaYsZBKvsCuNjY5ptElgDyFIuj6+vwcJACH5BAkHAAcALAAAAAAiABUAAAOfeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GKifWaddvNQAtszXYCxgR/Zy5jYTFeXmSDiIZGdQEBd06QSBQ5e4cEkE9nnZQaG2J4F4MSLx8rkqUSZBeurhlTUqsLsi60DpZxSWBJugcJACH5BAkHAAcALAAAAAAiABUAAAOgeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GuifWaddvNwMkZtmY7AWMEgGcKY2ExXl5khFMVc0Z1AQF3TpJShDl8iASST2efloV5JTyJFpgOch8dgW9KZxexshGNLqgLtbW0SXFwvaJfCQAh+QQJBwAHACwAAAAAIgAVAAADoXi63P7wmUmrnVGOzbvfRsYYXGGe6MmF4kEOaSGYMwq2LizHfDGwIlLPNKGZfi6gZmggEAy2iVPZEKZqzakq+1xUFFYe90lxTsHmim6HGpvf3eR7skYJ3PC5tyystc0AboFnVXQ9XFJTZIQOYUYFTQEBeWaSVF4bbCeRk1meBJYSL3WbaReMIxQfHXh6jaYXsbEQni6oaF21ERR7l0ksvA0JACH5BAkHAAcALAAAAAAiABUAAAOeeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMfFlA4hTITEMxkIBMOuADwmhzqeM6mashTCXKw2TVKQyKuTRSx2wegnNkyJ1ozpOFiMLqcEU8BZHx6NYW8nVlZefQ1tZgQBAXJIi1eHUTRwi0lhl48QL0sogxaGDhMlUo2gh14fHhcVmnOrrxNqrU9joX21Q0IUElm7DQkAOw==")!important;border:none!important;height:21px!important;margin-left:-18px!important;margin-top:0!important;transform:scale(.8);-webkit-transform:scale(.8);-moz-transform:scale(.8);-ms-transform:scale(.8);width:34px!important}.ytp-progress-bar-container:hover .ytp-load-progress,.ytp-progress-bar-container:hover .ytp-scrubber-button{image-rendering:pixelated}.html5-progress-bar-container,.ytp-progress-bar-container{height:12px!important}.html5-progress-bar,.ytp-progress-bar{margin-top:12px!important}.html5-progress-list,.video-ads .html5-progress-list.html5-ad-progress-list,.video-ads .ytp-progress-list.ytp-ad-progress-list,.ytp-progress-list{height:12px!important}.ytp-volume-slider-track{background:#0c4177!important}\n';

  // src/player.css
  var player_default = "html[data-youtub-ambient-off] ytd-watch-flexy #cinematics,\nhtml[data-youtub-block-home-miniplayer] :is(ytd-miniplayer, #movie_player.ytp-player-minimized) {\n  display: none !important;\n}\n\n[data-youtub-controls-hidden] {\n  cursor: none !important;\n}\n[data-youtub-controls-hidden] :is(.ytp-chrome-top, .ytp-chrome-bottom, .ytp-gradient-top, .ytp-gradient-bottom) {\n  opacity: 0 !important;\n  transition: opacity 0.1s cubic-bezier(0.4, 0, 1, 1) !important;\n}\n\n.youtub-playback-feedback, #youtube-extension-text-box {\n  position: absolute !important;\n  left: 50%;\n  top: 50%;\n  transform: translate(-50%, -50%);\n  z-index: 60;\n  display: grid;\n  place-items: center;\n  color: white;\n  opacity: 0;\n  pointer-events: none !important;\n}\n.youtub-playback-feedback {\n  width: var(--feedback-size);\n  height: var(--feedback-size);\n  border-radius: 50%;\n  background: rgb(0 0 0 / 50%);\n}\n.youtub-playback-feedback svg { width: 60%; height: 60%; pointer-events: none !important; }\n#youtube-extension-text-box { font: bold 30px system-ui; }\n\n#toolBox_extension_codehemu_x, .SpeedControl_Extension_Btn_X {\n  display: inline-flex !important;\n  justify-content: center;\n  align-items: center;\n  height: 100%;\n  width: 48px !important;\n  padding: 0;\n  border: none;\n  background: none;\n  color: white;\n  cursor: pointer;\n  float: left;\n}\n.SpeedControl_Extension_Btn_X { width: 4em !important; font: bold 14px system-ui !important; }\n#toolBox_extension_codehemu_x svg { width: 22px; height: 22px; }\n.youtub-panel {\n  position: absolute;\n  left: var(--button-x);\n  top: var(--button-y);\n  transform: translate(-50%, -100%);\n  background: rgb(0 0 0 / 75%);\n  color: white;\n  border-radius: 8px;\n  z-index: 1000;\n  padding: 10px;\n  max-height: 85%;\n  overflow-y: auto;\n}\n.youtub-panel[hidden] { display: none !important; }\n.youtub-panel button {\n  display: grid;\n  place-items: center;\n  cursor: pointer;\n  min-height: 25px;\n  min-width: 25px;\n  width: 100%;\n  padding: 2px;\n  font: bold 12px system-ui;\n  background: none;\n  color: white;\n  border: none;\n  border-radius: 5px;\n}\n.toolbox_extension_tools { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }\n.toolbox_extension_tools button { background: #f4f4f4; color: black; }\n.toolbox_extension_tools svg { width: 20px; height: 20px; }\n.toolbox_extension_tools button[aria-pressed=true] { background: #ffc5c5; }\n.SpeedControl_Extension_Speed-Options [aria-pressed=true] { color: #ff9393; text-decoration: underline; }\n:is(.youtub-panel button, #toolBox_extension_codehemu_x, .SpeedControl_Extension_Btn_X):focus-visible {\n  outline: 2px solid white !important;\n  outline-offset: 2px;\n}\n@media (hover: hover) {\n  .youtub-panel button:hover, .SpeedControl_Extension_Btn_X:hover { color: #f44; }\n}\n";

  // src/main.js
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
    const textContent = typeof ADG_policyApi !== "undefined" && ADG_policyApi.isSupported ? ADG_policyApi.createScript(source) : source;
    GM_addElement(document.head || document.documentElement, "script", { textContent });
    GM_addStyle(tabview_default);
  }
  function markAds() {
    const selectors = [
      "#masthead-ad",
      "ytd-rich-item-renderer.style-scope.ytd-rich-grid-row #content:has(.ytd-display-ad-renderer)",
      ".video-ads.ytp-ad-module",
      "tp-yt-paper-dialog:has(yt-mealbar-promo-renderer)",
      'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
      "#related #player-ads",
      "ytd-ad-slot-renderer",
      "yt-mealbar-promo-renderer",
      'ytd-popup-container:has(a[href="/premium"])',
      "ad-slot-renderer",
      "ytm-companion-ad-renderer"
    ];
    const style = document.createElement("style");
    style.id = "removeADHTMLElement_youtub";
    style.textContent = `${selectors.join(" *,")} *{text-decoration:line-through!important;text-decoration-thickness:2px!important}`;
    document.head.append(style);
  }
  function createPage(route, settings) {
    const watch = route.kind === "watch";
    const shorts = route.kind === "shorts";
    const framegen = (watch || shorts) && settings.framegen.enabled ? createFramegen(route, settings.framegen.delaySeconds) : null;
    const player = watch || route.kind === "live" || route.kind === "clip" ? createPlayer(route, settings, framegen) : null;
    const summary = watch ? createSummary(route) : null;
    const home = route.kind === "home" && settings.home ? createHome() : null;
    let listeners;
    function input(event) {
      if (event.type === "click") {
        summary?.click(event);
        framegen?.click(event);
      }
      player?.input(event);
    }
    function listen(target, names, fn, capture = true) {
      for (const type of names) target.addEventListener(type, fn, { capture, signal: listeners.signal });
    }
    function start2() {
      if (listeners) return;
      listeners = new AbortController();
      if (player) {
        const speed = settings.features.isOpenSpeedControl;
        const events = speed ? ["loadedmetadata", "loadeddata", "canplay", "play", "playing", "ratechange"] : ["loadedmetadata", "playing"];
        if (watch) events.push("pause", "ended");
        listen(document, events, player.media);
        if (watch || speed) {
          listen(window, ["keydown", "keyup", "pointerdown", "pointerup", "pointercancel", "click"], input);
          listen(window, ["blur"], input, false);
        }
        if (speed) listen(window, ["input"], input);
        if (watch) listen(window, ["focusin", "focusout"], input);
      }
      if (framegen) {
        listen(document, ["pause", "ended", "emptied"], framegen.stopped);
        if (shorts) {
          listen(document, ["playing"], framegen.update);
          listen(window, ["click"], input);
        }
      }
      if (home) listen(document, ["playing"], home.playing);
    }
    function update(event) {
      player?.sync(event);
      if (shorts) framegen?.update();
      if (document.body) home?.update();
    }
    function pause(pageHidden) {
      listeners?.abort();
      listeners = void 0;
      player?.pause(pageHidden);
      home?.pause();
      framegen?.pause();
      summary?.pause();
    }
    return {
      key: route.key,
      start: start2,
      update,
      pause,
      ready() {
        player?.ready();
        home?.update();
        if (shorts) framegen?.update();
        if (document.readyState === "complete") summary?.schedule();
      },
      loaded() {
        summary?.schedule();
      },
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
    let ready = document.readyState !== "loading";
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
      page.pause(event.type === "pagehide");
    }
    function update(event) {
      if (suspended) return;
      if (page.key !== readRoute().key) resume();
      else page.update(event);
    }
    function setup() {
      ready = true;
      GM_registerMenuCommand("Setting", openSettings);
      if (settings.theme) applyTheme(settings.theme);
      if (settings.features.isOpenMarkOrRemoveAd) markAds();
      if (!suspended) page.ready();
    }
    document.addEventListener("yt-navigate-start", pause, true);
    document.addEventListener("yt-navigate-finish", resume, true);
    document.addEventListener("yt-page-data-updated", update, true);
    document.addEventListener("yt-player-updated", update, true);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", resume);
    window.addEventListener("popstate", resume);
    window.addEventListener("load", () => {
      if (!suspended) page.loaded();
    }, { once: true });
    GM_addStyle(player_default);
    if (settings.features.isOpenThemeProgressBar) GM_addStyle(progress_default);
    page = createPage(readRoute(), settings);
    page.start();
    if (ready) setup();
    else document.addEventListener("DOMContentLoaded", setup, { once: true });
    if (settings.features.isOpenCommentTable) installLayout();
  }
  start();
})();
