// ==UserScript==
// @name        youtub
// @name:en     youtub
// @name:ko     youtub
// @description       A userscript that enhances YouTube with multiple useful features: optimized video details layout, screenshot capture, dark/light theme toggle, fast-forward controls, and more.
// @description:ko    YouTube를 다양한 유용한 기능으로 개선하는 사용자 스크립트로, 최적화된 비디오 상세 페이지 레이아웃, 스크린샷 캡처, 다크/라이트 테마 전환, 빠른 앞으로 감기 제어 등을 제공합니다.
// @namespace   youtub_adguard_local
// @version     1.1.5.22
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
    const DEBUG_5084 = false;
    const DEBUG_5085 = false;
    const DEBUG_handleNavigateFactory = false;
    const TAB_AUTO_SWITCH_TO_COMMENTS = true;
    try {
      let getWord = function(tag) {
        return langWords[pageLang][tag] || langWords["en"][tag] || "";
      }, buildTabs = function() {
        const tabButton = (id, content2, hidden, icon2, label2) => htmlElm(
          "a",
          { id, "tyt-di": "q9Kjc", "tyt-tab-content": content2, class: hidden ? "tab-btn tab-btn-hidden" : "tab-btn" },
          icon2,
          label2,
          htmlElm(
            "paper-ripple",
            { class: "style-scope yt-icon-button" },
            htmlElm("div", { id: "background", class: "style-scope paper-ripple", style: "opacity:0;" }),
            htmlElm("div", { id: "waves", class: "style-scope paper-ripple" })
          ),
          htmlElm(
            "div",
            { class: "font-size-right" },
            htmlElm("div", { class: "font-size-btn font-size-plus", "tyt-di": "8rdLQ" }, svgElm(12, 12, 50, 50, "M12 25H38M25 12V38", true)),
            htmlElm("div", { class: "font-size-btn font-size-minus", "tyt-di": "8rdLQ" }, svgElm(12, 12, 50, 50, "M12 25h26", true))
          )
        );
        const label = (word) => htmlElm("span", {}, getWord(word));
        const content = (id) => htmlElm("div", { id, class: "tab-content-cld tab-content-hidden", "tyt-hidden": "", "userscript-scrollbar-render": "" });
        return htmlElm(
          "div",
          { id: "right-tabs" },
          htmlElm("tabview-view-pos-thead", {}),
          htmlElm(
            "header",
            {},
            htmlElm(
              "div",
              { id: "material-tabs" },
              tabButton("tab-btn1", "#tab-info", (hiddenTabsByUserCSS & 1) === 1, svgElm(16, 16, 60, 60, svgInfo), label("info")),
              tabButton("tab-btn3", "#tab-comments", (hiddenTabsByUserCSS & 2) === 2, svgElm(16, 16, 120, 120, svgComments), htmlElm("span", { id: "tyt-cm-count" })),
              tabButton("tab-btn4", "#tab-videos", (hiddenTabsByUserCSS & 4) === 4, svgElm(16, 16, 90, 90, svgVideos), label("videos")),
              tabButton("tab-btn5", "#tab-list", true, svgElm(16, 16, 20, 20, svgPlayList), label("playlist"))
            )
          ),
          htmlElm("div", { class: "tab-content" }, content("tab-info"), content("tab-comments"), content("tab-videos"), content("tab-list"))
        );
      }, getLang = function() {
        let lang = "en";
        let htmlLang = ((document || 0).documentElement || 0).lang || "";
        switch (htmlLang) {
          case "en":
          case "en-GB":
            lang = "en";
            break;
          case "de":
          case "de-DE":
            lang = "du";
            break;
          case "fr":
          case "fr-CA":
          case "fr-FR":
            lang = "fr";
            break;
          case "zh-Hant":
          case "zh-Hant-HK":
          case "zh-Hant-TW":
            lang = "tw";
            break;
          case "zh-Hans":
          case "zh-Hans-CN":
            lang = "cn";
            break;
          case "ja":
          case "ja-JP":
            lang = "jp";
            break;
          case "ko":
          case "ko-KR":
            lang = "kr";
            break;
          case "ru":
          case "ru-RU":
            lang = "ru";
            break;
          default:
            lang = "en";
        }
        return lang;
      }, getLangForPage = function() {
        let lang = getLang();
        if (langWords[lang])
          pageLang = lang;
        else
          pageLang = "en";
      }, isTheater = function() {
        const ytdFlexyElm = elements.flexy;
        return ytdFlexyElm && ytdFlexyElm.hasAttribute000("theater");
      }, ytBtnSetTheater = function() {
        if (!isTheater()) {
          const sizeBtn = document.querySelector("ytd-watch-flexy #ytd-player button.ytp-size-button");
          if (sizeBtn)
            sizeBtn.click();
        }
      }, ytBtnCancelTheater = function() {
        if (isTheater()) {
          const sizeBtn = document.querySelector("ytd-watch-flexy #ytd-player button.ytp-size-button");
          if (sizeBtn)
            sizeBtn.click();
        }
      }, getSuitableElement = function(selector) {
        const elements2 = document.querySelectorAll(selector);
        let j = -1, h = -1;
        for (let i = 0, l = elements2.length; i < l; i++) {
          let d = elements2[i].getElementsByTagName("*").length;
          if (d > h) {
            h = d;
            j = i;
          }
        }
        return j >= 0 ? elements2[j] : null;
      }, ytBtnExpandChat = function() {
        const dom = getSuitableElement("ytd-live-chat-frame#chat");
        const cnt = insp(dom);
        if (cnt && typeof cnt.collapsed === "boolean") {
          if (typeof cnt.setCollapsedState === "function") {
            cnt.setCollapsedState({
              setLiveChatCollapsedStateAction: {
                collapsed: false
              }
            });
            if (cnt.collapsed === false)
              return;
          }
          cnt.collapsed = false;
          if (cnt.collapsed === false)
            return;
          if (cnt.isHiddenByUser === true && cnt.collapsed === true) {
            cnt.isHiddenByUser = false;
            cnt.collapsed = false;
          }
        }
        let button2 = document.querySelector("ytd-live-chat-frame#chat[collapsed] > .ytd-live-chat-frame#show-hide-button");
        if (button2) {
          button2 = button2.querySelector000("div.yt-spec-touch-feedback-shape") || button2.querySelector000("ytd-toggle-button-renderer");
          if (button2)
            button2.click();
        }
      }, ytBtnCollapseChat = function() {
        const dom = getSuitableElement("ytd-live-chat-frame#chat");
        const cnt = insp(dom);
        if (cnt && typeof cnt.collapsed === "boolean") {
          if (typeof cnt.setCollapsedState === "function") {
            cnt.setCollapsedState({
              setLiveChatCollapsedStateAction: {
                collapsed: true
              }
            });
            if (cnt.collapsed === true)
              return;
          }
          cnt.collapsed = true;
          if (cnt.collapsed === true)
            return;
          if (cnt.isHiddenByUser === false && cnt.collapsed === false) {
            cnt.isHiddenByUser = true;
            cnt.collapsed = true;
          }
        }
        let button2 = document.querySelector("ytd-live-chat-frame#chat:not([collapsed]) > .ytd-live-chat-frame#show-hide-button");
        if (button2) {
          button2 = button2.querySelector000("div.yt-spec-touch-feedback-shape") || button2.querySelector000("ytd-toggle-button-renderer");
          if (button2)
            button2.click();
        }
      }, ytBtnEgmPanelCore = function(arr) {
        if (!arr)
          return;
        if (!("length" in arr))
          arr = [arr];
        const ytdFlexyElm = elements.flexy;
        if (!ytdFlexyElm)
          return;
        let actions = [];
        for (const entry of arr) {
          if (!entry)
            continue;
          let panelId = entry.panelId;
          let toHide = entry.toHide;
          let toShow = entry.toShow;
          if (toHide === true && !toShow) {
            actions.push({
              "hideEngagementPanelEndpoint": {
                "panelIdentifier": panelId
              }
            });
          } else if (toShow === true && !toHide) {
            actions.push({
              "showEngagementPanelEndpoint": {
                "panelIdentifier": panelId
              }
            });
          }
        }
        if (actions.length > 0) {
          const cnt = insp(ytdFlexyElm);
          cnt.resolveCommand(
            {
              "signalServiceEndpoint": {
                "signal": "CLIENT_SIGNAL",
                "actions": actions
              }
            },
            {},
            false
          );
        }
        actions = null;
      }, getPanelIdentifier = function(panelElm) {
        const cnt = insp(panelElm);
        const panelIdentifier = (cnt.data || 0).panelIdentifier;
        if (panelIdentifier && typeof panelIdentifier === "string") {
          return panelIdentifier;
        }
        const tag = ((cnt.data || 0).identifier || 0).tag;
        if (tag && typeof tag === "string") {
          return tag;
        }
        const targetId = (cnt.data || 0).targetId;
        if (targetId && typeof targetId === "string") {
          return targetId;
        }
        const id = panelElm.getAttribute000("target-id") || "";
        return id;
      }, ytBtnCloseEngagementPanels = function() {
        const actions = [];
        for (const panelElm of document.querySelectorAll(
          `ytd-watch-flexy[tyt-tab] #panels.ytd-watch-flexy ytd-engagement-panel-section-list-renderer[target-id][visibility]:not([hidden])`
        )) {
          if (panelElm.getAttribute("visibility") == "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED" && !panelElm.closest("[hidden]")) {
            const pid = getPanelIdentifier(panelElm);
            actions.push({
              panelId: pid,
              toHide: true
            });
          }
        }
        ytBtnEgmPanelCore(actions);
      }, ytBtnOpenPlaylist = function() {
        const cnt = insp(elements.playlist);
        if (cnt && typeof cnt.collapsed === "boolean") {
          cnt.collapsed = false;
        }
      }, ytBtnClosePlaylist = function() {
        const cnt = insp(elements.playlist);
        if (cnt && typeof cnt.collapsed === "boolean") {
          cnt.collapsed = true;
        }
      };
      let executionFinished = 0;
      if (typeof CustomElementRegistry === "undefined")
        return;
      if (CustomElementRegistry.prototype.define000)
        return;
      if (typeof CustomElementRegistry.prototype.define !== "function")
        return;
      const HTMLElement_ = HTMLElement.prototype.constructor;
      const qsOne = (elm, selector) => {
        return HTMLElement_.prototype.querySelector.call(elm, selector);
      };
      const qsAll = (elm, selector) => {
        return HTMLElement_.prototype.querySelectorAll.call(elm, selector);
      };
      const defineProperties = (p, o) => {
        if (!p) {
          return;
        }
        for (const k of Object.keys(o)) {
          if (!o[k]) {
            delete o[k];
          }
        }
        return Object.defineProperties(p, o);
      };
      const replaceChildrenPolyfill = function replaceChildren(...new_children) {
        let el = this.firstChild;
        while (el) {
          const next = el.nextSibling;
          el.remove();
          el = next;
        }
        this.append(...new_children);
      };
      const pdsBaseDF = Object.getOwnPropertyDescriptors(DocumentFragment.prototype);
      if (pdsBaseDF.replaceChildren) {
        defineProperties(DocumentFragment.prototype, {
          replaceChildren000: pdsBaseDF.replaceChildren
        });
      } else {
        DocumentFragment.prototype.replaceChildren000 = replaceChildrenPolyfill;
      }
      const pdsBaseNode = Object.getOwnPropertyDescriptors(Node.prototype);
      if (!pdsBaseNode.appendChild000 && !pdsBaseNode.insertBefore000) {
        defineProperties(Node.prototype, {
          appendChild000: pdsBaseNode.appendChild,
          insertBefore000: pdsBaseNode.insertBefore
        });
      }
      const pdsBaseElement = Object.getOwnPropertyDescriptors(Element.prototype);
      if (!pdsBaseElement.setAttribute000 && !pdsBaseElement.querySelector000) {
        const nPdsElement = {
          setAttribute000: pdsBaseElement.setAttribute,
          getAttribute000: pdsBaseElement.getAttribute,
          hasAttribute000: pdsBaseElement.hasAttribute,
          removeAttribute000: pdsBaseElement.removeAttribute,
          querySelector000: pdsBaseElement.querySelector
        };
        if (pdsBaseElement.replaceChildren) {
          nPdsElement.replaceChildren000 = pdsBaseElement.replaceChildren;
        } else {
          Element.prototype.replaceChildren000 = replaceChildrenPolyfill;
        }
        defineProperties(Element.prototype, nPdsElement);
      }
      Element.prototype.setAttribute111 = function(p, v) {
        v = `${v}`;
        if (this.getAttribute000(p) === v)
          return;
        this.setAttribute000(p, v);
      };
      Element.prototype.incAttribute111 = function(p) {
        let v = +this.getAttribute000(p) || 0;
        v = v > 1e9 ? v + 1 : 9;
        this.setAttribute000(p, `${v}`);
        return v;
      };
      Element.prototype.assignChildren111 = function(previousSiblings, node, nextSiblings) {
        let nodeList = [];
        for (let t = this.firstChild; t instanceof Node; t = t.nextSibling) {
          if (t === node)
            continue;
          nodeList.push(t);
        }
        inPageRearrange = true;
        if (node.parentNode === this) {
          let fm = new DocumentFragment();
          if (nodeList.length > 0) {
            fm.replaceChildren000(...nodeList);
          }
          if (previousSiblings && previousSiblings.length > 0) {
            fm.replaceChildren000(...previousSiblings);
            this.insertBefore000(fm, node);
          }
          if (nextSiblings && nextSiblings.length > 0) {
            fm.replaceChildren000(...nextSiblings);
            this.appendChild000(fm);
          }
          fm.replaceChildren000();
          fm = null;
        } else {
          if (!previousSiblings)
            previousSiblings = [];
          if (!nextSiblings)
            nextSiblings = [];
          this.replaceChildren000(...previousSiblings, node, ...nextSiblings);
        }
        inPageRearrange = false;
        if (nodeList.length > 0) {
          for (const t of nodeList) {
            if (t instanceof Element && t.isConnected === false)
              t.remove();
          }
        }
        nodeList.length = 0;
        nodeList = null;
      };
      let secondaryInnerHold = 0;
      const secondaryInnerFn = (cb) => {
        if (secondaryInnerHold) {
          secondaryInnerHold++;
          let err, r;
          try {
            r = cb();
          } catch (e) {
            err = e;
          }
          secondaryInnerHold--;
          if (err)
            throw err;
          return r;
        } else {
          const ea = document.querySelector("#secondary-inner");
          const eb = document.querySelector("secondary-wrapper#secondary-inner-wrapper");
          if (ea && eb) {
            secondaryInnerHold++;
            let err, r;
            ea.id = "secondary-inner-";
            eb.id = "secondary-inner";
            try {
              r = cb();
            } catch (e) {
              err = e;
            }
            ea.id = "secondary-inner";
            eb.id = "secondary-inner-wrapper";
            secondaryInnerHold--;
            if (err)
              throw err;
            return r;
          } else {
            return cb();
          }
        }
      };
      const DISABLE_FLAGS_SHADYDOM_FREE = true;
      (() => {
        let e = "undefined" != typeof unsafeWindow ? unsafeWindow : void 0 instanceof Window ? void 0 : window;
        if (!e._ytConfigHacks) {
          let r = function(t2) {
            o(), t2 && e.removeEventListener("DOMContentLoaded", r, false);
          };
          let t = 4;
          class n extends Set {
            add(e2) {
              if (t <= 0)
                return void 0;
              "function" == typeof e2 && super.add(e2);
            }
          }
          let a = (async () => {
          })().constructor, i = e._ytConfigHacks = new n(), l = () => {
            let t2 = e.ytcsi.originalYtcsi;
            t2 && (e.ytcsi = t2, l = null);
          }, c = null, o = () => {
            if (t >= 1) {
              let n2 = (e.yt || 0).config_ || (e.ytcfg || 0).data_ || 0;
              if ("string" == typeof n2.INNERTUBE_API_KEY && "object" == typeof n2.EXPERIMENT_FLAGS)
                for (let a2 of (--t <= 0 && l && l(), c = true, i))
                  a2(n2);
            }
          }, f = 1, d = (t2) => {
            if (t2 = t2 || e.ytcsi)
              return e.ytcsi = new Proxy(t2, { get: (e2, t3, n2) => "originalYtcsi" === t3 ? e2 : (o(), c && --f <= 0 && l && l(), e2[t3]) }), true;
          };
          d() || Object.defineProperty(e, "ytcsi", {
            get() {
            },
            set: (t2) => (t2 && (delete e.ytcsi, d(t2)), true),
            enumerable: false,
            configurable: true
          });
          let { addEventListener: s, removeEventListener: y } = Document.prototype;
          new a((e2) => {
            if ("undefined" != typeof AbortSignal)
              s.call(
                document,
                "yt-page-data-fetched",
                e2,
                { once: true }
              ), s.call(document, "yt-navigate-finish", e2, { once: true }), s.call(
                document,
                "spfdone",
                e2,
                { once: true }
              );
            else {
              let t2 = () => {
                e2(), y.call(document, "yt-page-data-fetched", t2, false), y.call(document, "yt-navigate-finish", t2, false), y.call(document, "spfdone", t2, false);
              };
              s.call(document, "yt-page-data-fetched", t2, false), s.call(document, "yt-navigate-finish", t2, false), s.call(document, "spfdone", t2, false);
            }
          }).then(o), new a((e2) => {
            if ("undefined" != typeof AbortSignal)
              s.call(
                document,
                "yt-action",
                e2,
                { once: true, capture: true }
              );
            else {
              let t2 = () => {
                e2(), y.call(document, "yt-action", t2, true);
              };
              s.call(document, "yt-action", t2, true);
            }
          }).then(o), a.resolve().then(() => {
            "loading" !== document.readyState ? r() : e.addEventListener("DOMContentLoaded", r, false);
          });
        }
      })();
      let configOnce = false;
      window._ytConfigHacks.add((config_) => {
        if (configOnce)
          return;
        configOnce = true;
        const EXPERIMENT_FLAGS = config_.EXPERIMENT_FLAGS || 0;
        const EXPERIMENTS_FORCED_FLAGS = config_.EXPERIMENTS_FORCED_FLAGS || 0;
        for (const flags of [EXPERIMENT_FLAGS, EXPERIMENTS_FORCED_FLAGS]) {
          if (flags) {
            flags.web_watch_chat_hide_button_killswitch = false;
            flags.web_watch_theater_chat = false;
            flags.suppress_error_204_logging = true;
            flags.kevlar_watch_grid = false;
            if (DISABLE_FLAGS_SHADYDOM_FREE) {
              flags.enable_shadydom_free_scoped_node_methods = false;
              flags.enable_shadydom_free_scoped_query_methods = false;
              flags.enable_shadydom_free_scoped_readonly_properties_batch_one = false;
              flags.enable_shadydom_free_parent_node = false;
              flags.enable_shadydom_free_children = false;
              flags.enable_shadydom_free_last_child = false;
            }
          }
        }
      });
      const mWeakRef = typeof WeakRef === "function" ? (o) => o ? new WeakRef(o) : null : (o) => o || null;
      const kRef = (wr) => wr && wr.deref ? wr.deref() : wr;
      const Promise2 = (async () => {
      })().constructor;
      const delayPn = (delay) => new Promise2((fn) => setTimeout(fn, delay));
      const insp = (o) => o ? o.polymerController || o.inst || o || 0 : o || 0;
      const setTimeout_ = setTimeout.bind(window);
      const PromiseExternal = /* @__PURE__ */ ((resolve_, reject_) => {
        const h = (resolve, reject) => {
          resolve_ = resolve;
          reject_ = reject;
        };
        return class PromiseExternal extends Promise2 {
          constructor(cb = h) {
            super(cb);
            if (cb === h) {
              this.resolve = resolve_;
              this.reject = reject_;
            }
          }
        };
      })();
      var nextBrowserTick = void 0 !== nextBrowserTick && nextBrowserTick.version >= 2 ? nextBrowserTick : (() => {
        "use strict";
        const e = "undefined" != typeof self ? self : "undefined" != typeof global ? global : void 0;
        let t = true;
        if (!(function n2(s2) {
          return s2 ? t = false : e.postMessage && !e.importScripts && e.addEventListener ? (e.addEventListener("message", n2, false), e.postMessage("$$", "*"), e.removeEventListener("message", n2, false), t) : void 0;
        })())
          return void 0;
        const n = (async () => {
        })().constructor;
        let s = null;
        const o = /* @__PURE__ */ new Map(), { floor: r, random: i } = Math;
        let l;
        do {
          l = `$nextBrowserTick$${(i() + 8).toString().slice(2)}$`;
        } while (l in e);
        const a = l, c = a.length + 9;
        e[a] = 1;
        e.addEventListener("message", (e2) => {
          if (0 !== o.size) {
            const t2 = (e2 || 0).data;
            if ("string" == typeof t2 && t2.length === c && e2.source === (e2.target || 1)) {
              const e3 = o.get(t2);
              e3 && ("p" === t2[0] && (s = null), o.delete(t2), e3());
            }
          }
        }, false);
        const d = (t2 = o) => {
          if (t2 === o) {
            if (s)
              return s;
            let t3;
            do {
              t3 = `p${a}${r(314159265359 * i() + 314159265359).toString(36)}`;
            } while (o.has(t3));
            return s = new n((e2) => {
              o.set(t3, e2);
            }), e.postMessage(t3, "*"), t3 = null, s;
          }
          {
            let n2;
            do {
              n2 = `f${a}${r(314159265359 * i() + 314159265359).toString(36)}`;
            } while (o.has(n2));
            o.set(n2, t2), e.postMessage(n2, "*");
          }
        };
        return d.version = 2, d;
      })();
      const isPassiveArgSupport = typeof IntersectionObserver === "function";
      const bubblePassive = isPassiveArgSupport ? { capture: false, passive: true } : false;
      const capturePassive = isPassiveArgSupport ? { capture: true, passive: true } : true;
      class Attributer {
        constructor(list) {
          this.list = list;
          this.flag = 0;
        }
        makeString() {
          let k = 1;
          let s = "";
          let i = 0;
          while (this.flag >= k) {
            if (this.flag & k) {
              s += this.list[i];
            }
            i++;
            k <<= 1;
          }
          return s;
        }
      }
      const mLoaded = new Attributer("icp");
      const wrSelfMap = /* @__PURE__ */ new WeakMap();
      const elements = new Proxy({
        related: null,
        comments: null,
        infoExpander: null
      }, {
        get(target, prop) {
          return kRef(target[prop]);
        },
        set(target, prop, value) {
          if (value) {
            let wr = wrSelfMap.get(value);
            if (!wr) {
              wr = mWeakRef(value);
              wrSelfMap.set(value, wr);
            }
            target[prop] = wr;
          } else {
            target[prop] = null;
          }
          return true;
        }
      });
      const getMainInfo = () => {
        const infoExpander = elements.infoExpander;
        if (!infoExpander)
          return null;
        const mainInfo = infoExpander.matches("[tyt-main-info]") ? infoExpander : infoExpander.querySelector000("[tyt-main-info]");
        return mainInfo || null;
      };
      const asyncWrap = (asyncFn) => {
        return () => {
          Promise2.resolve().then(asyncFn);
        };
      };
      let pageType = null;
      let pageLang = "en";
      const langWords = {
        "en": {
          "info": "Info",
          "videos": "Videos",
          "playlist": "Playlist"
        },
        "jp": {
          "info": "情報",
          "videos": "動画",
          "playlist": "再生リスト"
        },
        "tw": {
          "info": "資訊",
          "videos": "影片",
          "playlist": "播放清單"
        },
        "cn": {
          "info": "资讯",
          "videos": "视频",
          "playlist": "播放列表"
        },
        "du": {
          "info": "Info",
          "videos": "Videos",
          "playlist": "Playlist"
        },
        "fr": {
          "info": "Info",
          "videos": "Vidéos",
          "playlist": "Playlist"
        },
        "kr": {
          "info": "정보",
          "videos": "동영상",
          "playlist": "재생목록"
        },
        "ru": {
          "info": "Описание",
          "videos": "Видео",
          "playlist": "Плейлист"
        }
      };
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
      const svgPlayList = `M0 3h12v2H0zm0 4h12v2H0zm0 4h8v2H0zm16 0V7h-2v4h-4v2h4v4h2v-4h4v-2z`;
      const getGMT = () => {
        let m = /* @__PURE__ */ new Date("2023-01-01T00:00:00Z");
        return m.getDate() === 1 ? `+${m.getHours()}` : `-${24 - m.getHours()}`;
      };
      const svgNS = "http://www.w3.org/2000/svg";
      const svgElm = (w, h, vw, vh, d, stroke) => {
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("width", w);
        svg.setAttribute("height", h);
        svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
        if (stroke) {
          svg.setAttribute("stroke", "currentColor");
          svg.setAttribute("stroke-width", "6");
          svg.setAttribute("stroke-linecap", "round");
          svg.setAttribute("vector-effect", "non-scaling-size");
        }
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", d);
        svg.append(path);
        return svg;
      };
      const htmlElm = (tag, attributes, ...children) => {
        const node = document.createElement(tag);
        for (const name in attributes) node.setAttribute(name, attributes[name]);
        node.append(...children);
        return node;
      };
      let hiddenTabsByUserCSS = 0;
      const _locks = {};
      const lockGet = new Proxy(
        _locks,
        {
          get(target, prop) {
            return target[prop] || 0;
          },
          set(target, prop, val) {
            return true;
          }
        }
      );
      const lockSet = new Proxy(
        _locks,
        {
          get(target, prop) {
            if (target[prop] > 1e9)
              target[prop] = 9;
            return target[prop] = (target[prop] || 0) + 1;
          },
          set(target, prop, val) {
            return true;
          }
        }
      );
      const videosElementProvidedPromise = new PromiseExternal();
      const navigateFinishedPromise = new PromiseExternal();
      let isRightTabsInserted = false;
      const rightTabsProvidedPromise = new PromiseExternal();
      const infoExpanderElementProvidedPromise = new PromiseExternal();
      const pluginAttributes = {
        attributeFilter: ["data-ytlstm-new-layout", "data-ytlstm-overlay-text-shadow", "data-ytlstm-theater-mode"]
      };
      const pluginDetectObserver = new MutationObserver(() => {
        if (elements.flexy) {
          elements.flexy.setAttribute111(
            "tyt-external-ytlstm",
            document.querySelector("[data-ytlstm-theater-mode]") ? "1" : "0"
          );
        }
        plugin["external.ytlstm"].activate();
      });
      pluginDetectObserver.observe(document.documentElement, pluginAttributes);
      if (document.body)
        pluginDetectObserver.observe(document.body, pluginAttributes);
      navigateFinishedPromise.then(() => {
        if (document.body)
          pluginDetectObserver.observe(document.body, pluginAttributes);
      });
      const funcCanCollapse = function(s) {
        const content = this.content || this.$.content;
        this.canToggle = this.shouldUseNumberOfLines && (this.alwaysCollapsed || this.collapsed || this.isToggled === false) ? this.alwaysToggleable || this.isToggled || content && content.offsetHeight < content.scrollHeight : this.alwaysToggleable || this.isToggled || content && content.scrollHeight > this.collapsedHeight;
      };
      const aoChatAttrChangeFn = async (lockId) => {
        if (lockGet["aoChatAttrAsyncLock"] !== lockId)
          return;
        const chatElm = elements.chat;
        const ytdFlexyElm = elements.flexy;
        if (chatElm && ytdFlexyElm) {
          const isChatCollapsed = chatElm.hasAttribute000("collapsed");
          if (isChatCollapsed) {
            ytdFlexyElm.setAttribute111("tyt-chat-collapsed", "");
          } else {
            ytdFlexyElm.removeAttribute000("tyt-chat-collapsed");
          }
          ytdFlexyElm.setAttribute111("tyt-chat", isChatCollapsed ? "-" : "+");
        }
      };
      const aoPlayListAttrChangeFn = async (lockId) => {
        if (lockGet["aoPlayListAttrAsyncLock"] !== lockId)
          return;
        const playlistElm = elements.playlist;
        const ytdFlexyElm = elements.flexy;
        let doAttributeChange = 0;
        if (playlistElm && ytdFlexyElm) {
          if (playlistElm.closest("[hidden]")) {
            doAttributeChange = 2;
          } else if (playlistElm.hasAttribute000("collapsed")) {
            doAttributeChange = 2;
          } else {
            doAttributeChange = 1;
          }
        } else if (ytdFlexyElm) {
          doAttributeChange = 2;
        }
        if (doAttributeChange === 1) {
          if (ytdFlexyElm.getAttribute000("tyt-playlist-expanded") !== "") {
            ytdFlexyElm.setAttribute111("tyt-playlist-expanded", "");
          }
        } else if (doAttributeChange === 2) {
          if (ytdFlexyElm.hasAttribute000("tyt-playlist-expanded")) {
            ytdFlexyElm.removeAttribute000("tyt-playlist-expanded");
          }
        }
      };
      const aoChat = new MutationObserver(() => {
        Promise2.resolve(lockSet["aoChatAttrAsyncLock"]).then(aoChatAttrChangeFn).catch(console.warn);
      });
      const aoPlayList = new MutationObserver(() => {
        Promise2.resolve(lockSet["aoPlayListAttrAsyncLock"]).then(aoPlayListAttrChangeFn).catch(console.warn);
      });
      const aoComment = new MutationObserver(async (mutations) => {
        const commentsArea = elements.comments;
        const ytdFlexyElm = elements.flexy;
        if (!commentsArea)
          return;
        let bfHidden = false;
        let bfCommentsVideoId = false;
        let bfCommentDisabled = false;
        for (const mutation of mutations) {
          if (mutation.attributeName === "hidden" && mutation.target === commentsArea) {
            bfHidden = true;
          } else if (mutation.attributeName === "tyt-comments-video-id" && mutation.target === commentsArea) {
            bfCommentsVideoId = true;
          } else if (mutation.attributeName === "tyt-comments-data-status" && mutation.target === commentsArea) {
            bfCommentDisabled = true;
          }
        }
        if (bfHidden) {
          if (!commentsArea.hasAttribute000("hidden")) {
            Promise2.resolve(commentsArea).then(eventMap["settingCommentsVideoId"]).catch(console.warn);
          }
          Promise2.resolve(lockSet["removeKeepCommentsScrollerLock"]).then(removeKeepCommentsScroller).catch(console.warn);
        }
        if ((bfHidden || bfCommentsVideoId || bfCommentDisabled) && ytdFlexyElm) {
          const commentsDataStatus = +commentsArea.getAttribute000("tyt-comments-data-status");
          if (commentsDataStatus === 2) {
            ytdFlexyElm.setAttribute111("tyt-comment-disabled", "");
          } else if (commentsDataStatus === 1) {
            ytdFlexyElm.removeAttribute000("tyt-comment-disabled");
          }
          Promise2.resolve(lockSet["checkCommentsShouldBeHiddenLock"]).then(eventMap["checkCommentsShouldBeHidden"]).catch(console.warn);
          const lockId = lockSet["rightTabReadyLock01"];
          await rightTabsProvidedPromise.then();
          if (lockGet["rightTabReadyLock01"] !== lockId)
            return;
          if (elements.comments !== commentsArea)
            return;
          if (commentsArea.isConnected === false)
            return;
          if (commentsArea.closest("#tab-comments")) {
            const shouldTabVisible = !commentsArea.closest("[hidden]");
            document.querySelector('[tyt-tab-content="#tab-comments"]').classList.toggle("tab-btn-hidden", !shouldTabVisible);
            switchToDefaultCommentsTab();
          }
        }
      });
      const ioComment = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const target = entry.target;
          const cnt = insp(target);
          if (entry.isIntersecting && target instanceof HTMLElement_ && typeof cnt.calculateCanCollapse === "function") {
            lockSet["removeKeepCommentsScrollerLock"];
            cnt.calculateCanCollapse(true);
            target.setAttribute111("io-intersected", "");
            const ytdFlexyElm = elements.flexy;
            if (ytdFlexyElm && !ytdFlexyElm.hasAttribute000("keep-comments-scroller")) {
              ytdFlexyElm.setAttribute111("keep-comments-scroller", "");
            }
          } else if (target.hasAttribute000("io-intersected")) {
            target.removeAttribute000("io-intersected");
          }
        }
      }, {
        threshold: [0],
        rootMargin: "32px"
      });
      let bFixForResizedTabLater = false;
      let lastRoRightTabsWidth = 0;
      const roRightTabs = new ResizeObserver((entries) => {
        const entry = entries[entries.length - 1];
        const borderBox = entry.borderBoxSize?.[0] ?? entry.borderBoxSize;
        const width = Math.round(borderBox?.inlineSize ?? entry.contentRect.width);
        if (lastRoRightTabsWidth !== width) {
          lastRoRightTabsWidth = width;
          if ((tabAStatus & 2) === 2) {
            bFixForResizedTabLater = false;
            Promise2.resolve(1).then(eventMap["fixForTabDisplay"]);
          } else {
            bFixForResizedTabLater = true;
          }
        }
      });
      const switchToTab = (activeLink) => {
        if (typeof activeLink === "string") {
          activeLink = document.querySelector(`a[tyt-tab-content="${activeLink}"]`) || null;
        }
        const ytdFlexyElm = elements.flexy;
        const links = document.querySelectorAll("#material-tabs a[tyt-tab-content]");
        for (const link of links) {
          const content = document.querySelector(link.getAttribute000("tyt-tab-content"));
          if (link && content) {
            if (link !== activeLink) {
              link.classList.remove("active");
              content.classList.add("tab-content-hidden");
              if (!content.hasAttribute000("tyt-hidden")) {
                content.setAttribute111("tyt-hidden", "");
              }
            } else {
              link.classList.add("active");
              if (content.hasAttribute000("tyt-hidden")) {
                content.removeAttribute000("tyt-hidden");
              }
              content.classList.remove("tab-content-hidden");
            }
          }
        }
        const switchingTo = activeLink ? activeLink.getAttribute000("tyt-tab-content") : "";
        if (switchingTo) {
          lastTab = lastPanel = switchingTo;
        }
        if (switchingTo === "#tab-comments")
          defaultCommentsPending = false;
        if (ytdFlexyElm.getAttribute000("tyt-chat") === "")
          ytdFlexyElm.removeAttribute000("tyt-chat");
        ytdFlexyElm.setAttribute111("tyt-tab", switchingTo);
        if (switchingTo) {
          bFixForResizedTabLater = false;
          Promise2.resolve(0).then(eventMap["fixForTabDisplay"]);
        }
      };
      let tabAStatus = 0;
      const calculationFn = (r = 0, flag) => {
        const ytdFlexyElm = elements.flexy;
        if (!ytdFlexyElm)
          return r;
        if (flag & 1) {
          r |= 1;
          if (!ytdFlexyElm.hasAttribute000("theater"))
            r -= 1;
        }
        if (flag & 2) {
          r |= 2;
          if (!ytdFlexyElm.getAttribute000("tyt-tab"))
            r -= 2;
        }
        if (flag & 4) {
          r |= 4;
          if (ytdFlexyElm.getAttribute000("tyt-chat") !== "-")
            r -= 4;
        }
        if (flag & 8) {
          r |= 8;
          if (ytdFlexyElm.getAttribute000("tyt-chat") !== "+")
            r -= 8;
        }
        if (flag & 16) {
          r |= 16;
          if (!ytdFlexyElm.hasAttribute000("is-two-columns_"))
            r -= 16;
        }
        if (flag & 32) {
          r |= 32;
          if (!ytdFlexyElm.hasAttribute000("tyt-egm-panel_"))
            r -= 32;
        }
        if (flag & 64) {
          r |= 64;
          if (!document.fullscreenElement)
            r -= 64;
        }
        if (flag & 128) {
          r |= 128;
          if (!ytdFlexyElm.hasAttribute000("tyt-playlist-expanded"))
            r -= 128;
        }
        if (flag & 4096) {
          r |= 4096;
          if (ytdFlexyElm.getAttribute("tyt-external-ytlstm") !== "1")
            r -= 4096;
        }
        return r;
      };
      const updateChatLocation498 = function() {
        if (this.is !== "ytd-watch-grid") {
          secondaryInnerFn(() => {
            this.updatePageMediaQueries();
            this.schedulePlayerSizeUpdate_();
          });
        }
      };
      const mirrorObservers = /* @__PURE__ */ new Map();
      const releaseMirror = (elm, subscriptions) => {
        for (const observer of subscriptions) observer.disconnect();
        mirrorObservers.delete(elm);
        mirrorNodeWS.delete(elm);
        elm.jy8432 = 0;
      };
      const mirrorNodeWS = /* @__PURE__ */ new WeakMap();
      const dummyNode = document.createElement("noscript");
      const __j4836__ = /* @__PURE__ */ Symbol();
      const __j5744__ = /* @__PURE__ */ Symbol();
      const __j5733__ = /* @__PURE__ */ Symbol();
      const monitorDataChangedByDOMMutation = async function(mutations) {
        const nodeWR = this;
        const node = kRef(nodeWR);
        if (!node?.isConnected || !mirrorObservers.has(node) || mutations.every((record) => record.target === node && (record.attributeName === "tyt-data-change-counter" || record.attributeName === "tyt-clone-refresh-count"))) return;
        const cnt = insp(node);
        const __lastChanged__ = cnt[__j5733__];
        const val = cnt.data ? cnt.data[__j4836__] || 1 : 0;
        if (__lastChanged__ !== val) {
          cnt[__j5733__] = val > 0 ? cnt.data[__j4836__] = Date.now() : 0;
          await Promise2.resolve();
          if (mirrorObservers.has(node)) attributeInc(node, "tyt-data-change-counter");
        }
      };
      const moChangeReflection = function(mutations) {
        const nodeWR = this;
        const node = kRef(nodeWR);
        if (!node)
          return;
        const originElement = kRef(node[__j5744__] || null) || null;
        if (!originElement)
          return;
        const cnt = insp(node);
        const oriCnt = insp(originElement);
        if (mutations) {
          let bfDataChangeCounter = false;
          for (const mutation of mutations) {
            if (mutation.attributeName === "tyt-clone-refresh-count" && mutation.target === originElement) {
              bfDataChangeCounter = true;
            } else if (mutation.attributeName === "tyt-data-change-counter" && mutation.target === originElement) {
              bfDataChangeCounter = true;
            }
          }
          if (bfDataChangeCounter && oriCnt.data) {
            node.replaceWith(dummyNode);
            cnt.data = Object.assign({}, oriCnt.data);
            dummyNode.replaceWith(node);
          }
        }
      };
      const attributeInc = (elm, prop) => {
        let v = (+elm.getAttribute000(prop) || 0) + 1;
        if (v > 1e9)
          v = 9;
        elm.setAttribute000(prop, v);
        return v;
      };
      const isChannelId = (x) => {
        if (typeof x === "string" && x.length === 24) {
          return /UC[-_a-zA-Z0-9+=.]{22}/.test(x);
        }
        return false;
      };
      const infoFix = (lockId) => {
        if (lockId !== null && lockGet["infoFixLock"] !== lockId)
          return;
        const infoExpander = elements.infoExpander;
        const infoContainer = (infoExpander ? infoExpander.parentNode : null) || document.querySelector("#tab-info");
        const ytdFlexyElm = elements.flexy;
        if (!infoContainer || !ytdFlexyElm)
          return;
        if (infoExpander) {
          const match = infoExpander.matches("#tab-info > [class]") || infoExpander.matches("#tab-info > [tyt-main-info]");
          if (!match)
            return;
        }
        const foundByParent = /* @__PURE__ */ new WeakMap();
        const findData = (root, tag) => {
          let tags = foundByParent.get(root);
          if (!tags) foundByParent.set(root, tags = /* @__PURE__ */ new Map());
          if (!tags.has(tag)) tags.set(tag, Array.from(root.querySelectorAll(tag)).find((node) => insp(node).data));
          return tags.get(tag);
        };
        const requireElements = [...ytdFlexyElm.querySelectorAll('ytd-watch-metadata.ytd-watch-flexy div[slot="extra-content"] > *, ytd-watch-metadata.ytd-watch-flexy #extra-content > *')].filter((elm) => {
          return typeof elm.is == "string";
        }).map((elm) => {
          const is = elm.is;
          while (elm instanceof HTMLElement_) {
            const first = findData(elm, is);
            if (first) return first;
            elm = elm.parentNode;
          }
        }).filter((elm) => !!elm && typeof elm.is === "string");
        const activeSources = new Set(requireElements);
        for (const [elm, subscriptions] of mirrorObservers) {
          if (activeSources.has(elm)) continue;
          releaseMirror(elm, subscriptions);
        }
        const source = requireElements.map((entry) => {
          const inst = insp(entry);
          return {
            data: inst.data,
            tag: inst.is,
            elm: entry
          };
        });
        let noscript_ = document.querySelector("noscript#aythl");
        if (!noscript_) {
          noscript_ = document.createElement("noscript");
          noscript_.id = "aythl";
          inPageRearrange = true;
          ytdFlexyElm.insertBefore000(noscript_, ytdFlexyElm.firstChild);
          inPageRearrange = false;
        }
        const noscript = noscript_;
        let requiredUpdate = false;
        const mirrorElmSet = /* @__PURE__ */ new Set();
        const targetParent = infoContainer;
        for (const { data, tag, elm: s } of source) {
          let mirrorNode = mirrorNodeWS.get(s);
          mirrorNode = mirrorNode ? kRef(mirrorNode) : mirrorNode;
          if (!mirrorNode) {
            const cnt = insp(s);
            const cProto = cnt.constructor.prototype;
            const element = document.createElement(tag);
            noscript.appendChild(element);
            mirrorNode = element;
            mirrorNode[__j5744__] = mWeakRef(s);
            const nodeWR = mWeakRef(mirrorNode);
            const reflection = new MutationObserver(moChangeReflection.bind(nodeWR));
            const subscriptions = [reflection];
            mirrorObservers.set(s, subscriptions);
            reflection.observe(s, { attributes: true, attributeFilter: ["tyt-clone-refresh-count", "tyt-data-change-counter"] });
            s.jy8432 = 1;
            if (!(cProto instanceof Node) && !cProto._dataChanged496 && typeof cProto._createPropertyObserver === "function") {
              cProto._dataChanged496 = function() {
                const cnt2 = this;
                const node = cnt2.hostElement || cnt2;
                if (node.jy8432) {
                  attributeInc(node, "tyt-data-change-counter");
                }
              };
              cProto._createPropertyObserver("data", "_dataChanged496", void 0);
            } else if (!(cProto instanceof Node) && !cProto._dataChanged496 && cProto.useSignals === true && insp(s).signalProxy) {
              const dataSignal = cnt?.signalProxy?.signalCache?.data;
              if (dataSignal && typeof dataSignal.setWithPath === "function" && !dataSignal.setWithPath573 && !dataSignal.controller573) {
                dataSignal.controller573 = mWeakRef(cnt);
                dataSignal.setWithPath573 = dataSignal.setWithPath;
                dataSignal.setWithPath = function() {
                  const cnt2 = kRef(this.controller573 || null) || null;
                  cnt2 && typeof cnt2._dataChanged496k === "function" && Promise2.resolve(cnt2).then(cnt2._dataChanged496k).catch(console.warn);
                  return this.setWithPath573(...arguments);
                };
                cProto._dataChanged496 = function() {
                  const cnt2 = this;
                  const node = cnt2.hostElement || cnt2;
                  if (node.jy8432) {
                    attributeInc(node, "tyt-data-change-counter");
                  }
                };
                cProto._dataChanged496k = (cnt2) => cnt2._dataChanged496();
              }
            }
            if (!cProto._dataChanged496) {
              const fallback = new MutationObserver(monitorDataChangedByDOMMutation.bind(mirrorNode[__j5744__]));
              subscriptions.push(fallback);
              fallback.observe(s, { attributes: true, childList: true, subtree: true });
            }
            mirrorNodeWS.set(s, nodeWR);
            requiredUpdate = true;
          } else {
            if (mirrorNode.parentNode !== targetParent) {
              requiredUpdate = true;
            }
          }
          if (!requiredUpdate) {
            const cloneNodeCnt = insp(mirrorNode);
            if (cloneNodeCnt.data !== data) {
              requiredUpdate = true;
            }
          }
          mirrorElmSet.add(mirrorNode);
          source.mirrored = mirrorNode;
        }
        const mirroElmArr = [...mirrorElmSet];
        mirrorElmSet.clear();
        if (!requiredUpdate) {
          let e = infoExpander ? -1 : 0;
          for (let n = targetParent.firstChild; n instanceof Node; n = n.nextSibling) {
            let target = e < 0 ? infoExpander : mirroElmArr[e];
            e++;
            if (n !== target) {
              requiredUpdate = true;
              break;
            }
          }
          if (!requiredUpdate && e !== mirroElmArr.length + 1)
            requiredUpdate = true;
        }
        if (requiredUpdate) {
          if (infoExpander) {
            targetParent.assignChildren111(null, infoExpander, mirroElmArr);
          } else {
            targetParent.replaceChildren000(...mirroElmArr);
          }
          for (const mirrorElm of mirroElmArr) {
            const j = attributeInc(mirrorElm, "tyt-clone-refresh-count");
            const oriElm = kRef(mirrorElm[__j5744__] || null) || null;
            if (oriElm) {
              oriElm.setAttribute111("tyt-clone-refresh-count", j);
            }
          }
        }
        mirroElmArr.length = 0;
        source.length = 0;
      };
      const layoutFix = (lockId) => {
        if (lockGet["layoutFixLock"] !== lockId)
          return;
        let secondaryWrapper = elements.secondaryWrapper;
        if (!secondaryWrapper?.isConnected || !secondaryWrapper.matches("#secondary-inner.style-scope.ytd-watch-flexy > secondary-wrapper"))
          secondaryWrapper = elements.secondaryWrapper = document.querySelector("#secondary-inner.style-scope.ytd-watch-flexy > secondary-wrapper");
        if (secondaryWrapper) {
          const secondaryInner = secondaryWrapper.parentNode;
          const chatContainer = elements.chat?.closest("#columns.style-scope.ytd-watch-flexy [tyt-chat-container]");
          if (secondaryInner.firstChild !== secondaryInner.lastChild || chatContainer && !chatContainer.closest("secondary-wrapper")) {
            let w = [];
            let w2 = [];
            for (let node = secondaryInner.firstChild; node instanceof Node; node = node.nextSibling) {
              if (node === chatContainer && chatContainer) {
              } else if (node === secondaryWrapper) {
                for (let node2 = secondaryWrapper.firstChild; node2 instanceof Node; node2 = node2.nextSibling) {
                  if (node2 === chatContainer && chatContainer) {
                  } else {
                    if (node2.id === "right-tabs" && chatContainer) {
                      w2.push(chatContainer);
                    }
                    w2.push(node2);
                  }
                }
              } else {
                w.push(node);
              }
            }
            inPageRearrange = true;
            secondaryWrapper.replaceChildren000(...w, ...w2);
            inPageRearrange = false;
            const chatElm = elements.chat;
            const chatCnt = insp(chatElm);
            if (chatCnt && typeof chatCnt.urlChanged === "function" && secondaryWrapper.contains(chatElm)) {
              if (typeof chatCnt.urlChangedAsync12 === "function") {
                DEBUG_5085 && void 0;
                chatCnt.urlChanged();
              } else {
                DEBUG_5085 && void 0;
                setTimeout(() => chatCnt.urlChanged(), 136);
              }
            }
          }
        }
      };
      let lastPanel = "";
      let lastTab = "";
      let defaultCommentsPending = TAB_AUTO_SWITCH_TO_COMMENTS;
      const switchToDefaultCommentsTab = () => {
        if (!defaultCommentsPending || !elements.flexy || elements.flexy.hasAttribute("theater"))
          return;
        if (checkElementExist("ytd-playlist-panel-renderer#playlist", "[hidden], [collapsed]") || checkElementExist("ytd-live-chat-frame#chat", "[hidden], [collapsed]"))
          return;
        const commentsTab = document.querySelector('a[tyt-tab-content="#tab-comments"]:not(.tab-btn-hidden)');
        if (commentsTab)
          switchToTab(commentsTab);
      };
      const panelObservers = /* @__PURE__ */ new Map();
      const changedPanels = /* @__PURE__ */ new Set();
      const visiblePanels = /* @__PURE__ */ new Set();
      const panelChanged = (host2) => {
        changedPanels.add(host2);
        Promise2.resolve(lockSet["updateEgmPanelsLock"]).then(updateEgmPanels).catch(console.warn);
      };
      const removeKeepCommentsScroller = async (lockId) => {
        if (lockGet["removeKeepCommentsScrollerLock"] !== lockId)
          return;
        await Promise2.resolve();
        if (lockGet["removeKeepCommentsScrollerLock"] !== lockId)
          return;
        const ytdFlexyFlm = elements.flexy;
        if (ytdFlexyFlm) {
          ytdFlexyFlm.removeAttribute000("keep-comments-scroller");
        }
      };
      const updateEgmPanels = async (lockId) => {
        if (lockId !== lockGet["updateEgmPanelsLock"])
          return;
        await navigateFinishedPromise.then().catch(console.warn);
        if (lockId !== lockGet["updateEgmPanelsLock"])
          return;
        const ytdFlexyElm = elements.flexy;
        if (!ytdFlexyElm)
          return;
        let targetVisible = null;
        for (const panelElm of changedPanels) {
          const visible = ytdFlexyElm.contains(panelElm) && panelElm.getAttribute("visibility") === "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED" && !panelElm.closest("[hidden]");
          if (!visible) {
            visiblePanels.delete(panelElm);
            panelElm.removeAttribute000("tyt-visible-at");
          } else {
            visiblePanels.add(panelElm);
            if (!panelElm.hasAttribute("tyt-visible-at")) {
              panelElm.setAttribute111("tyt-visible-at", Date.now());
              if (!targetVisible || targetVisible.compareDocumentPosition(panelElm) & Node.DOCUMENT_POSITION_FOLLOWING)
                targetVisible = panelElm;
            }
          }
        }
        changedPanels.clear();
        if (targetVisible && visiblePanels.size > 1) {
          const actions = [];
          for (const panelElm of visiblePanels) {
            if (panelElm === targetVisible)
              continue;
            const pid = getPanelIdentifier(panelElm);
            actions.push({
              panelId: pid,
              toHide: true
            });
          }
          if (actions.length >= 1) {
            ytBtnEgmPanelCore(actions);
          }
        }
        if (visiblePanels.size) {
          ytdFlexyElm.setAttribute111("tyt-egm-panel_", "");
        } else {
          ytdFlexyElm.removeAttribute000("tyt-egm-panel_");
        }
      };
      const checkElementExist = (css, exclude) => {
        for (const p of document.querySelectorAll(css)) {
          if (!p.closest(exclude))
            return p;
        }
        return null;
      };
      let fixInitialTabStateK = 0;
      const { handleNavigateFactory } = /* @__PURE__ */ (() => {
        let isLoadStartListened = false;
        function findLcComment(lc) {
          if (arguments.length === 1) {
            let element = document.querySelector(`#tab-comments ytd-comments ytd-comment-renderer #header-author a[href*="lc=${lc}"]`);
            if (element) {
              let commentRendererElm = closestFromAnchor.call(element, "ytd-comment-renderer");
              if (commentRendererElm && lc) {
                return {
                  lc,
                  commentRendererElm
                };
              }
            }
          } else if (arguments.length === 0) {
            let element = document.querySelector(`#tab-comments ytd-comments ytd-comment-renderer > #linked-comment-badge span:not(:empty)`);
            if (element) {
              let commentRendererElm = closestFromAnchor.call(element, "ytd-comment-renderer");
              if (commentRendererElm) {
                let header = _querySelector.call(commentRendererElm, "#header-author");
                if (header) {
                  let anchor = _querySelector.call(header, 'a[href*="lc="]');
                  if (anchor) {
                    let href = anchor.getAttribute("href") || "";
                    let m = /[&?]lc=([\w_.-]+)/.exec(href);
                    if (m) {
                      lc = m[1];
                    }
                  }
                }
              }
              if (commentRendererElm && lc) {
                return {
                  lc,
                  commentRendererElm
                };
              }
            }
          }
          return null;
        }
        function lcSwapFuncA(targetLcId, currentLcId) {
          let done = 0;
          try {
            let r1 = findLcComment(currentLcId).commentRendererElm;
            let r2 = findLcComment(targetLcId).commentRendererElm;
            if (typeof insp(r1).data.linkedCommentBadge === "object" && typeof insp(r2).data.linkedCommentBadge === "undefined") {
              let p = Object.assign({}, insp(r1).data.linkedCommentBadge);
              if (((p || 0).metadataBadgeRenderer || 0).trackingParams) {
                delete p.metadataBadgeRenderer.trackingParams;
              }
              const v1 = findContentsRenderer(r1);
              const v2 = findContentsRenderer(r2);
              if (v1.parent === v2.parent && (v2.parent.nodeName === "YTD-COMMENTS" || v2.parent.nodeName === "YTD-ITEM-SECTION-RENDERER")) {
              } else {
                return false;
              }
              if (v2.index >= 0) {
                if (v2.parent.nodeName === "YTD-COMMENT-REPLIES-RENDERER") {
                  if (lcSwapFuncB(targetLcId, currentLcId, p)) {
                    done = 1;
                  }
                  done = 1;
                } else {
                  const v2pCnt = insp(v2.parent);
                  const v2Conents = (v2pCnt.data || 0).contents || 0;
                  if (!v2Conents)
                    ;
                  v2pCnt.data = Object.assign({}, v2pCnt.data, { contents: [].concat([v2Conents[v2.index]], v2Conents.slice(0, v2.index), v2Conents.slice(v2.index + 1)) });
                  if (lcSwapFuncB(targetLcId, currentLcId, p)) {
                    done = 1;
                  }
                }
              }
            }
          } catch (e) {
          }
          return done === 1;
        }
        function lcSwapFuncB(targetLcId, currentLcId, _p) {
          let done = 0;
          try {
            let r1 = findLcComment(currentLcId).commentRendererElm;
            let r1cnt = insp(r1);
            let r2 = findLcComment(targetLcId).commentRendererElm;
            let r2cnt = insp(r2);
            const r1d = r1cnt.data;
            let p = Object.assign({}, _p);
            r1d.linkedCommentBadge = null;
            delete r1d.linkedCommentBadge;
            let q = Object.assign({}, r1d);
            q.linkedCommentBadge = null;
            delete q.linkedCommentBadge;
            r1cnt.data = Object.assign({}, q);
            r2cnt.data = Object.assign({}, r2cnt.data, { linkedCommentBadge: p });
            done = 1;
          } catch (e) {
          }
          return done === 1;
        }
        const loadStartFx = async (evt) => {
          let media = (evt || 0).target || 0;
          if (media.nodeName === "VIDEO" || media.nodeName === "AUDIO") {
          } else
            return;
          const newMedia = media;
          const media1 = common.getMediaElement(0);
          const media2 = common.getMediaElements(2);
          if (media1 !== null && media2.length > 0) {
            if (newMedia !== media1 && media1.paused === false) {
              if (isVideoPlaying(media1)) {
                Promise2.resolve(newMedia).then((video) => video.paused === false && video.pause()).catch(console.warn);
              }
            } else if (newMedia === media1) {
              for (const s of media2) {
                if (s.paused === false) {
                  Promise2.resolve(s).then((s2) => s2.paused === false && s2.pause()).catch(console.warn);
                  break;
                }
              }
            } else {
              Promise2.resolve(media1).then((video1) => video1.paused === false && video1.pause()).catch(console.warn);
            }
          }
        };
        const getBrowsableEndPoint = (req) => {
          let valid = false;
          let endpoint = req ? req.command : null;
          if (endpoint && (endpoint.commandMetadata || 0).webCommandMetadata && endpoint.watchEndpoint) {
            let videoId = endpoint.watchEndpoint.videoId;
            let url = endpoint.commandMetadata.webCommandMetadata.url;
            if (typeof videoId === "string" && typeof url === "string" && url.indexOf("lc=") > 0) {
              let m = /^\/watch\?v=([\w_-]+)&lc=([\w_.-]+)$/.exec(url);
              if (m && m[1] === videoId) {
                let targetLc = findLcComment(m[2]);
                let currentLc = targetLc ? findLcComment() : null;
                if (targetLc && currentLc) {
                  let done = targetLc.lc === currentLc.lc ? 1 : lcSwapFuncA(targetLc.lc, currentLc.lc) ? 1 : 0;
                  if (done === 1) {
                    common.xReplaceState(history.state, url);
                    return;
                  }
                }
              }
            }
          }
          if (endpoint && (endpoint.commandMetadata || 0).webCommandMetadata && endpoint.browseEndpoint && isChannelId(endpoint.browseEndpoint.browseId)) {
            valid = true;
          } else if (endpoint && (endpoint.browseEndpoint || endpoint.searchEndpoint) && !endpoint.urlEndpoint && !endpoint.watchEndpoint) {
            if (endpoint.browseEndpoint && endpoint.browseEndpoint.browseId === "FEwhat_to_watch") {
              const playerMedia = common.getMediaElement(1);
              if (playerMedia && playerMedia.paused === false)
                valid = true;
            } else if (endpoint.commandMetadata && endpoint.commandMetadata.webCommandMetadata) {
              let meta = endpoint.commandMetadata.webCommandMetadata;
              if (meta && meta.url && meta.webPageType) {
                valid = true;
              }
            }
          }
          if (!valid)
            endpoint = null;
          return endpoint;
        };
        const shouldUseMiniPlayer = () => {
          const isSubTypeExist = document.querySelector("ytd-page-manager#page-manager > ytd-browse[page-subtype]");
          if (isSubTypeExist)
            return true;
          const movie_player = [...document.querySelectorAll("#movie_player")].filter((e) => !e.closest("[hidden]"))[0];
          if (movie_player) {
            const media = qsOne(movie_player, "video[class], audio[class]");
            if (media && media.currentTime > 3 && media.duration - media.currentTime > 3 && media.paused === false) {
              return true;
            }
          }
          return false;
        };
        const conditionFulfillment = (req) => {
          const command = req ? req.command : null;
          DEBUG_handleNavigateFactory && void 0;
          if (!command)
            return;
          if (command && (command.commandMetadata || 0).webCommandMetadata && command.watchEndpoint) {
          } else if (command && (command.commandMetadata || 0).webCommandMetadata && command.browseEndpoint && isChannelId(command.browseEndpoint.browseId)) {
          } else if (command && (command.browseEndpoint || command.searchEndpoint) && !command.urlEndpoint && !command.watchEndpoint) {
          } else {
            return false;
          }
          DEBUG_handleNavigateFactory && void 0;
          if (!shouldUseMiniPlayer())
            return false;
          DEBUG_handleNavigateFactory && void 0;
          if (pageType !== "watch")
            return false;
          DEBUG_handleNavigateFactory && void 0;
          return true;
        };
        let u38 = 0;
        const fixChannelAboutPopup = async (t38) => {
          let promise = new PromiseExternal();
          const f = () => {
            promise && promise.resolve();
            promise = null;
          };
          document.addEventListener("yt-navigate-finish", f, false);
          await promise.then();
          promise = null;
          document.removeEventListener("yt-navigate-finish", f, false);
          if (t38 !== u38)
            return;
          setTimeout(() => {
            const currentAbout = [...document.querySelectorAll("ytd-about-channel-renderer")].filter((e) => !e.closest("[hidden]"))[0];
            let okay = false;
            if (!currentAbout)
              okay = true;
            else {
              const popupContainer = currentAbout.closest("ytd-popup-container");
              if (popupContainer) {
                const cnt = insp(popupContainer);
                let arr = null;
                try {
                  arr = cnt.handleGetOpenedPopupsAction_();
                } catch (e) {
                }
                if (arr && arr.length === 0)
                  okay = true;
              } else {
                okay = false;
              }
            }
            if (okay) {
              const descriptionModel = [...document.querySelectorAll("yt-description-preview-view-model")].filter((e) => !e.closest("[hidden]"))[0];
              if (descriptionModel) {
                const button2 = [...descriptionModel.querySelectorAll("button")].filter((e) => !e.closest("[hidden]") && `${e.textContent}`.trim().length > 0)[0];
                if (button2) {
                  button2.click();
                }
              }
            }
          }, 80);
        };
        const handleNavigateFactory2 = (handleNavigate) => {
          return function(req) {
            if (u38 > 1e9)
              u38 = 9;
            const t38 = ++u38;
            const $this = this;
            const $arguments = arguments;
            let endpoint = null;
            if (conditionFulfillment(req)) {
              endpoint = getBrowsableEndPoint(req);
              DEBUG_handleNavigateFactory && void 0;
            }
            DEBUG_handleNavigateFactory && void 0;
            if (!endpoint || !shouldUseMiniPlayer())
              return handleNavigate.apply($this, $arguments);
            const ytdAppElm = document.querySelector("ytd-app");
            const ytdAppCnt = insp(ytdAppElm);
            let object = null;
            try {
              object = ytdAppCnt.data.response.currentVideoEndpoint.watchEndpoint || null;
            } catch (e) {
              object = null;
            }
            DEBUG_handleNavigateFactory && void 0;
            if (typeof object !== "object")
              object = null;
            const once = { once: true };
            if (object !== null && !("playlistId" in object)) {
              DEBUG_handleNavigateFactory && void 0;
              let wObject = mWeakRef(object);
              const N = 3;
              let count = 0;
              Object.defineProperty(kRef(wObject) || {}, "playlistId", {
                get() {
                  DEBUG_handleNavigateFactory && void 0;
                  count++;
                  if (count === N) {
                    delete this.playlistId;
                  }
                  return "*";
                },
                set(value) {
                  DEBUG_handleNavigateFactory && void 0;
                  delete this.playlistId;
                  this.playlistId = value;
                },
                enumerable: false,
                configurable: true
              });
              let playlistClearout = null;
              let timeoutid = 0;
              Promise2.race([
                new Promise2((r) => {
                  timeoutid = setTimeout(r, 4e3);
                }),
                new Promise2((r) => {
                  playlistClearout = () => {
                    if (timeoutid > 0) {
                      clearTimeout(timeoutid);
                      timeoutid = 0;
                    }
                    r();
                  };
                  document.addEventListener("yt-page-type-changed", playlistClearout, once);
                })
              ]).then(() => {
                if (timeoutid !== 0) {
                  playlistClearout && document.removeEventListener("yt-page-type-changed", playlistClearout, once);
                  timeoutid = 0;
                }
                playlistClearout = null;
                count = N - 1;
                let object2 = kRef(wObject);
                wObject = null;
                return object2 ? object2.playlistId : null;
              }).catch(console.warn);
            }
            if (!isLoadStartListened) {
              isLoadStartListened = true;
              document.addEventListener("loadstart", loadStartFx, true);
            }
            const endpointURL = `${endpoint?.commandMetadata?.webCommandMetadata?.url || ""}`;
            if (endpointURL && endpointURL.endsWith("/about") && /\/channel\/UC[-_a-zA-Z0-9+=.]{22}\/about/.test(endpointURL)) {
              fixChannelAboutPopup(t38);
            }
            handleNavigate.apply($this, $arguments);
          };
        };
        return { handleNavigateFactory: handleNavigateFactory2 };
      })();
      const common = /* @__PURE__ */ (() => {
        let mediaModeLock = 0;
        const _getMediaElement = (i) => {
          if (mediaModeLock === 0) {
            let e = document.querySelector(".video-stream.html5-main-video") || document.querySelector("#movie_player video, #movie_player audio") || document.querySelector("body video[src], body audio[src]");
            if (e) {
              if (e.nodeName === "VIDEO")
                mediaModeLock = 1;
              else if (e.nodeName === "AUDIO")
                mediaModeLock = 2;
            }
          }
          if (!mediaModeLock)
            return null;
          if (mediaModeLock === 1) {
            switch (i) {
              case 1:
                return "ytd-player#ytd-player video[src]";
              case 2:
                return 'ytd-browse[role="main"] video[src]';
              case 0:
              default:
                return "#movie_player video[src]";
            }
          } else if (mediaModeLock === 2) {
            switch (i) {
              case 1:
                return "ytd-player#ytd-player audio.video-stream.html5-main-video[src]";
              case 2:
                return 'ytd-browse[role="main"] audio.video-stream.html5-main-video[src]';
              case 0:
              default:
                return "#movie_player audio.video-stream.html5-main-video[src]";
            }
          }
          return null;
        };
        return {
          xReplaceState(s, u) {
            try {
              history.replaceState(s, "", u);
            } catch (e) {
            }
            if (s.endpoint) {
              try {
                const ytdAppElm = document.querySelector("ytd-app");
                const ytdAppCnt = insp(ytdAppElm);
                ytdAppCnt.replaceState(s.endpoint, "", u);
              } catch (e) {
              }
            }
          },
          getMediaElement(i) {
            let s = _getMediaElement(i) || "";
            if (s)
              return document.querySelector(s);
            return null;
          },
          getMediaElements(i) {
            let s = _getMediaElement(i) || "";
            if (s)
              return document.querySelectorAll(s);
            return [];
          }
        };
      })();
      let inPageRearrange = false;
      let tmpLastVideoId = "";
      const getCurrentVideoId = () => {
        const ytdFlexyElm = elements.flexy;
        const ytdFlexyCnt = insp(ytdFlexyElm);
        if (ytdFlexyCnt && typeof ytdFlexyCnt.videoId === "string")
          return ytdFlexyCnt.videoId;
        if (ytdFlexyElm && typeof ytdFlexyElm.videoId === "string")
          return ytdFlexyElm.videoId;
        return "";
      };
      const holdInlineExpanderAlwaysExpanded = (inlineExpanderCnt) => {
        if (inlineExpanderCnt.alwaysShowExpandButton === true)
          inlineExpanderCnt.alwaysShowExpandButton = false;
        if (typeof (inlineExpanderCnt.collapseLabel || 0) === "string")
          inlineExpanderCnt.collapseLabel = "";
        if (typeof (inlineExpanderCnt.expandLabel || 0) === "string")
          inlineExpanderCnt.expandLabel = "";
        if (inlineExpanderCnt.showCollapseButton === true)
          inlineExpanderCnt.showCollapseButton = false;
        if (inlineExpanderCnt.showExpandButton === true)
          inlineExpanderCnt.showExpandButton = false;
        if (inlineExpanderCnt.expandButton instanceof HTMLElement_) {
          inlineExpanderCnt.expandButton = null;
          inlineExpanderCnt.expandButton.remove();
        }
      };
      const fixInlineExpanderDisplay = (inlineExpanderCnt) => {
        try {
          inlineExpanderCnt.updateIsAttributedExpanded();
        } catch (e) {
        }
        try {
          inlineExpanderCnt.updateIsFormattedExpanded();
        } catch (e) {
        }
        try {
          inlineExpanderCnt.updateTextOnSnippetTypeChange();
        } catch (e) {
        }
        try {
          inlineExpanderCnt.updateStyles();
        } catch (e) {
        }
      };
      const setExpand = (cnt) => {
        if (typeof cnt.set === "function") {
          cnt.set("isExpanded", true);
          if (typeof cnt.isExpandedChanged === "function")
            cnt.isExpandedChanged();
        } else if (cnt.isExpanded === false) {
          cnt.isExpanded = true;
          if (typeof cnt.isExpandedChanged === "function")
            cnt.isExpandedChanged();
        }
      };
      const cloneMethods = {
        updateTextOnSnippetTypeChange() {
          if (this.isResetMutation === false)
            this.isResetMutation = true;
          if (this.isExpanded === true)
            this.isExpanded = false;
          setExpand(this, true);
          if (this.isResetMutation === false)
            this.isResetMutation = true;
          try {
          } catch (e) {
          }
        },
        collapse() {
        },
        computeExpandButtonOffset() {
          return 0;
        },
        dataChanged() {
        }
      };
      const fixInlineExpanderMethods = (inlineExpanderCnt) => {
        if (inlineExpanderCnt && !inlineExpanderCnt.__$idncjk8487$__) {
          inlineExpanderCnt.__$idncjk8487$__ = true;
          inlineExpanderCnt.dataChanged = cloneMethods.dataChanged;
          inlineExpanderCnt.updateTextOnSnippetTypeChange = cloneMethods.updateTextOnSnippetTypeChange;
          if (typeof inlineExpanderCnt.collapse === "function") {
            inlineExpanderCnt.collapse = cloneMethods.collapse;
          }
          if (typeof inlineExpanderCnt.computeExpandButtonOffset === "function") {
            inlineExpanderCnt.computeExpandButtonOffset = cloneMethods.computeExpandButtonOffset;
          }
          if (typeof inlineExpanderCnt.isResetMutation === "boolean") {
            inlineExpanderCnt.isResetMutation = true;
          }
          if (typeof inlineExpanderCnt.collapseLabel === "string") {
            inlineExpanderCnt.collapseLabel = "";
          }
          fixInlineExpanderDisplay(inlineExpanderCnt);
        }
      };
      const plugin = {
        "minibrowser": {
          activated: false,
          toUse: true,
          activate() {
            if (this.activated)
              return;
            const isPassiveArgSupport2 = typeof IntersectionObserver === "function";
            if (!isPassiveArgSupport2)
              return;
            this.activated = true;
            const ytdAppElm = document.querySelector("ytd-app");
            const ytdAppCnt = insp(ytdAppElm);
            if (!ytdAppCnt)
              return;
            const cProto = ytdAppCnt.constructor.prototype;
            if (!cProto.handleNavigate)
              return;
            if (cProto.handleNavigate.__ma355__)
              return;
            cProto.handleNavigate = handleNavigateFactory(cProto.handleNavigate);
            cProto.handleNavigate.__ma355__ = 1;
          }
        },
        "autoExpandInfoDesc": {
          activated: false,
          toUse: false,
          mo: null,
          promiseReady: new PromiseExternal(),
          moFn(lockId) {
            if (lockGet["autoExpandInfoDescAttrAsyncLock"] !== lockId)
              return;
            const mainInfo = getMainInfo();
            if (!mainInfo)
              return;
            switch (((mainInfo || 0).nodeName || "").toLowerCase()) {
              case "ytd-expander":
                if (mainInfo.hasAttribute000("collapsed")) {
                  let success = false;
                  try {
                    insp(mainInfo).handleMoreTap(new Event("tap"));
                    success = true;
                  } catch (e) {
                  }
                  if (success)
                    mainInfo.setAttribute111("tyt-no-less-btn", "");
                }
                break;
              case "ytd-expandable-video-description-body-renderer":
                const inlineExpanderElm = mainInfo.querySelector("ytd-text-inline-expander");
                const inlineExpanderCnt = insp(inlineExpanderElm);
                if (inlineExpanderCnt && inlineExpanderCnt.isExpanded === false) {
                  setExpand(inlineExpanderCnt, true);
                }
                break;
            }
          },
          activate() {
            if (this.activated)
              return;
            this.moFn = this.moFn.bind(this);
            this.mo = new MutationObserver(() => {
              Promise2.resolve(lockSet["autoExpandInfoDescAttrAsyncLock"]).then(this.moFn).catch(console.warn);
            });
            this.activated = true;
            this.promiseReady.resolve();
          },
          async onMainInfoSet(mainInfo) {
            await this.promiseReady.then();
            if (!mainInfo.isConnected || elements.infoExpander !== mainInfo) return;
            this.mo.disconnect();
            if (mainInfo.nodeName.toLowerCase() === "ytd-expander") {
              this.mo.observe(mainInfo, { attributes: true, attributeFilter: ["collapsed", "attr-8ifv7"] });
            } else {
              this.mo.observe(mainInfo, { attributes: true, attributeFilter: ["attr-8ifv7"] });
            }
            mainInfo.incAttribute111("attr-8ifv7");
          }
        },
        "fullChannelNameOnHover": {
          activated: false,
          toUse: true,
          mo: null,
          ro: null,
          promiseReady: new PromiseExternal(),
          checkResize: 0,
          mouseEnterFn(evt) {
            const target = evt ? evt.target : null;
            if (!(target instanceof HTMLElement_))
              return;
            const metaDataElm = target.closest("ytd-watch-metadata");
            metaDataElm.classList.remove("tyt-metadata-hover-resized");
            this.checkResize = Date.now() + 300;
            metaDataElm.classList.add("tyt-metadata-hover");
          },
          mouseLeaveFn(evt) {
            const target = evt ? evt.target : null;
            if (!(target instanceof HTMLElement_))
              return;
            const metaDataElm = target.closest("ytd-watch-metadata");
            metaDataElm.classList.remove("tyt-metadata-hover-resized");
            metaDataElm.classList.remove("tyt-metadata-hover");
          },
          async onNavigateFinish() {
            await this.promiseReady.then();
            const first = elements.flexy?.isConnected && !elements.flexy.closest("[hidden]") ? document.getElementById("upload-info") : null;
            const next = first && (first.closest("#primary.ytd-watch-flexy ytd-watch-metadata") ? first : document.querySelector("#primary.ytd-watch-flexy ytd-watch-metadata #upload-info"));
            if (this.host === next) return;
            this.ro.disconnect();
            this.host?.removeEventListener("pointerenter", this.mouseEnterFn);
            this.host?.removeEventListener("pointerleave", this.mouseLeaveFn);
            this.host = next;
            if (!next) return;
            next.addEventListener("pointerenter", this.mouseEnterFn, { passive: true });
            next.addEventListener("pointerleave", this.mouseLeaveFn, { passive: true });
            this.ro.observe(next);
          },
          activate() {
            if (this.activated)
              return;
            const isPassiveArgSupport2 = typeof IntersectionObserver === "function";
            if (!isPassiveArgSupport2)
              return;
            this.activated = true;
            this.mouseEnterFn = this.mouseEnterFn.bind(this);
            this.mouseLeaveFn = this.mouseLeaveFn.bind(this);
            this.ro = new ResizeObserver((mutations) => {
              if (Date.now() > this.checkResize)
                return;
              for (const mutation of mutations) {
                const uploadInfo = mutation.target;
                if (uploadInfo && mutation.contentRect.width > 0 && mutation.contentRect.height > 0) {
                  const metaDataElm = uploadInfo.closest("ytd-watch-metadata");
                  if (metaDataElm.classList.contains("tyt-metadata-hover")) {
                    metaDataElm.classList.add("tyt-metadata-hover-resized");
                  }
                  break;
                }
              }
            });
            this.promiseReady.resolve();
          }
        },
        "external.ytlstm": {
          activated: false,
          toUse: true,
          activate() {
            if (this.activated)
              return;
            this.activated = true;
            document.documentElement.classList.add("external-ytlstm");
          }
        }
      };
      if (sessionStorage.__$tmp_UseAutoExpandInfoDesc$__)
        plugin.autoExpandInfoDesc.toUse = true;
      const __attachedSymbol__ = /* @__PURE__ */ Symbol();
      const makeInitAttached = (tag) => {
        const inPageRearrange_ = inPageRearrange;
        inPageRearrange = false;
        for (const elm of document.querySelectorAll(`${tag}`)) {
          const cnt = insp(elm) || 0;
          if (typeof cnt.attached498 === "function" && !elm[__attachedSymbol__])
            Promise2.resolve(elm).then(eventMap[`${tag}::attached`]).catch(console.warn);
        }
        inPageRearrange = inPageRearrange_;
      };
      const getGeneralChatElement = async () => {
        for (let i = 2; i-- > 0; ) {
          let t = document.querySelector("#columns.style-scope.ytd-watch-flexy ytd-live-chat-frame#chat");
          if (t instanceof Element)
            return t;
          if (i > 0) {
            await delayPn(200);
          }
        }
        return null;
      };
      const nsTemplateObtain = () => {
        let nsTemplate = document.querySelector("ytd-watch-flexy noscript[ns-template]");
        if (!nsTemplate) {
          nsTemplate = document.createElement("noscript");
          nsTemplate.setAttribute("ns-template", "");
          document.querySelector("ytd-watch-flexy").appendChild(nsTemplate);
        }
        return nsTemplate;
      };
      const isPageDOM = (elm, selector) => {
        if (!elm || !(elm instanceof Element) || !elm.nodeName)
          return false;
        if (!elm.closest(selector))
          return false;
        if (elm.isConnected !== true)
          return false;
        return true;
      };
      const invalidFlexyParent = (hostElement) => {
        if (hostElement instanceof HTMLElement) {
          const hasFlexyParent = HTMLElement.prototype.closest.call(hostElement, "ytd-watch-flexy");
          if (!hasFlexyParent)
            return true;
          const currentFlexy = elements.flexy;
          if (currentFlexy && currentFlexy !== hasFlexyParent)
            return true;
        }
        return false;
      };
      let headerMutationObserver = null;
      let headerParent, headerHost, inlineObserver, inlineHost;
      let headerQueued = false;
      const queueHeaderUpdate = () => {
        if (headerQueued) return;
        headerQueued = true;
        queueMicrotask(() => {
          headerQueued = false;
          if (headerParent?.isConnected) eventMap["ytd-comments-header-renderer::deferredCounterUpdate"]();
        });
      };
      let layoutDeferred = false;
      const flexyFilters = ["theater", "full-bleed-player", "full-bleed-no-max-width-columns", "is-two-columns_", "tyt-tab", "tyt-chat", "tyt-egm-panel_", "tyt-playlist-expanded", "tyt-external-ytlstm", "video-id"];
      let flexyHost, flexyObserver, dirtyLayout = 0;
      const reconcileLayout = (flags) => {
        const pending = dirtyLayout;
        dirtyLayout |= flags;
        if (pending) return;
        queueMicrotask(() => {
          const work = dirtyLayout;
          dirtyLayout = 0;
          if (!flexyHost?.isConnected) return;
          if (work & 1) {
            eventMap.checkCommentsShouldBeHidden(lockSet.checkCommentsShouldBeHiddenLock);
            const videoId = getCurrentVideoId();
            if (tmpLastVideoId !== videoId) {
              tmpLastVideoId = videoId;
              Promise2.resolve(eventMap.updateOnVideoIdChanged(lockSet.updateOnVideoIdChangedLock)).catch(console.warn);
            }
          }
          if (work & 2) eventMap.refreshSecondaryInner(lockSet.refreshSecondaryInnerLock);
          if (work & 4) eventMap.tabsStatusCorrection(lockSet.tabsStatusCorrectionLock);
        });
      };
      const reconcileRecords = (records) => {
        let flags = 0;
        for (const { attributeName } of records)
          flags |= attributeName === "video-id" ? 7 : flexyFilters.indexOf(attributeName) < 4 ? 6 : 4;
        if (flags) reconcileLayout(flags);
      };
      const bindFlexy = (host2) => {
        if (host2 === flexyHost) return;
        flexyObserver?.disconnect();
        for (const [elm, subscriptions] of mirrorObservers) if (!host2?.contains(elm)) releaseMirror(elm, subscriptions);
        for (const panel of panelObservers.keys()) panelChanged(panel);
        flexyHost = host2;
        if (!host2) return;
        flexyObserver ||= new MutationObserver(reconcileRecords);
        flexyObserver.observe(host2, { attributeFilter: flexyFilters });
        reconcileLayout(7);
      };
      document.addEventListener("fullscreenchange", () => {
        if (flexyHost) reconcileLayout(6);
      });
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && layoutDeferred) {
          layoutDeferred = false;
          eventMap.fixForTabDisplay(0);
        }
      });
      const eventMap = {
        "ceHack": () => {
          mLoaded.flag |= 2;
          document.documentElement.setAttribute111("tabview-loaded", mLoaded.makeString());
          retrieveCE("ytd-watch-flexy").then(eventMap["ytd-watch-flexy::defined"]).catch(console.warn);
          retrieveCE("ytd-expander").then(eventMap["ytd-expander::defined"]).catch(console.warn);
          retrieveCE("ytd-watch-next-secondary-results-renderer").then(eventMap["ytd-watch-next-secondary-results-renderer::defined"]).catch(console.warn);
          retrieveCE("ytd-comments-header-renderer").then(eventMap["ytd-comments-header-renderer::defined"]).catch(console.warn);
          retrieveCE("ytd-live-chat-frame").then(eventMap["ytd-live-chat-frame::defined"]).catch(console.warn);
          retrieveCE("ytd-comments").then(eventMap["ytd-comments::defined"]).catch(console.warn);
          retrieveCE("ytd-engagement-panel-section-list-renderer").then(eventMap["ytd-engagement-panel-section-list-renderer::defined"]).catch(console.warn);
          retrieveCE("ytd-watch-metadata").then(eventMap["ytd-watch-metadata::defined"]).catch(console.warn);
          retrieveCE("ytd-playlist-panel-renderer").then(eventMap["ytd-playlist-panel-renderer::defined"]).catch(console.warn);
          retrieveCE("ytd-expandable-video-description-body-renderer").then(eventMap["ytd-expandable-video-description-body-renderer::defined"]).catch(console.warn);
        },
        "fixForTabDisplay": (isResize) => {
          if (document.hidden) {
            layoutDeferred = true;
            return;
          }
          bFixForResizedTabLater = false;
          for (const element of document.querySelectorAll("[io-intersected]")) {
            const cnt = insp(element);
            if (element instanceof HTMLElement_ && typeof cnt.calculateCanCollapse === "function") {
              try {
                cnt.calculateCanCollapse(true);
              } catch (e) {
              }
            }
          }
          if (!isResize && lastTab === "#tab-info") {
            for (const element of document.querySelectorAll("#tab-info ytd-video-description-infocards-section-renderer, #tab-info yt-chip-cloud-renderer, #tab-info ytd-horizontal-card-list-renderer, #tab-info yt-horizontal-list-renderer")) {
              const cnt = insp(element);
              if (element instanceof HTMLElement_ && typeof cnt.notifyResize === "function") {
                try {
                  cnt.notifyResize();
                } catch (e) {
                }
              }
            }
            for (const element of document.querySelectorAll("#tab-info ytd-text-inline-expander")) {
              const cnt = insp(element);
              if (element instanceof HTMLElement_ && typeof cnt.resize === "function") {
                cnt.resize(false);
              }
              fixInlineExpanderDisplay(cnt);
            }
          }
          if (!isResize && typeof lastTab === "string" && lastTab.startsWith("#tab-")) {
            const tabContent = document.querySelector(".tab-content-cld:not(.tab-content-hidden)");
            if (tabContent) {
              const renderers = tabContent.querySelectorAll("yt-chip-cloud-renderer");
              for (const renderer of renderers) {
                const cnt = insp(renderer);
                if (typeof cnt.notifyResize === "function") {
                  try {
                    cnt.notifyResize();
                  } catch (e) {
                  }
                }
              }
            }
          }
        },
        "ytd-watch-flexy::defined": (cProto) => {
          if (!cProto.updateChatLocation498 && typeof cProto.updateChatLocation === "function" && cProto.updateChatLocation.length === 0) {
            cProto.updateChatLocation498 = cProto.updateChatLocation;
            cProto.updateChatLocation = updateChatLocation498;
          }
          if (!cProto.isTwoColumnsChanged498_ && typeof cProto.isTwoColumnsChanged_ === "function" && cProto.isTwoColumnsChanged_.length === 2) {
            cProto.isTwoColumnsChanged498_ = cProto.isTwoColumnsChanged_;
            cProto.isTwoColumnsChanged_ = function(arg1, arg2, ...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.isTwoColumnsChanged498_(arg1, arg2, ...args);
                return r2;
              });
              return r;
            };
          }
          if (!cProto.defaultTwoColumnLayoutChanged498 && typeof cProto.defaultTwoColumnLayoutChanged === "function" && cProto.defaultTwoColumnLayoutChanged.length === 0) {
            cProto.defaultTwoColumnLayoutChanged498 = cProto.defaultTwoColumnLayoutChanged;
            cProto.defaultTwoColumnLayoutChanged = function(...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.defaultTwoColumnLayoutChanged498(...args);
                return r2;
              });
              return r;
            };
          }
          if (!cProto.updatePlayerLocation498 && typeof cProto.updatePlayerLocation === "function" && cProto.updatePlayerLocation.length === 0) {
            cProto.updatePlayerLocation498 = cProto.updatePlayerLocation;
            cProto.updatePlayerLocation = function(...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.updatePlayerLocation498(...args);
                return r2;
              });
              return r;
            };
          }
          if (!cProto.updateCinematicsLocation498 && typeof cProto.updateCinematicsLocation === "function" && cProto.updateCinematicsLocation.length === 0) {
            cProto.updateCinematicsLocation498 = cProto.updateCinematicsLocation;
            cProto.updateCinematicsLocation = function(...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.updateCinematicsLocation498(...args);
                return r2;
              });
              return r;
            };
          }
          if (!cProto.updatePanelsLocation498 && typeof cProto.updatePanelsLocation === "function" && cProto.updatePanelsLocation.length === 0) {
            cProto.updatePanelsLocation498 = cProto.updatePanelsLocation;
            cProto.updatePanelsLocation = function(...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.updatePanelsLocation498(...args);
                return r2;
              });
              return r;
            };
          }
          if (!cProto.swatcherooUpdatePanelsLocation498 && typeof cProto.swatcherooUpdatePanelsLocation === "function" && cProto.swatcherooUpdatePanelsLocation.length === 6) {
            cProto.swatcherooUpdatePanelsLocation498 = cProto.swatcherooUpdatePanelsLocation;
            cProto.swatcherooUpdatePanelsLocation = function(arg1, arg2, arg3, arg4, arg5, arg6, ...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.swatcherooUpdatePanelsLocation498(arg1, arg2, arg3, arg4, arg5, arg6, ...args);
                return r2;
              });
              return r;
            };
          }
          if (!cProto.updateErrorScreenLocation498 && typeof cProto.updateErrorScreenLocation === "function" && cProto.updateErrorScreenLocation.length === 0) {
            cProto.updateErrorScreenLocation498 = cProto.updateErrorScreenLocation;
            cProto.updateErrorScreenLocation = function(...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.updateErrorScreenLocation498(...args);
                return r2;
              });
              return r;
            };
          }
          if (!cProto.updateFullBleedElementLocations498 && typeof cProto.updateFullBleedElementLocations === "function" && cProto.updateFullBleedElementLocations.length === 0) {
            cProto.updateFullBleedElementLocations498 = cProto.updateFullBleedElementLocations;
            cProto.updateFullBleedElementLocations = function(...args) {
              const r = secondaryInnerFn(() => {
                const r2 = this.updateFullBleedElementLocations498(...args);
                return r2;
              });
              return r;
            };
          }
        },
        "ytd-watch-next-secondary-results-renderer::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-watch-next-secondary-results-renderer::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-watch-next-secondary-results-renderer::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          makeInitAttached("ytd-watch-next-secondary-results-renderer");
        },
        "ytd-watch-next-secondary-results-renderer::attached": (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (hostElement instanceof HTMLElement_ && hostElement.matches("#columns #related ytd-watch-next-secondary-results-renderer") && !hostElement.matches("#right-tabs ytd-watch-next-secondary-results-renderer, [hidden] ytd-watch-next-secondary-results-renderer")) {
            elements.related = hostElement.closest("#related");
            hostElement.setAttribute111("tyt-videos-list", "");
          }
        },
        "ytd-watch-next-secondary-results-renderer::detached": (hostElement) => {
          DEBUG_5084 && void 0;
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (hostElement.hasAttribute000("tyt-videos-list")) {
            elements.related = null;
            hostElement.removeAttribute000("tyt-videos-list");
          }
        },
        "settingCommentsVideoId": (hostElement) => {
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          const cnt = insp(hostElement);
          const commentsArea = elements.comments;
          if (commentsArea !== hostElement || hostElement.isConnected !== true || cnt.isAttached !== true || !cnt.data || cnt.hidden !== false)
            return;
          const ytdFlexyElm = elements.flexy;
          const ytdFlexyCnt = ytdFlexyElm ? insp(ytdFlexyElm) : null;
          if (ytdFlexyCnt && ytdFlexyCnt.videoId) {
            hostElement.setAttribute111("tyt-comments-video-id", ytdFlexyCnt.videoId);
          } else {
            hostElement.removeAttribute000("tyt-comments-video-id");
          }
        },
        "checkCommentsShouldBeHidden": (lockId) => {
          if (lockGet["checkCommentsShouldBeHiddenLock"] !== lockId)
            return;
          const commentsArea = elements.comments;
          const ytdFlexyElm = elements.flexy;
          if (commentsArea && ytdFlexyElm && !commentsArea.hasAttribute000("hidden")) {
            const ytdFlexyCnt = insp(ytdFlexyElm);
            if (typeof ytdFlexyCnt.videoId === "string") {
              const commentsVideoId = commentsArea.getAttribute("tyt-comments-video-id");
              if (commentsVideoId && commentsVideoId !== ytdFlexyCnt.videoId) {
                commentsArea.setAttribute111("hidden", "");
              }
            }
          }
        },
        "ytd-comments::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-comments::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-comments::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          cProto._createPropertyObserver("data", "_dataChanged498", void 0);
          cProto._dataChanged498 = function() {
            Promise2.resolve(this.hostElement).then(eventMap["ytd-comments::_dataChanged498"]).catch(console.warn);
          };
          makeInitAttached("ytd-comments");
        },
        "ytd-comments::_dataChanged498": (hostElement) => {
          if (!hostElement.hasAttribute000("tyt-comments-area"))
            return;
          let commentsDataStatus = 0;
          const cnt = insp(hostElement);
          const data = cnt ? cnt.data : null;
          const contents = data ? data.contents : null;
          if (data) {
            if (contents && contents.length === 1 && contents[0].messageRenderer) {
              commentsDataStatus = 2;
            }
            if (contents && contents.length > 1 && contents[0].commentThreadRenderer) {
              commentsDataStatus = 1;
            }
          }
          if (commentsDataStatus) {
            hostElement.setAttribute111("tyt-comments-data-status", commentsDataStatus);
          } else {
            hostElement.removeAttribute000("tyt-comments-data-status");
          }
          Promise2.resolve(hostElement).then(eventMap["settingCommentsVideoId"]).catch(console.warn);
        },
        "ytd-comments::attached": async (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (!hostElement || hostElement.id !== "comments")
            return;
          if (elements.comments !== hostElement)
            aoComment.disconnect();
          elements.comments = hostElement;
          Promise2.resolve(hostElement).then(eventMap["settingCommentsVideoId"]).catch(console.warn);
          aoComment.observe(hostElement, { attributeFilter: ["hidden", "tyt-comments-video-id", "tyt-comments-data-status"] });
          hostElement.setAttribute111("tyt-comments-area", "");
          const lockId = lockSet["rightTabReadyLock02"];
          await rightTabsProvidedPromise.then();
          if (lockGet["rightTabReadyLock02"] !== lockId)
            return;
          if (elements.comments !== hostElement)
            return;
          if (hostElement.isConnected === false)
            return;
          DEBUG_5085 && void 0;
          if (hostElement && !hostElement.closest("#right-tabs")) {
            document.querySelector("#tab-comments").assignChildren111(null, hostElement, null);
          } else {
            Promise2.resolve(lockSet["removeKeepCommentsScrollerLock"]).then(removeKeepCommentsScroller).catch(console.warn);
          }
          const shouldTabVisible = !hostElement.closest("[hidden]");
          document.querySelector('[tyt-tab-content="#tab-comments"]').classList.toggle("tab-btn-hidden", !shouldTabVisible);
          switchToDefaultCommentsTab();
        },
        "ytd-comments::detached": (hostElement) => {
          DEBUG_5084 && void 0;
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (hostElement.hasAttribute000("tyt-comments-area")) {
            hostElement.removeAttribute000("tyt-comments-area");
            if (elements.comments !== hostElement)
              return;
            aoComment.disconnect();
            elements.comments = null;
            document.querySelector('[tyt-tab-content="#tab-comments"]')?.classList.add("tab-btn-hidden");
            Promise2.resolve(lockSet["removeKeepCommentsScrollerLock"]).then(removeKeepCommentsScroller).catch(console.warn);
          }
        },
        "ytd-comments-header-renderer::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-comments-header-renderer::attached"]).catch(console.warn);
              Promise2.resolve(this.hostElement).then(eventMap["ytd-comments-header-renderer::dataChanged"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-comments-header-renderer::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          if (!cProto.dataChanged498 && typeof cProto.dataChanged === "function") {
            cProto.dataChanged498 = cProto.dataChanged;
            cProto.dataChanged = function() {
              Promise2.resolve(this.hostElement).then(eventMap["ytd-comments-header-renderer::dataChanged"]).catch(console.warn);
              return this.dataChanged498();
            };
          }
          makeInitAttached("ytd-comments-header-renderer");
        },
        "ytd-comments-header-renderer::attached": (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (!hostElement || !hostElement.classList.contains("ytd-item-section-renderer"))
            return;
          const targetElement = document.querySelector("[tyt-comments-area] ytd-comments-header-renderer");
          if (hostElement === targetElement) {
            hostElement.setAttribute111("tyt-comments-header-field", "");
          } else {
            const parentNode = hostElement.parentNode;
            if (parentNode instanceof HTMLElement_ && parentNode.querySelector("[tyt-comments-header-field]")) {
              hostElement.setAttribute111("tyt-comments-header-field", "");
            }
          }
        },
        "ytd-comments-header-renderer::detached": (hostElement) => {
          DEBUG_5084 && void 0;
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (hostElement === headerHost) {
            headerMutationObserver?.disconnect();
            headerHost = headerParent = null;
          }
          if (hostElement.hasAttribute000("field-of-cm-count")) {
            hostElement.removeAttribute000("field-of-cm-count");
            const cmCount = document.querySelector("#tyt-cm-count");
            if (cmCount && !document.querySelector("#tab-comments ytd-comments-header-renderer[field-of-cm-count]")) {
              cmCount.textContent = "";
            }
          }
          if (hostElement.hasAttribute000("tyt-comments-header-field")) {
            hostElement.removeAttribute000("tyt-comments-header-field");
          }
        },
        "ytd-comments-header-renderer::dataChanged": (hostElement) => {
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          const ytdFlexyElm = elements.flexy;
          let b = false;
          const cnt = insp(hostElement);
          if (cnt && hostElement.closest("#tab-comments") && document.querySelector("#tab-comments ytd-comments-header-renderer") === hostElement) {
            b = true;
          } else if (hostElement instanceof HTMLElement_ && hostElement.parentNode instanceof HTMLElement_ && hostElement.parentNode.querySelector("[tyt-comments-header-field]")) {
            b = true;
          }
          if (b) {
            hostElement.setAttribute111("tyt-comments-header-field", "");
            ytdFlexyElm && ytdFlexyElm.removeAttribute000("tyt-comment-disabled");
          }
          if (hostElement.hasAttribute000("tyt-comments-header-field") && hostElement.isConnected === true) {
            if (!headerMutationObserver) {
              headerMutationObserver = new MutationObserver(queueHeaderUpdate);
            }
            headerHost = hostElement;
            if (headerParent !== hostElement.parentNode) {
              headerMutationObserver.disconnect();
              headerParent = hostElement.parentNode;
              headerMutationObserver.observe(headerParent, { childList: true });
            }
            queueHeaderUpdate();
          }
        },
        "ytd-comments-header-renderer::deferredCounterUpdate": () => {
          const nodes = document.querySelectorAll("#tab-comments ytd-comments-header-renderer[class]");
          if (nodes.length === 1) {
            const hostElement = nodes[0];
            const cnt = insp(hostElement);
            const data = cnt.data;
            if (!data)
              return;
            let ez = "";
            if (data.commentsCount && data.commentsCount.runs && data.commentsCount.runs.length >= 1) {
              let max = -1;
              const z = data.commentsCount.runs.map((e) => {
                let c = e.text.replace(/\D+/g, "").length;
                if (c > max)
                  max = c;
                return [e.text, c];
              }).filter((a) => a[1] === max);
              if (z.length >= 1) {
                ez = z[0][0];
              }
            } else if (data.countText && data.countText.runs && data.countText.runs.length >= 1) {
              let max = -1;
              const z = data.countText.runs.map((e) => {
                let c = e.text.replace(/\D+/g, "").length;
                if (c > max)
                  max = c;
                return [e.text, c];
              }).filter((a) => a[1] === max);
              if (z.length >= 1) {
                ez = z[0][0];
              }
            }
            const cmCount = document.querySelector("#tyt-cm-count");
            if (ez) {
              hostElement.setAttribute111("field-of-cm-count", "");
              if (cmCount && cmCount.textContent !== ez.trim()) cmCount.textContent = ez.trim();
            } else {
              hostElement.removeAttribute000("field-of-cm-count");
              cmCount && (cmCount.textContent = "");
            }
          }
        },
        "ytd-expander::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-expander::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-expander::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          if (!cProto.calculateCanCollapse498 && typeof cProto.calculateCanCollapse === "function") {
            cProto.calculateCanCollapse498 = cProto.calculateCanCollapse;
            cProto.calculateCanCollapse = funcCanCollapse;
          }
          if (!cProto.childrenChanged498 && typeof cProto.childrenChanged === "function") {
            cProto.childrenChanged498 = cProto.childrenChanged;
            cProto.childrenChanged = function() {
              Promise2.resolve(this.hostElement).then(eventMap["ytd-expander::childrenChanged"]).catch(console.warn);
              return this.childrenChanged498();
            };
          }
          makeInitAttached("ytd-expander");
        },
        "ytd-expander::childrenChanged": (hostElement) => {
          if (hostElement instanceof Node && hostElement.hasAttribute000("hidden") && hostElement.hasAttribute000("tyt-main-info") && hostElement.firstElementChild) {
            hostElement.removeAttribute("hidden");
          }
        },
        "ytd-expandable-video-description-body-renderer::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-expandable-video-description-body-renderer::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-expandable-video-description-body-renderer::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          makeInitAttached("ytd-expandable-video-description-body-renderer");
        },
        "ytd-expandable-video-description-body-renderer::attached": async (hostElement) => {
          if (hostElement instanceof HTMLElement_ && isPageDOM(hostElement, "[tyt-info-renderer]") && !hostElement.matches("[tyt-main-info]")) {
            elements.infoExpander = hostElement;
            infoExpanderElementProvidedPromise.resolve();
            hostElement.setAttribute111("tyt-main-info", "");
            if (plugin.autoExpandInfoDesc.toUse) {
              plugin.autoExpandInfoDesc.onMainInfoSet(hostElement);
            }
            const lockId = lockSet["rightTabReadyLock03"];
            await rightTabsProvidedPromise.then();
            if (lockGet["rightTabReadyLock03"] !== lockId)
              return;
            if (elements.infoExpander !== hostElement)
              return;
            if (hostElement.isConnected === false)
              return;
            elements.infoExpander.classList.add("tyt-main-info");
            const infoExpander = elements.infoExpander;
            const inlineExpanderElm = infoExpander.querySelector("ytd-text-inline-expander");
            if (inlineHost !== inlineExpanderElm) {
              inlineObserver?.disconnect();
              inlineHost = inlineExpanderElm;
              if (inlineHost) {
                const update = () => {
                  if (inlineHost !== inlineExpanderElm || elements.infoExpander !== hostElement) return;
                  sessionStorage.__$tmp_UseAutoExpandInfoDesc$__ = inlineHost.hasAttribute("is-expanded") ? "1" : "";
                  fixInlineExpanderMethods(insp(inlineHost));
                };
                inlineObserver = new MutationObserver(update);
                inlineObserver.observe(inlineHost, { attributeFilter: ["is-expanded", "hidden"], subtree: true });
                update();
                const cnt = insp(inlineExpanderElm);
                if (cnt)
                  fixInlineExpanderDisplay(cnt);
              }
            }
            if (infoExpander && !infoExpander.closest("#right-tabs")) {
              document.querySelector("#tab-info").assignChildren111(null, infoExpander, null);
            } else {
              if (document.querySelector('[tyt-tab-content="#tab-info"]')) {
                const shouldTabVisible = elements.infoExpander && elements.infoExpander.closest("#tab-info");
                document.querySelector('[tyt-tab-content="#tab-info"]').classList.toggle("tab-btn-hidden", !shouldTabVisible);
              }
            }
            Promise2.resolve(lockSet["infoFixLock"]).then(infoFix).catch(console.warn);
          }
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (isPageDOM(hostElement, "#tab-info [tyt-main-info]")) {
          } else if (!hostElement.closest("#tab-info")) {
            const bodyRenderer = hostElement;
            let bodyRendererNew = document.querySelector("ytd-expandable-video-description-body-renderer[tyt-info-renderer]");
            if (!bodyRendererNew) {
              bodyRendererNew = document.createElement("ytd-expandable-video-description-body-renderer");
              bodyRendererNew.setAttribute("tyt-info-renderer", "");
              nsTemplateObtain().appendChild(bodyRendererNew);
            }
            const cnt = insp(bodyRendererNew);
            cnt.data = Object.assign({}, insp(bodyRenderer).data);
            const inlineExpanderElm = bodyRendererNew.querySelector("ytd-text-inline-expander");
            const inlineExpanderCnt = insp(inlineExpanderElm);
            fixInlineExpanderMethods(inlineExpanderCnt);
            elements.infoExpanderRendererBack = bodyRenderer;
            elements.infoExpanderRendererFront = bodyRendererNew;
            bodyRenderer.setAttribute("tyt-info-renderer-back", "");
            bodyRendererNew.setAttribute("tyt-info-renderer-front", "");
          }
        },
        "ytd-expandable-video-description-body-renderer::detached": async (hostElement) => {
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (hostElement.hasAttribute000("tyt-main-info")) {
            DEBUG_5084 && void 0;
            if (elements.infoExpander === hostElement) {
              elements.infoExpander = null;
              inlineObserver?.disconnect();
              inlineHost = null;
              plugin.autoExpandInfoDesc.mo?.disconnect();
            }
            hostElement.removeAttribute000("tyt-main-info");
          }
        },
        "ytd-expander::attached": async (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (hostElement instanceof HTMLElement_ && hostElement.matches("[tyt-comments-area] #contents ytd-expander#expander") && !hostElement.matches("[hidden] ytd-expander#expander")) {
            hostElement.setAttribute111("tyt-content-comment-entry", "");
            ioComment.observe(hostElement);
          }
        },
        "ytd-expander::detached": (hostElement) => {
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (hostElement.hasAttribute000("tyt-content-comment-entry")) {
            ioComment.unobserve(hostElement);
            hostElement.removeAttribute000("tyt-content-comment-entry");
          } else if (hostElement.hasAttribute000("tyt-main-info")) {
            DEBUG_5084 && void 0;
            if (elements.infoExpander === hostElement) {
              elements.infoExpander = null;
              inlineObserver?.disconnect();
              inlineHost = null;
              plugin.autoExpandInfoDesc.mo?.disconnect();
            }
            hostElement.removeAttribute000("tyt-main-info");
          }
        },
        "ytd-live-chat-frame::defined": (cProto) => {
          let lastDomAction = 0;
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              lastDomAction = Date.now();
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-live-chat-frame::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              lastDomAction = Date.now();
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-live-chat-frame::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          if (typeof cProto.urlChanged === "function" && !cProto.urlChanged66 && !cProto.urlChangedAsync12 && cProto.urlChanged.length === 0) {
            cProto.urlChanged66 = cProto.urlChanged;
            let ath = 0;
            cProto.urlChangedAsync12 = async function() {
              await this.__urlChangedAsyncT689__;
              const t = ath = (ath & 1073741823) + 1;
              const chatframe = this.chatframe || (this.$ || 0).chatframe || 0;
              if (chatframe instanceof HTMLIFrameElement) {
                if (chatframe.contentDocument === null) {
                  await Promise2.resolve("#").catch(console.warn);
                  if (t !== ath)
                    return;
                }
                await new Promise2((resolve) => setTimeout_(resolve, 1)).catch(console.warn);
                if (t !== ath)
                  return;
                const isBlankPage = !this.data || this.collapsed;
                await new Promise2((resolve) => {
                  const finish = () => {
                    clearTimeout(timer);
                    observer.disconnect();
                    resolve();
                  };
                  const observer = new IntersectionObserver((entries) => {
                    if (isBlankPage || entries.some(({ boundingClientRect }) => boundingClientRect.width > 0 && boundingClientRect.height > 0))
                      finish();
                  });
                  const timer = setTimeout_(finish, 706);
                  observer.observe(chatframe);
                });
                if (t !== ath)
                  return;
              }
              this.urlChanged66();
            };
            cProto.urlChanged = function() {
              const t = this.__urlChangedAsyncT688__ = (this.__urlChangedAsyncT688__ & 1073741823) + 1;
              nextBrowserTick(() => {
                if (t !== this.__urlChangedAsyncT688__)
                  return;
                this.urlChangedAsync12();
              });
            };
          }
          makeInitAttached("ytd-live-chat-frame");
        },
        "ytd-live-chat-frame::attached": async (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (!hostElement || hostElement.id !== "chat")
            return;
          const lockId = lockSet["ytdLiveAttachedLock"];
          const chatElem = await getGeneralChatElement();
          if (lockGet["ytdLiveAttachedLock"] !== lockId)
            return;
          if (chatElem === hostElement && hostElement.isConnected) {
            if (elements.chat !== chatElem)
              aoChat.disconnect();
            elements.chat = chatElem;
            aoChat.observe(chatElem, { attributeFilter: ["collapsed", "tyt-active-chat-frame"] });
            const isFlexyReady = elements.flexy instanceof Element;
            chatElem.setAttribute111("tyt-active-chat-frame", isFlexyReady ? "CF" : "C");
            const chatContainer = chatElem ? chatElem.closest("#chat-container") || chatElem : null;
            if (chatContainer && !chatContainer.hasAttribute000("tyt-chat-container")) {
              for (const p2 of document.querySelectorAll("[tyt-chat-container]")) {
                p2.removeAttribute000("tyt-chat-container");
              }
              chatContainer.setAttribute111("tyt-chat-container", "");
            }
            const cnt = insp(hostElement);
            const q = cnt.__urlChangedAsyncT688__;
            const p = cnt.__urlChangedAsyncT689__ = new PromiseExternal();
            setTimeout_(() => {
              if (p !== cnt.__urlChangedAsyncT689__)
                return;
              if (cnt.isAttached === true && hostElement.isConnected === true) {
                p.resolve();
                if (q === cnt.__urlChangedAsyncT688__) {
                  cnt.urlChanged();
                }
              }
            }, 320);
            Promise2.resolve(lockSet["layoutFixLock"]).then(layoutFix);
          } else {
          }
        },
        "ytd-live-chat-frame::detached": (hostElement) => {
          DEBUG_5084 && void 0;
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (hostElement.hasAttribute000("tyt-active-chat-frame")) {
            hostElement.removeAttribute000("tyt-active-chat-frame");
            if (elements.chat !== hostElement)
              return;
            aoChat.disconnect();
            elements.chat = null;
            const ytdFlexyElm = elements.flexy;
            if (ytdFlexyElm) {
              ytdFlexyElm.removeAttribute000("tyt-chat-collapsed");
              ytdFlexyElm.setAttribute111("tyt-chat", "");
            }
          }
        },
        "ytd-engagement-panel-section-list-renderer::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-engagement-panel-section-list-renderer::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-engagement-panel-section-list-renderer::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          makeInitAttached("ytd-engagement-panel-section-list-renderer");
        },
        "ytd-engagement-panel-section-list-renderer::bindTarget": (hostElement) => {
          if (hostElement.isConnected && hostElement.matches("#panels.ytd-watch-flexy > ytd-engagement-panel-section-list-renderer[target-id][visibility]")) {
            hostElement.setAttribute111("tyt-egm-panel", "");
            panelChanged(hostElement);
            if (panelObservers.has(hostElement)) return;
            const observer = new MutationObserver(() => panelChanged(hostElement));
            panelObservers.set(hostElement, observer);
            observer.observe(hostElement, { attributes: true, attributeFilter: ["visibility", "hidden"] });
          }
        },
        "ytd-engagement-panel-section-list-renderer::attached": (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (!hostElement.matches("#panels.ytd-watch-flexy > ytd-engagement-panel-section-list-renderer"))
            return;
          if (hostElement.getAttribute("target-id") === null && hostElement.hasAttribute("visibility") && hostElement.matches('#panels.ytd-watch-flexy > ytd-engagement-panel-section-list-renderer[visibility*="ENGAGEMENT_PANEL_VISIBILITY_"]')) {
            let tid = "";
            try {
              tid = crypto.randomUUID();
            } catch {
              tid = Date.now().toString(36) + "-" + Math.random().toString(36).substring(2);
            }
            hostElement.setAttribute000("target-id", "tid051-" + tid);
          }
          if (hostElement.hasAttribute000("target-id") && hostElement.hasAttribute000("visibility")) {
            Promise2.resolve(hostElement).then(eventMap["ytd-engagement-panel-section-list-renderer::bindTarget"]).catch(console.warn);
          } else {
            hostElement.setAttribute000("tyt-egm-panel-jclmd", "");
            if (!pendingPanels.has(hostElement)) {
              const observer = new MutationObserver(() => {
                if (!hostElement.hasAttribute("target-id") || !hostElement.hasAttribute("visibility")) return;
                releasePendingPanel(hostElement);
                eventMap["ytd-engagement-panel-section-list-renderer::bindTarget"](hostElement);
              });
              pendingPanels.set(hostElement, observer);
              observer.observe(hostElement, { attributeFilter: ["visibility", "target-id"] });
            }
          }
        },
        "ytd-engagement-panel-section-list-renderer::detached": (hostElement) => {
          DEBUG_5084 && void 0;
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (hostElement.hasAttribute000("tyt-egm-panel")) {
            panelObservers.get(hostElement)?.disconnect();
            panelObservers.delete(hostElement);
            changedPanels.delete(hostElement);
            visiblePanels.delete(hostElement);
            hostElement.removeAttribute000("tyt-egm-panel");
            Promise2.resolve(lockSet["updateEgmPanelsLock"]).then(updateEgmPanels).catch(console.warn);
          } else if (hostElement.hasAttribute000("tyt-egm-panel-jclmd")) {
            releasePendingPanel(hostElement);
          }
        },
        "ytd-watch-metadata::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-watch-metadata::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-watch-metadata::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          makeInitAttached("ytd-watch-metadata");
        },
        "ytd-watch-metadata::attached": (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (plugin.fullChannelNameOnHover.activated)
            plugin.fullChannelNameOnHover.onNavigateFinish();
        },
        "ytd-watch-metadata::detached": (hostElement) => {
          DEBUG_5084 && void 0;
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
        },
        "ytd-playlist-panel-renderer::defined": (cProto) => {
          if (!cProto.attached498 && typeof cProto.attached === "function") {
            cProto.attached498 = cProto.attached;
            cProto.attached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-playlist-panel-renderer::attached"]).catch(console.warn);
              return this.attached498();
            };
          }
          if (!cProto.detached498 && typeof cProto.detached === "function") {
            cProto.detached498 = cProto.detached;
            cProto.detached = function() {
              if (!inPageRearrange)
                Promise2.resolve(this.hostElement).then(eventMap["ytd-playlist-panel-renderer::detached"]).catch(console.warn);
              return this.detached498();
            };
          }
          makeInitAttached("ytd-playlist-panel-renderer");
        },
        "ytd-playlist-panel-renderer::attached": (hostElement) => {
          if (invalidFlexyParent(hostElement))
            return;
          DEBUG_5084 && void 0;
          if (hostElement instanceof Element)
            hostElement[__attachedSymbol__] = true;
          if (!(hostElement instanceof HTMLElement_) || !(hostElement.classList.length > 0) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== true)
            return;
          if (elements.playlist !== hostElement) aoPlayList.disconnect();
          elements.playlist = hostElement;
          aoPlayList.observe(hostElement, { attributes: true, attributeFilter: ["hidden", "collapsed", "attr-1y6nu"] });
          hostElement.incAttribute111("attr-1y6nu");
        },
        "ytd-playlist-panel-renderer::detached": (hostElement) => {
          DEBUG_5084 && void 0;
          if (!(hostElement instanceof HTMLElement_) || hostElement.closest("noscript"))
            return;
          if (hostElement.isConnected !== false)
            return;
          if (elements.playlist === hostElement) {
            aoPlayList.disconnect();
            elements.playlist = null;
          }
        },
        "relatedElementProvided": (target) => {
          if (target.closest("[hidden]"))
            return;
          elements.related = target;
          videosElementProvidedPromise.resolve();
        },
        "onceInfoExpanderElementProvidedPromised": () => {
          const ytdFlexyElm = elements.flexy;
          if (ytdFlexyElm) {
            ytdFlexyElm.setAttribute111("hide-default-text-inline-expander", "");
          }
        },
        "refreshSecondaryInner": (lockId) => {
          if (lockGet["refreshSecondaryInnerLock"] !== lockId)
            return;
          const ytdFlexyElm = elements.flexy;
          if (ytdFlexyElm && ytdFlexyElm.matches("ytd-watch-flexy[theater][full-bleed-player]:not([full-bleed-no-max-width-columns])")) {
            ytdFlexyElm.setAttribute111("full-bleed-no-max-width-columns", "");
          }
          const related = elements.related;
          if (related && related.isConnected && !related.closest("#right-tabs #tab-videos")) {
            document.querySelector("#tab-videos").assignChildren111(null, related, null);
          }
          const infoExpander = elements.infoExpander;
          if (infoExpander && infoExpander.isConnected && !infoExpander.closest("#right-tabs #tab-info")) {
            document.querySelector("#tab-info").assignChildren111(null, infoExpander, null);
          } else {
          }
          const commentsArea = elements.comments;
          if (commentsArea) {
            const isConnected = commentsArea.isConnected;
            if (isConnected && !commentsArea.closest("#right-tabs #tab-comments")) {
              const tab = document.querySelector("#tab-comments");
              tab.assignChildren111(null, commentsArea, null);
            } else {
            }
          }
        },
        "yt-navigate-finish": (evt) => {
          if (flexyObserver) reconcileRecords(flexyObserver.takeRecords());
          const manager = document.getElementById("page-manager");
          const ytdAppElm = manager?.matches("ytd-page-manager.style-scope.ytd-app") ? manager : null;
          const ytdAppCnt = insp(ytdAppElm);
          pageType = ytdAppCnt ? (ytdAppCnt.data || 0).page : null;
          const firstPlayer = document.getElementById("player");
          const flexyArr = firstPlayer ? Array.from(document.getElementsByTagName("ytd-watch-flexy")).filter((owner) => !owner.closest("[hidden]") && (owner.contains(firstPlayer) || owner.querySelector("#player"))) : [];
          if (!flexyArr.length) {
            bindFlexy(null);
            if (plugin.fullChannelNameOnHover.host) plugin.fullChannelNameOnHover.onNavigateFinish();
          }
          if (flexyArr.length === 1) {
            elements.flexy = flexyArr[0];
            if (isRightTabsInserted) {
              bindFlexy(elements.flexy);
              Promise2.resolve(lockSet["refreshSecondaryInnerLock"]).then(eventMap["refreshSecondaryInner"]).catch(console.warn);
              Promise2.resolve(lockSet["removeKeepCommentsScrollerLock"]).then(removeKeepCommentsScroller).catch(console.warn);
            } else {
              navigateFinishedPromise.resolve();
              if (plugin.minibrowser.toUse)
                plugin.minibrowser.activate();
              if (plugin.autoExpandInfoDesc.toUse)
                plugin.autoExpandInfoDesc.activate();
              if (plugin.fullChannelNameOnHover.toUse)
                plugin.fullChannelNameOnHover.activate();
            }
            const chat = elements.chat;
            if (chat instanceof Element) {
              chat.setAttribute111("tyt-active-chat-frame", "CF");
            }
            const infoExpander = elements.infoExpander;
            if (infoExpander && infoExpander.closest("#right-tabs")) {
              Promise2.resolve(lockSet["infoFixLock"]).then(infoFix).catch(console.warn);
            }
            Promise2.resolve(lockSet["layoutFixLock"]).then(layoutFix);
            if (plugin.fullChannelNameOnHover.activated)
              plugin.fullChannelNameOnHover.onNavigateFinish();
          }
        },
        "onceInsertRightTabs": () => {
          const related = elements.related;
          let rightTabs = document.querySelector("#right-tabs");
          if (!document.querySelector("#right-tabs") && related) {
            getLangForPage();
            const newElm = buildTabs();
            inPageRearrange = true;
            related.parentNode.insertBefore000(newElm, related);
            inPageRearrange = false;
            rightTabs = newElm;
            rightTabs.querySelector('[tyt-tab-content="#tab-comments"]').classList.add("tab-btn-hidden");
            const secondaryWrapper = document.createElement("secondary-wrapper");
            secondaryWrapper.classList.add("tabview-secondary-wrapper");
            secondaryWrapper.id = "secondary-inner-wrapper";
            const secondaryInner = document.querySelector("#secondary-inner.style-scope.ytd-watch-flexy");
            inPageRearrange = true;
            secondaryWrapper.replaceChildren000(...secondaryInner.childNodes);
            secondaryInner.insertBefore000(secondaryWrapper, secondaryInner.firstChild);
            inPageRearrange = false;
            rightTabs.querySelector("#material-tabs").addEventListener("click", eventMap["tabs-btn-click"], true);
            inPageRearrange = true;
            if (!rightTabs.closest("secondary-wrapper"))
              secondaryWrapper.appendChild000(rightTabs);
            inPageRearrange = false;
          }
          if (rightTabs) {
            isRightTabsInserted = true;
            const ioTabBtns = new IntersectionObserver((entries) => {
              for (const entry of entries) {
                const rect = entry.boundingClientRect;
                entry.target.classList.toggle("tab-btn-visible", rect.width && rect.height);
              }
            }, { rootMargin: "0px" });
            for (const btn of document.querySelectorAll(".tab-btn[tyt-tab-content]")) {
              ioTabBtns.observe(btn);
            }
            if (!related.closest("#right-tabs")) {
              document.querySelector("#tab-videos").assignChildren111(null, related, null);
            }
            const infoExpander = elements.infoExpander;
            if (infoExpander && !infoExpander.closest("#right-tabs")) {
              document.querySelector("#tab-info").assignChildren111(null, infoExpander, null);
            }
            const commentsArea = elements.comments;
            if (commentsArea && !commentsArea.closest("#right-tabs")) {
              document.querySelector("#tab-comments").assignChildren111(null, commentsArea, null);
            }
            rightTabsProvidedPromise.resolve();
            roRightTabs.disconnect();
            roRightTabs.observe(rightTabs);
            const ytdFlexyElm = elements.flexy;
            bindFlexy(ytdFlexyElm);
            Promise2.resolve(lockSet["fixInitialTabStateLock"]).then(eventMap["fixInitialTabStateFn"]).catch(console.warn);
          }
        },
        "twoColumnChanged10": (lockId) => {
          if (lockId !== lockGet["twoColumnChanged10Lock"])
            return;
          for (const continuation of document.querySelectorAll("#tab-videos ytd-watch-next-secondary-results-renderer ytd-continuation-item-renderer")) {
            if (continuation.closest("[hidden]"))
              continue;
            const cnt = insp(continuation);
            if (typeof cnt.showButton === "boolean") {
              if (cnt.showButton === false)
                continue;
              cnt.showButton = false;
              const behavior = cnt.ytRendererBehavior || cnt;
              if (typeof behavior.invalidate === "function") {
                behavior.invalidate(false);
              }
            }
          }
        },
        "tabsStatusCorrection": (lockId) => {
          if (lockId !== lockGet["tabsStatusCorrectionLock"])
            return;
          const ytdFlexyElm = elements.flexy;
          if (!ytdFlexyElm)
            return;
          const p = tabAStatus;
          const q = calculationFn(p, 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 | 4096);
          let resetForPanelDisappeared = false;
          if (p !== q) {
            let actioned = false;
            let special = 0;
            if (plugin["external.ytlstm"].activated) {
              if (q & 64) {
              } else if ((p & (1 | 2 | 4 | 8 | 16 | 4096)) === (1 | 0 | 0 | 8 | 16 | 4096) && (q & (1 | 2 | 4 | 8 | 16 | 4096)) === (1 | 0 | 4 | 0 | 16 | 4096)) {
                special = 3;
              } else if ((q & (1 | 16)) === (1 | 16) && document.querySelector("[data-ytlstm-theater-mode]")) {
                special = 1;
              } else if ((q & (1 | 8 | 16)) === (1 | 8 | 16) && document.querySelector('[is-two-columns_][theater][tyt-chat="+"]')) {
                special = 2;
              }
            }
            if (special) {
            } else if ((p & 128) === 0 && (q & 128) === 128) {
              lastPanel = "playlist";
            } else if ((p & 8) === 0 && (q & 8) === 8) {
              lastPanel = "chat";
            } else if (((p & 4) == 4 && (q & (4 | 8)) == (0 | 0) || (p & 8) == 8 && (q & (4 | 8)) === (0 | 0)) && lastPanel === "chat") {
              lastPanel = lastTab || "";
              resetForPanelDisappeared = true;
            } else if ((p & (4 | 8)) === 8 && (q & (4 | 8)) === 4 && lastPanel === "chat") {
              lastPanel = lastTab || "";
              resetForPanelDisappeared = true;
            } else if ((p & 128) === 128 && (q & 128) === 0 && lastPanel === "playlist") {
              lastPanel = lastTab || "";
              resetForPanelDisappeared = true;
            }
            tabAStatus = q;
            if (special) {
              if (special === 1) {
                if (ytdFlexyElm.getAttribute("tyt-chat") !== "+") {
                  ytBtnExpandChat();
                }
                if (ytdFlexyElm.getAttribute("tyt-tab")) {
                  switchToTab(null);
                }
              } else if (special === 2) {
                ytBtnCollapseChat();
              } else if (special === 3) {
                ytBtnCancelTheater();
                if (lastTab) {
                  switchToTab(lastTab);
                }
              }
              return;
            }
            let bFixForResizedTab = false;
            if ((q ^ 2) === 2 && bFixForResizedTabLater) {
              bFixForResizedTab = true;
            }
            if ((p & 16) === 16 & (q & 16) === 0) {
              Promise2.resolve(lockSet["twoColumnChanged10Lock"]).then(eventMap["twoColumnChanged10"]).catch(console.warn);
            }
            if ((p & 2) === 2 ^ (q & 2) === 2 && (q & 2) === 2) {
              bFixForResizedTab = true;
            }
            if ((p & 2) === 0 && (q & 2) === 2 && (p & 128) === 128 && (q & 128) === 128) {
              lastPanel = lastTab || "";
              ytBtnClosePlaylist();
              actioned = true;
            }
            if ((p & (8 | 128)) === (0 | 128) && (q & (8 | 128)) === (8 | 128) && lastPanel === "chat") {
              lastPanel = lastTab || "";
              ytBtnClosePlaylist();
              actioned = true;
            }
            if ((p & (1 | 2 | 4 | 8 | 16 | 32 | 64 | 128)) === (1 | 2 | 0 | 8 | 16) && (q & (1 | 2 | 4 | 8 | 16 | 32 | 64 | 128)) === (0 | 2 | 0 | 8 | 16)) {
              lastPanel = lastTab || "";
              ytBtnCollapseChat();
              actioned = true;
            }
            if ((p & (2 | 128)) === (2 | 0) && (q & (2 | 128)) === (2 | 128) && lastPanel === "playlist") {
              switchToTab(null);
              actioned = true;
            }
            if ((p & (8 | 128)) === (8 | 0) && (q & (8 | 128)) === (8 | 128) && lastPanel === "playlist") {
              lastPanel = lastTab || "";
              ytBtnCollapseChat();
              actioned = true;
            }
            if ((p & (1 | 16 | 128)) == (1 | 16) && (q & (1 | 16 | 128)) == (1 | 16 | 128)) {
              ytBtnCancelTheater();
              actioned = true;
            }
            if ((p & (1 | 16 | 128)) == (16 | 128) && (q & (1 | 16 | 128)) == (1 | 16 | 128)) {
              lastPanel = lastTab || "";
              ytBtnClosePlaylist();
              actioned = true;
            }
            if ((q & 64) === 64) {
              actioned = false;
            } else if ((p & 64) == 64 && (q & 64) === 0) {
              if ((q & 32) === 32) {
                ytBtnCloseEngagementPanels();
              }
              if ((q & (2 | 8)) === (2 | 8)) {
                if (lastPanel === "chat") {
                  switchToTab(null);
                  actioned = true;
                } else if (lastPanel) {
                  ytBtnCollapseChat();
                  actioned = true;
                }
              }
            } else if ((p & (1 | 2 | 8 | 16 | 32)) === (1 | 0 | 0 | 16 | 0) && (q & (1 | 2 | 8 | 16 | 32)) === (1 | 0 | 8 | 16 | 0)) {
              ytBtnCancelTheater();
              actioned = true;
            } else if ((p & (1 | 16 | 32)) === (0 | 16 | 0) && (q & (1 | 16 | 32)) === (0 | 16 | 32) && (q & (2 | 8)) > 0) {
              if (q & 2) {
                switchToTab(null);
                actioned = true;
              }
              if (q & 8) {
                ytBtnCollapseChat();
                actioned = true;
              }
            } else if ((p & (1 | 16 | 8 | 2)) === (16 | 8) && (q & (1 | 16 | 8 | 2)) === 16 && (q & 128) === 0) {
              if (lastTab) {
                switchToTab(lastTab);
                actioned = true;
              }
            } else if ((p & 1) === 0 && (q & 1) === 1) {
              if ((q & 32) === 32) {
                ytBtnCloseEngagementPanels();
              }
              if ((p & 9) === 8 && (q & 9) === 9) {
                ytBtnCollapseChat();
              }
              switchToTab(null);
              actioned = true;
            } else if ((p & 3) === 1 && (q & 3) === 3) {
              ytBtnCancelTheater();
              actioned = true;
            } else if ((p & 10) === 2 && (q & 10) === 10) {
              switchToTab(null);
              actioned = true;
            } else if ((p & (8 | 32)) === (0 | 32) && (q & (8 | 32)) === (8 | 32)) {
              ytBtnCloseEngagementPanels();
              actioned = true;
            } else if ((p & (2 | 32)) === (0 | 32) && (q & (2 | 32)) === (2 | 32)) {
              ytBtnCloseEngagementPanels();
              actioned = true;
            } else if ((p & (2 | 8)) === (0 | 8) && (q & (2 | 8)) === (2 | 8)) {
              ytBtnCollapseChat();
              actioned = true;
            } else if ((p & 1) === 1 && (q & (1 | 32)) === (0 | 0)) {
              if (lastPanel === "chat") {
                ytBtnExpandChat();
                actioned = true;
              } else if (lastPanel === lastTab && lastTab) {
                switchToTab(lastTab);
                actioned = true;
              }
            }
            if (!actioned && (q & 128) === 128) {
              lastPanel = "playlist";
              if ((q & 2) === 2) {
                switchToTab(null);
                actioned = true;
              }
            }
            let shouldDoAutoFix = false;
            if ((p & 2) === 2 && (q & (2 | 128)) === (0 | 128)) {
            } else if ((p & 8) === 8 && (q & (8 | 128)) === (0 | 128)) {
            } else if (!actioned && (p & (1 | 16)) === 16 && (q & (1 | 16 | 8 | 2 | 32 | 64)) === (16 | 0 | 0)) {
              shouldDoAutoFix = true;
            } else if ((q & (1 | 2 | 4 | 8 | 16 | 32 | 64 | 128)) === (4 | 16)) {
              shouldDoAutoFix = true;
            }
            if (shouldDoAutoFix) {
              if (lastPanel === "chat") {
                ytBtnExpandChat();
                actioned = true;
              } else if (lastPanel === "playlist") {
                ytBtnOpenPlaylist();
                actioned = true;
              } else if (lastTab) {
                switchToTab(lastTab);
                actioned = true;
              } else if (resetForPanelDisappeared) {
                Promise2.resolve(lockSet["fixInitialTabStateLock"]).then(eventMap["fixInitialTabStateFn"]).catch(console.warn);
                actioned = true;
              }
            }
            if (bFixForResizedTab) {
              bFixForResizedTabLater = false;
              Promise2.resolve(0).then(eventMap["fixForTabDisplay"]).catch(console.warn);
            }
            if ((p & 16) === 16 ^ (q & 16) === 16) {
              Promise2.resolve(lockSet["infoFixLock"]).then(infoFix).catch(console.warn);
              Promise2.resolve(lockSet["removeKeepCommentsScrollerLock"]).then(removeKeepCommentsScroller).catch(console.warn);
              Promise2.resolve(lockSet["layoutFixLock"]).then(layoutFix).catch(console.warn);
            }
          }
        },
        "updateOnVideoIdChanged": (lockId) => {
          if (lockId !== lockGet["updateOnVideoIdChangedLock"])
            return;
          const videoId = tmpLastVideoId;
          if (!videoId)
            return;
          defaultCommentsPending = TAB_AUTO_SWITCH_TO_COMMENTS;
          switchToDefaultCommentsTab();
          const bodyRenderer = elements.infoExpanderRendererBack;
          const bodyRendererNew = elements.infoExpanderRendererFront;
          if (bodyRendererNew && bodyRenderer) {
            insp(bodyRendererNew).data = insp(bodyRenderer).data;
          }
          Promise2.resolve(lockSet["infoFixLock"]).then(infoFix).catch(console.warn);
        },
        "fixInitialTabStateFn": async (lockId) => {
          if (lockGet["fixInitialTabStateLock"] !== lockId)
            return;
          const delayTime = fixInitialTabStateK > 0 ? 200 : 1;
          await delayPn(delayTime);
          if (lockGet["fixInitialTabStateLock"] !== lockId)
            return;
          const kTab = document.querySelector("[tyt-tab]");
          const qTab = !kTab || kTab.getAttribute("tyt-tab") === "" ? checkElementExist("ytd-watch-flexy[is-two-columns_]", "[hidden]") : null;
          if (checkElementExist("ytd-playlist-panel-renderer#playlist", "[hidden], [collapsed]")) {
            DEBUG_5085 && void 0;
            switchToTab(null);
          } else if (checkElementExist("ytd-live-chat-frame#chat", "[hidden], [collapsed]")) {
            DEBUG_5085 && void 0;
            switchToTab(null);
            if (checkElementExist("ytd-watch-flexy[theater]", "[hidden]")) {
              ytBtnCollapseChat();
            }
          } else if (qTab) {
            const hasTheater = qTab.hasAttribute("theater");
            if (!hasTheater) {
              DEBUG_5085 && void 0;
              const btn0 = document.querySelector('a[tyt-tab-content="#tab-comments"]:not(.tab-btn-hidden)') || document.querySelector('a[tyt-tab-content="#tab-videos"]:not(.tab-btn-hidden)') || document.querySelector(".tab-btn:not(.tab-btn-hidden)");
              if (btn0) {
                switchToTab(btn0);
              } else {
                switchToTab(null);
              }
            } else {
              DEBUG_5085 && void 0;
              switchToTab(null);
            }
          } else {
            DEBUG_5085 && void 0;
          }
          fixInitialTabStateK++;
        },
        "tabs-btn-click": (evt) => {
          const target = evt.target;
          if (target instanceof HTMLElement_ && target.classList.contains("tab-btn") && target.hasAttribute000("tyt-tab-content")) {
            evt.preventDefault();
            evt.stopPropagation();
            evt.stopImmediatePropagation();
            const activeLink = target;
            defaultCommentsPending = false;
            switchToTab(activeLink);
          }
        }
      };
      Promise2.all([videosElementProvidedPromise, navigateFinishedPromise]).then(eventMap["onceInsertRightTabs"]).catch(console.warn);
      Promise2.all([navigateFinishedPromise, infoExpanderElementProvidedPromise]).then(eventMap["onceInfoExpanderElementProvidedPromised"]).catch(console.warn);
      const isCustomElementsProvided = typeof customElements !== "undefined" && typeof (customElements || 0).whenDefined === "function";
      const promiseForCustomYtElementsReady = isCustomElementsProvided ? Promise2.resolve(0) : new Promise2((callback) => {
        const EVENT_KEY_ON_REGISTRY_READY = "ytI-ce-registry-created";
        if (typeof customElements === "undefined") {
          if (!("__CE_registry" in document)) {
            Object.defineProperty(document, "__CE_registry", {
              get() {
              },
              set(nv) {
                if (typeof nv == "object") {
                  delete this.__CE_registry;
                  this.__CE_registry = nv;
                  this.dispatchEvent(new CustomEvent(EVENT_KEY_ON_REGISTRY_READY));
                }
                return true;
              },
              enumerable: false,
              configurable: true
            });
          }
          let eventHandler = (evt) => {
            document.removeEventListener(EVENT_KEY_ON_REGISTRY_READY, eventHandler, false);
            const f = callback;
            callback = null;
            eventHandler = null;
            f();
          };
          document.addEventListener(EVENT_KEY_ON_REGISTRY_READY, eventHandler, false);
        } else {
          callback();
        }
      });
      const _retrieveCE = async (nodeName) => {
        try {
          isCustomElementsProvided || await promiseForCustomYtElementsReady;
          await customElements.whenDefined(nodeName);
        } catch (e) {
        }
      };
      const retrieveCE = async (nodeName) => {
        try {
          isCustomElementsProvided || await promiseForCustomYtElementsReady;
          await customElements.whenDefined(nodeName);
          const dummy = document.querySelector(nodeName) || document.createElement(nodeName);
          const cProto = insp(dummy).constructor.prototype;
          return cProto;
        } catch (e) {
        }
      };
      const playerReadyEvents = new AbortController();
      const markPlayerReady = () => {
        if (!window._yt_player) return;
        playerReadyEvents.abort();
        mLoaded.flag |= 4;
        document.documentElement.setAttribute111("tabview-loaded", mLoaded.makeString());
      };
      const untilPlayerReady = { capture: true, signal: playerReadyEvents.signal };
      for (const name of ["yt-player-updated", "yt-navigate-finish", "loadedmetadata"])
        document.addEventListener(name, markPlayerReady, untilPlayerReady);
      document.addEventListener("load", (event) => {
        if (event.target instanceof HTMLScriptElement) markPlayerReady();
      }, untilPlayerReady);
      markPlayerReady();
      const pendingPanels = /* @__PURE__ */ new WeakMap();
      const releasePendingPanel = (host2) => {
        pendingPanels.get(host2)?.disconnect();
        pendingPanels.delete(host2);
        host2.removeAttribute000("tyt-egm-panel-jclmd");
      };
      document.addEventListener("yt-navigate-finish", eventMap["yt-navigate-finish"], false);
      document.addEventListener("animationstart", (evt) => {
        const f = eventMap[evt.animationName];
        if (typeof f === "function")
          f(evt.target);
      }, capturePassive);
      mLoaded.flag |= 1;
      document.documentElement.setAttribute111("tabview-loaded", mLoaded.makeString());
      promiseForCustomYtElementsReady.then(eventMap["ceHack"]).catch(console.warn);
      executionFinished = 1;
    } catch (e) {
    }
  }

  // src/vendor/tabview.css
  var tabview_default = '@keyframes relatedElementProvided{0%{background-position-x:3px}to{background-position-x:4px}}html[tabview-loaded=icp] #related.ytd-watch-flexy{animation:relatedElementProvided 1ms linear 0s 1 normal forwards}html[tabview-loaded=icp] #right-tabs #related.ytd-watch-flexy,html[tabview-loaded=icp] #right-tabs ytd-expander#expander,html[tabview-loaded=icp] [hidden] #related.ytd-watch-flexy,html[tabview-loaded=icp] [hidden] ytd-expander#expander,html[tabview-loaded=icp] ytd-comments ytd-expander#expander{animation:initial}#secondary.ytd-watch-flexy{position:relative}#secondary-inner.style-scope.ytd-watch-flexy{height:100%}ytd-watch-flexy #secondary{--tyt-secondary-mt:var(--ytd-margin-6x);--tyt-secondary-mb:var(--ytd-margin-6x);--tyt-secondary-mr:var(--ytd-margin-6x)}ytd-watch-flexy[reduced-top-margin] #secondary{--tyt-secondary-mt:var(--ytd-margin-3x);--tyt-secondary-mb:var(--ytd-margin-3x)}secondary-wrapper{border:0;box-sizing:border-box;contain:size style;flex-wrap:nowrap;height:100%;left:0;max-height:calc(100vh - var(--ytd-toolbar-height, 56px));padding:0;padding-bottom:var(--tyt-secondary-mb);padding-right:var(--tyt-secondary-mr);padding-top:var(--tyt-secondary-mt);position:absolute;right:0;top:0}#right-tabs,secondary-wrapper{display:flex;flex-direction:column;margin:0}#right-tabs{flex-grow:1;padding:0;position:relative}[tyt-tab=""] #right-tabs{flex-grow:0}[tyt-tab=""] #right-tabs .tab-content{border:0}#right-tabs .tab-content{flex-grow:1}ytd-watch-flexy[hide-default-text-inline-expander] #primary.style-scope.ytd-watch-flexy ytd-text-inline-expander{display:none}ytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden{--comment-pre-load-sizing:90px;border:0;contain:strict;display:block!important;height:var(--comment-pre-load-sizing)!important;left:2px;margin:0;overflow:hidden;padding:0;pointer-events:none!important;position:fixed!important;top:2px;visibility:collapse;width:var(--comment-pre-load-sizing)!important;z-index:-1}ytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments>ytd-item-section-renderer#sections{border:0;contain:strict;display:block!important;height:var(--comment-pre-load-sizing);margin:0;overflow:hidden;padding:0;width:var(--comment-pre-load-sizing)}ytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments>ytd-item-section-renderer#sections>#contents{border:0;contain:strict;display:flex!important;flex-direction:row;gap:60px;height:var(--comment-pre-load-sizing);margin:0;overflow:hidden;padding:0;width:var(--comment-pre-load-sizing)}ytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments #contents{--comment-pre-load-display:none}ytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments #contents>:last-child,ytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments #contents>:only-of-type{--comment-pre-load-display:block}ytd-watch-flexy:not([keep-comments-scroller]) #tab-comments.tab-content-hidden ytd-comments#comments #contents>*{display:var(--comment-pre-load-display)!important}#right-tabs #material-tabs{border:1px solid var(--ytd-searchbox-legacy-border-color);display:flex;overflow:hidden;padding:0;position:relative}[tyt-tab] #right-tabs #material-tabs{border-radius:var(--tyt-rounded-a1) var(--tyt-rounded-a1) var(--tyt-rounded-a1) var(--tyt-rounded-a1)}[tyt-tab^="#"] #right-tabs #material-tabs{border-radius:var(--tyt-rounded-a1) var(--tyt-rounded-a1) 0 0}ytd-watch-flexy:not([is-two-columns_]) #right-tabs #material-tabs{outline:0}#right-tabs #material-tabs a.tab-btn[tyt-tab-content]>*{pointer-events:none}#right-tabs #material-tabs a.tab-btn[tyt-tab-content]>.font-size-right{display:none;pointer-events:auto}ytd-watch-flexy #right-tabs .tab-content{border:1px solid var(--ytd-searchbox-legacy-border-color);border-radius:0 0 var(--tyt-rounded-a1) var(--tyt-rounded-a1);border-top:0;box-sizing:border-box;display:block;display:flex;flex-direction:row;overflow:hidden;padding:0;position:relative;top:0}ytd-watch-flexy:not([is-two-columns_]) #right-tabs .tab-content{height:100%}ytd-watch-flexy #right-tabs .tab-content-cld{--tab-content-padding:var(--ytd-margin-4x);box-sizing:border-box;contain:layout paint;display:block;overflow:auto;padding:var(--tab-content-padding);position:relative;width:100%}#right-tabs,.tab-content,.tab-content-cld{animation:none;transition:none}#right-tabs #emojis.ytd-commentbox{inset:auto 0 auto 0;width:auto}ytd-watch-flexy[is-two-columns_] #right-tabs .tab-content-cld{contain:size style;height:100%;position:absolute;width:100%}ytd-watch-flexy #right-tabs .tab-content-cld.tab-content-hidden{contain:size layout paint style;display:none;width:100%}@supports (color:var(--tabview-tab-btn-define )){ytd-watch-flexy #right-tabs .tab-btn{background:var(--yt-spec-general-background-a)}html{--tyt-tab-btn-flex-grow:1;--tyt-tab-btn-flex-basis:0%;--tyt-tab-bar-color-1-def:#ff4533;--tyt-tab-bar-color-2-def:var(--yt-sys-color-baseline--genai-4,var(--yt-sys-color-baseline--static-brand-red,var(--accent-color,var(--yt-brand-light-red))));--tyt-tab-bar-color-1:var(--main-color,var(--tyt-tab-bar-color-1-def));--tyt-tab-bar-color-2:var(--main-color,var(--tyt-tab-bar-color-2-def));--tyt-tab-text-primary:var(--yt-sys-color-baseline--text-primary,var(--yt-spec-text-primary));--tyt-tab-text-secondary:var(--yt-sys-color-baseline--text-secondary,var(--yt-spec-text-secondary))}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content]{--tyt-tab-btn-color:var(--tyt-tab-text-secondary);background-color:var(--ytd-searchbox-legacy-button-color);border:0;border-bottom:4px solid transparent;color:var(--tyt-tab-btn-color);cursor:pointer;display:inline-block;flex-basis:0%;flex-basis:var(--tyt-tab-btn-flex-basis);flex-grow:1;flex-grow:var(--tyt-tab-btn-flex-grow);flex-shrink:1;font-size:12px;font-weight:500;line-height:18px;overflow:hidden;padding:14px 8px 10px;position:relative;text-align:center;text-decoration:none;text-overflow:clip;text-transform:uppercase;text-transform:var(--yt-button-text-transform,inherit);transition:border .2s linear .1s;white-space:nowrap}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content]>svg{fill:var(--iron-icon-fill-color,currentcolor);stroke:var(--iron-icon-stroke-color,none);color:var(--yt-button-color,inherit);height:18px;margin-right:0;opacity:.5;padding-right:0;vertical-align:bottom}ytd-watch-flexy #right-tabs .tab-btn{--tabview-btn-txt-ml:8px}ytd-watch-flexy[tyt-comment-disabled] #right-tabs .tab-btn[tyt-tab-content="#tab-comments"]{--tabview-btn-txt-ml:0px}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content]>svg+span{margin-left:var(--tabview-btn-txt-ml)}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content] svg{pointer-events:none}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content].active{--tyt-tab-btn-color:var(--tyt-tab-text-primary);background-color:var(--ytd-searchbox-legacy-button-focus-color);border-bottom-color:var(--tyt-tab-bar-color-1);border-bottom:2px solid var(--tyt-tab-bar-color-2);font-weight:500;outline:0}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content].active svg{opacity:.9}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content]:not(.active):hover{--tyt-tab-btn-color:var(--tyt-tab-text-primary);background-color:var(--ytd-searchbox-legacy-button-hover-color)}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content]:not(.active):hover svg{opacity:.9}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content]{user-select:none!important}ytd-watch-flexy #right-tabs .tab-btn[tyt-tab-content].tab-btn-hidden{display:none}ytd-watch-flexy[tyt-comment-disabled] #right-tabs .tab-btn[tyt-tab-content="#tab-comments"],ytd-watch-flexy[tyt-comment-disabled] #right-tabs .tab-btn[tyt-tab-content="#tab-comments"]:hover{--tyt-tab-btn-color:var(--yt-sys-color-baseline--text-disabled,var(--yt-spec-text-disabled))}ytd-watch-flexy[tyt-comment-disabled] #right-tabs .tab-btn[tyt-tab-content="#tab-comments"] span#tyt-cm-count:empty{display:none}ytd-watch-flexy #right-tabs .tab-btn span#tyt-cm-count:empty:after{color:currentColor;display:inline-block;font-size:inherit;text-align:left;transform:scaleX(.8);width:4em}}@supports (color:var(--tyt-cm-count-define )){ytd-watch-flexy{--tyt-x-loading-content-letter-spacing:2px}html{--tabview-text-loading:"Loading";--tabview-text-fetching:"Fetching";--tabview-panel-loading:var(--tabview-text-loading)}html:lang(ja){--tabview-text-loading:"読み込み中";--tabview-text-fetching:"フェッチ.."}html:lang(ko){--tabview-text-loading:"로딩..";--tabview-text-fetching:"가져오기.."}html:lang(zh-Hant){--tabview-text-loading:"載入中";--tabview-text-fetching:"擷取中"}html:lang(zh-Hans){--tabview-text-loading:"加载中";--tabview-text-fetching:"抓取中"}html:lang(ru){--tabview-text-loading:"Загрузка";--tabview-text-fetching:"Получение"}ytd-watch-flexy #right-tabs .tab-btn span#tyt-cm-count:empty:after{content:var(--tabview-text-loading);letter-spacing:var(--tyt-x-loading-content-letter-spacing)}}@supports (color:var(--tabview-font-size-btn-define )){.font-size-right{align-content:space-evenly;bottom:0;display:inline-flex;flex-direction:column;justify-content:space-evenly;padding:4px 0;pointer-events:none;position:absolute;right:0;top:0;width:16px}html body ytd-watch-flexy.style-scope .font-size-btn{user-select:none!important}.font-size-btn{--tyt-font-size-btn-display:none;background-color:var(--yt-spec-badge-chip-background);box-sizing:border-box;color:var(--tyt-tab-text-secondary);cursor:pointer;display:var(--tyt-font-size-btn-display,none);font-family:Menlo,Lucida Console,Monaco,Consolas,monospace;font-weight:900;height:12px;line-height:100%;margin:0;padding:0;pointer-events:all;position:relative;transform-origin:left top;transition:background-color 90ms linear,color 90ms linear;width:12px}.font-size-btn:hover{background-color:var(--tyt-tab-text-primary);color:var(--yt-spec-general-background-a)}@supports (zoom:0.5){.tab-btn .font-size-btn{--tyt-font-size-btn-display:none}.tab-btn.active:hover .font-size-btn{--tyt-font-size-btn-display:inline-block}}}body ytd-watch-flexy:not([is-two-columns_]) #columns.ytd-watch-flexy{flex-direction:column}body ytd-watch-flexy:not([is-two-columns_]) #secondary.ytd-watch-flexy{box-sizing:border-box;display:block;width:100%}body ytd-watch-flexy:not([is-two-columns_]) #secondary.ytd-watch-flexy secondary-wrapper{contain:content;height:auto;padding-left:var(--ytd-margin-6x)}body ytd-watch-flexy:not([is-two-columns_]) #secondary.ytd-watch-flexy secondary-wrapper #right-tabs{overflow:auto}[tyt-chat="+"]{--tyt-chat-grow:1}[tyt-chat="+"] secondary-wrapper>[tyt-chat-container]{display:flex;flex-direction:column;flex-grow:var(--tyt-chat-grow);flex-shrink:0}[tyt-chat="+"] secondary-wrapper>[tyt-chat-container]>#chat{flex-grow:var(--tyt-chat-grow)}ytd-watch-flexy[is-two-columns_]:not([theater]) #columns.style-scope.ytd-watch-flexy{min-height:calc(100vh - var(--ytd-toolbar-height, 56px))}ytd-watch-flexy[is-two-columns_]:not([full-bleed-player]) ytd-live-chat-frame#chat{height:auto!important;min-height:auto!important}ytd-watch-flexy[tyt-tab^="#"]:not([is-two-columns_]):not([tyt-chat="+"]) #right-tabs{min-height:var(--ytd-watch-flexy-chat-max-height)}body ytd-watch-flexy:not([is-two-columns_]) #chat.ytd-watch-flexy{margin-top:0}body ytd-watch-flexy:not([is-two-columns_]) ytd-watch-metadata.ytd-watch-flexy{margin-bottom:0}ytd-watch-metadata.ytd-watch-flexy ytd-metadata-row-container-renderer{display:none}#tab-info [show-expand-button] #expand-sizer.ytd-text-inline-expander{visibility:initial}#tab-info #collapse.button.ytd-text-inline-expander{display:none}#tab-info #social-links.style-scope.ytd-video-description-infocards-section-renderer>#left-arrow-container.ytd-video-description-infocards-section-renderer>#left-arrow,#tab-info #social-links.style-scope.ytd-video-description-infocards-section-renderer>#right-arrow-container.ytd-video-description-infocards-section-renderer>#right-arrow{border:6px solid transparent;opacity:.65}#tab-info #social-links.style-scope.ytd-video-description-infocards-section-renderer>#left-arrow-container.ytd-video-description-infocards-section-renderer>#left-arrow:hover,#tab-info #social-links.style-scope.ytd-video-description-infocards-section-renderer>#right-arrow-container.ytd-video-description-infocards-section-renderer>#right-arrow:hover{opacity:1}#tab-info #social-links.style-scope.ytd-video-description-infocards-section-renderer>div#left-arrow-container:before{background:transparent;content:"";display:block;height:40px;left:-20px;position:absolute;top:0;width:40px;z-index:-1}#tab-info #social-links.style-scope.ytd-video-description-infocards-section-renderer>div#right-arrow-container:before{background:transparent;content:"";display:block;height:40px;position:absolute;right:-20px;top:0;width:40px;z-index:-1}body ytd-watch-flexy[is-two-columns_][tyt-egm-panel_] #columns.style-scope.ytd-watch-flexy #panels.style-scope.ytd-watch-flexy{display:flex;flex-direction:column;flex-grow:1;flex-shrink:0}body ytd-watch-flexy[is-two-columns_][tyt-egm-panel_] #columns.style-scope.ytd-watch-flexy #panels.style-scope.ytd-watch-flexy ytd-engagement-panel-section-list-renderer[target-id][visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED]{display:flex;flex-direction:column;flex-grow:1;flex-shrink:0;height:0;max-height:none;min-height:auto}secondary-wrapper [visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED] #body.ytd-transcript-renderer:not(:empty),secondary-wrapper [visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED] #content.ytd-transcript-renderer:not(:empty),secondary-wrapper [visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED] ytd-transcript-renderer:not(:empty){flex-grow:1;height:auto;max-height:none;min-height:auto}secondary-wrapper #content.ytd-engagement-panel-section-list-renderer{position:relative}secondary-wrapper #content.ytd-engagement-panel-section-list-renderer>[panel-target-id]:only-child{contain:style size}secondary-wrapper #content.ytd-engagement-panel-section-list-renderer ytd-transcript-segment-list-renderer.ytd-transcript-search-panel-renderer{contain:strict;flex-grow:1}secondary-wrapper #content.ytd-engagement-panel-section-list-renderer ytd-transcript-segment-renderer.style-scope.ytd-transcript-segment-list-renderer,secondary-wrapper #content.ytd-engagement-panel-section-list-renderer ytd-transcript-segment-renderer.style-scope.ytd-transcript-segment-list-renderer>.segment{contain:layout paint style}body ytd-watch-flexy[theater] #secondary.ytd-watch-flexy{margin-top:var(--ytd-margin-3x);padding-top:0}body ytd-watch-flexy[theater] secondary-wrapper{margin-top:0;padding-top:0}body ytd-watch-flexy[theater] #chat.ytd-watch-flexy{margin-bottom:var(--ytd-margin-2x)}#tab-comments ytd-comments#comments [field-of-cm-count]{margin-top:0}#tab-info>ytd-expandable-video-description-body-renderer{margin-bottom:var(--ytd-margin-3x)}#tab-info [class]:last-child{margin-bottom:0;padding-bottom:0}#tab-info ytd-rich-metadata-row-renderer ytd-rich-metadata-renderer{max-width:none}ytd-watch-flexy[is-two-columns_] secondary-wrapper #chat.ytd-watch-flexy{margin-bottom:var(--ytd-margin-3x)}ytd-watch-flexy[tyt-tab] tp-yt-paper-tooltip{contain:content;white-space:nowrap}ytd-watch-info-text tp-yt-paper-tooltip.style-scope.ytd-watch-info-text{margin-bottom:-300px;margin-top:-96px}[hide-default-text-inline-expander] #bottom-row #description.ytd-watch-metadata{font-size:1.2rem;line-height:1.8rem}[hide-default-text-inline-expander] #bottom-row #description.ytd-watch-metadata yt-animated-rolling-number{font-size:inherit}[hide-default-text-inline-expander] #bottom-row #description.ytd-watch-metadata #info-container.style-scope.ytd-watch-info-text{align-items:center}ytd-watch-flexy[hide-default-text-inline-expander]{--tyt-bottom-watch-metadata-margin:6px}[hide-default-text-inline-expander] #bottom-row #description.ytd-watch-metadata>#description-inner.ytd-watch-metadata{margin:6px 12px}[hide-default-text-inline-expander] ytd-watch-metadata[title-headline-xs] h1.ytd-watch-metadata{font-size:1.8rem}ytd-watch-flexy[is-two-columns_][hide-default-text-inline-expander] #below.style-scope.ytd-watch-flexy ytd-merch-shelf-renderer{border:0;margin:0;padding:0}ytd-watch-flexy[is-two-columns_][hide-default-text-inline-expander] #below.style-scope.ytd-watch-flexy ytd-watch-metadata.ytd-watch-flexy{margin-bottom:6px}#tab-info yt-video-attribute-view-model .yt-video-attribute-view-model--horizontal .yt-video-attribute-view-model__link-container .yt-video-attribute-view-model__hero-section{flex-shrink:0}#tab-info yt-video-attribute-view-model .yt-video-attribute-view-model__overflow-menu{background:var(--yt-emoji-picker-category-background-color);border-radius:99px}#tab-info yt-video-attribute-view-model .yt-video-attribute-view-model--image-square.yt-video-attribute-view-model--image-large .yt-video-attribute-view-model__hero-section{max-height:128px}#tab-info yt-video-attribute-view-model .yt-video-attribute-view-model--image-large .yt-video-attribute-view-model__hero-section{max-width:128px}#tab-info ytd-reel-shelf-renderer #items.yt-horizontal-list-renderer ytd-reel-item-renderer.yt-horizontal-list-renderer{max-width:142px}ytd-watch-info-text#ytd-watch-info-text.style-scope.ytd-watch-metadata #date-text.style-scope.ytd-watch-info-text,ytd-watch-info-text#ytd-watch-info-text.style-scope.ytd-watch-metadata #view-count.style-scope.ytd-watch-info-text{align-items:center}ytd-watch-info-text:not([detailed]) #info.ytd-watch-info-text a.yt-simple-endpoint.yt-formatted-string{pointer-events:none}body ytd-app>ytd-popup-container>tp-yt-iron-dropdown>#contentWrapper>[slot=dropdown-content]{backdrop-filter:none}#tab-info [tyt-clone-refresh-count]{overflow:visible!important}#tab-info #items.ytd-horizontal-card-list-renderer yt-video-attribute-view-model.ytd-horizontal-card-list-renderer{contain:layout}#tab-info #thumbnail-container.ytd-structured-description-channel-lockup-renderer,#tab-info ytd-media-lockup-renderer[is-compact] #thumbnail-container.ytd-media-lockup-renderer{flex-shrink:0}secondary-wrapper ytd-donation-unavailable-renderer{--ytd-margin-6x:var(--ytd-margin-2x);--ytd-margin-5x:var(--ytd-margin-2x);--ytd-margin-4x:var(--ytd-margin-2x);--ytd-margin-3x:var(--ytd-margin-2x)}[tyt-no-less-btn] #less{display:none}.tyt-metadata-hover-resized #analytics-button,.tyt-metadata-hover-resized #purchase-button,.tyt-metadata-hover-resized #sponsor-button,.tyt-metadata-hover-resized #subscribe-button{display:none!important}.tyt-metadata-hover #upload-info{flex-basis:100vw;flex-shrink:0;max-width:max-content;min-width:max-content}#tab-info ytd-structured-description-playlist-lockup-renderer[collections] #playlist-thumbnail.style-scope.ytd-structured-description-playlist-lockup-renderer{max-width:100%}#tab-info ytd-structured-description-playlist-lockup-renderer[collections] #lockup-container.ytd-structured-description-playlist-lockup-renderer{padding:1px}#tab-info ytd-structured-description-playlist-lockup-renderer[collections] #thumbnail.ytd-structured-description-playlist-lockup-renderer{outline:1px solid hsla(0,0%,50%,.5)}ytd-live-chat-frame#chat[collapsed] ytd-message-renderer~#show-hide-button.ytd-live-chat-frame>ytd-toggle-button-renderer.ytd-live-chat-frame{padding:0}.tyt-info-invisible{display:none}[tyt-playlist-expanded] secondary-wrapper>ytd-playlist-panel-renderer#playlist{flex-grow:1;flex-shrink:1;max-height:unset!important;overflow:auto}[tyt-playlist-expanded] secondary-wrapper>ytd-playlist-panel-renderer#playlist>#container{max-height:unset!important}secondary-wrapper ytd-playlist-panel-renderer{--ytd-margin-6x:var(--ytd-margin-3x)}ytd-watch-flexy[theater] ytd-playlist-panel-renderer[collapsible][collapsed] .header.ytd-playlist-panel-renderer{padding:6px 8px}ytd-watch-flexy[theater] #playlist.ytd-watch-flexy{margin-bottom:var(--ytd-margin-2x)}ytd-watch-flexy[theater] #right-tabs .tab-btn[tyt-tab-content]{border-bottom:0 solid transparent;padding:8px 4px 6px}ytd-watch-flexy{--tyt-bottom-watch-metadata-margin:12px}ytd-watch-flexy[rounded-info-panel],ytd-watch-flexy[rounded-player-large]{--tyt-rounded-a1:12px}#bottom-row.style-scope.ytd-watch-metadata .item.ytd-watch-metadata{margin-right:var(--tyt-bottom-watch-metadata-margin,12px);margin-top:var(--tyt-bottom-watch-metadata-margin,12px)}#cinematics{contain:layout style size}body[data-ytlstm-theater-mode] #secondary-inner[class]>secondary-wrapper[class]:not(#chat-container):not(#chat){display:flex!important}body[data-ytlstm-theater-mode] secondary-wrapper{all:unset;height:100vh}body[data-ytlstm-theater-mode] #right-tabs{display:none}body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] [tyt-chat="+"]{--tyt-chat-grow:unset}body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] #chat-container.style-scope,body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] #columns.style-scope.ytd-watch-flexy,body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] #secondary-inner.style-scope.ytd-watch-flexy,body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] #secondary.style-scope.ytd-watch-flexy,body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] [tyt-chat-container].style-scope,body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] secondary-wrapper{pointer-events:none}body[data-ytlstm-theater-mode] [data-ytlstm-chat-over-video] #chat[class]{pointer-events:auto}@supports (color:var(--tyt-fix-20251124 )){#below ytd-watch-metadata .ytTextCarouselItemViewModelImageType{height:16px;width:16px}#below ytd-watch-metadata yt-text-carousel-item-view-model{column-gap:6px}#below ytd-watch-metadata ytd-watch-info-text#ytd-watch-info-text{font-size:inherit;line-height:inherit}}[tyt-tab] #right-tabs #material-tabs,[tyt-tab^="#"] #right-tabs #material-tabs{border-radius:12px 12px 0 0!important}ytd-watch-flexy #right-tabs .tab-content{border-radius:0 0 12px 12px!important}ytd-watch-flexy[is-two-columns_] #right-tabs .tab-content-cld{scrollbar-color:rgba(0,0,0,.25) transparent;scrollbar-width:thin}ytd-watch-flexy[is-two-columns_] #right-tabs .tab-content-cld::-webkit-scrollbar{width:4px}ytd-watch-flexy[is-two-columns_] #right-tabs .tab-content-cld::-webkit-scrollbar-thumb{background-color:rgba(0,0,0,.25);border-radius:4px}ytd-watch-flexy[is-two-columns_] #right-tabs .tab-content-cld::-webkit-scrollbar-track{background:transparent}\n';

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
