export const playerSelector = '#movie_player, .html5-video-player';
export const ads = '.ad-showing, .ad-interrupting';
export const excluded = '[hidden], [aria-hidden=true], ytd-miniplayer, ytd-video-preview, ytd-inline-preview-player-renderer, .ytp-player-minimized';

export function readRoute() {
  const { pathname, search } = location;
  const [, kind, slug] = /^\/(live|clip|shorts)\/([^/]+)/.exec(pathname) || [];
  if (pathname === '/watch') {
    const id = new URLSearchParams(search).get('v');
    if (id) return { kind: 'watch', id, key: 'watch/' + id };
  }
  if (kind) return { kind, id: kind === 'live' ? slug : null, key: kind + '/' + slug };
  return { kind: pathname === '/' ? 'home' : 'other', key: pathname };
}

export function rendered(node) {
  return node.checkVisibility ? node.checkVisibility({ visibilityProperty: true }) :
    node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
}

export function findWatchPage(id) {
  for (const owner of document.getElementsByTagName('ytd-watch-flexy'))
    if (owner.getAttribute('video-id') === id && !owner.closest(excluded)) return owner;
}

function matchesContent(host, id) {
  const owner = host.closest('ytd-watch-flexy');
  if (!owner && !host.closest('#player-container-outer, #player-full-bleed-container')) return false;
  if (!id) return true;
  const content = owner?.getAttribute('video-id') || host.getAttribute('video-id');
  if (content) return content === id;
  try {
    const native = host.getVideoData?.()?.video_id;
    if (native) return native === id;
  } catch {}
  return !owner || (!owner.hasAttribute('video-id') && document.getElementsByTagName('ytd-watch-flexy').length === 1);
}

function mainVideo(host) {
  let first;
  for (const video of host.getElementsByTagName('video')) {
    if (video.closest(playerSelector) !== host || video.closest(excluded) || !rendered(video)) continue;
    if (video.classList.contains('html5-main-video')) return video;
    first ||= video;
  }
  return first;
}

export function resolvePlayer(route) {
  const candidates = [];
  for (const host of document.querySelectorAll(playerSelector)) {
    if (host.parentElement?.closest(playerSelector) || host.closest(excluded) ||
        !matchesContent(host, route.id) || !rendered(host)) continue;
    const owner = host.closest('ytd-watch-flexy');
    const video = mainVideo(host);
    candidates.push({ host, video, owner });
  }
  if (candidates.length <= 1) return candidates[0] || {};
  const active = candidates.filter(item => item.video);
  if (active.length === 1) return active[0];
  const selected = active.filter(({ owner }) => owner?.matches('.iron-selected, [active], [aria-current=page]'));
  if (selected.length === 1) return selected[0];
  const theater = active.filter(({ host, owner }) =>
    owner?.matches('[theater], [full-bleed-player]') && host.closest('#player-full-bleed-container'));
  if (theater.length === 1) return theater[0];
  const playing = active.filter(({ video }) => !video.paused && !video.ended && video.readyState >= 2);
  return playing.length === 1 ? playing[0] : {};
}

export function findControls(host) {
  if (!host) return;
  let first;
  for (const item of host.getElementsByClassName('ytp-right-controls')) {
    if (item.closest(playerSelector) !== host || item.closest('[hidden]')) continue;
    if (rendered(item)) return item;
    first ||= item;
  }
  return first;
}
