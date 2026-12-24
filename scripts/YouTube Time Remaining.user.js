// ==UserScript==
// @name         YouTube Time Remaining
// @namespace    adish.scriptnest.time-remaining
// @version      1.0.1
// @description  Adds / -m:ss to YouTube's time chip, adjusted for actual playback speed.
// @author       Adish08
// @homepageURL  https://github.com/Adish08/ScriptNest
// @supportURL   https://github.com/Adish08/ScriptNest/issues
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Time%20Remaining.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Time%20Remaining.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTYiIGZpbGw9IiNGRjAwMDAiLz48cGF0aCBkPSJNMjAgMTQuNVYyMUMyMCAyNi4yIDI2IDI5LjUgMjkuMiAzMkMyNiAzNC41IDIwIDM3LjggMjAgNDNWNDkuNUg0NFY0M0M0NCAzNy44IDM4IDM0LjUgMzQuOCAzMkMzOCAyOS41IDQ0IDI2LjIgNDQgMjFWMTQuNVoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMjMuOCAxNS41VjIwLjhDMjMuOCAyNC40IDI4LjQgMjcuMiAzMiAyOS42QzM1LjYgMjcuMiA0MC4yIDI0LjQgNDAuMiAyMC44VjE1LjVaIiBmaWxsPSIjRkYwMDAwIi8+PHJlY3QgeD0iMTYiIHk9IjExIiB3aWR0aD0iMzIiIGhlaWdodD0iNC41IiByeD0iMi4yNSIgZmlsbD0iI0ZGRkZGRiIvPjxyZWN0IHg9IjE2IiB5PSI0OC41IiB3aWR0aD0iMzIiIGhlaWdodD0iNC41IiByeD0iMi4yNSIgZmlsbD0iI0ZGRkZGRiIvPjwvc3ZnPg==
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @match        https://youtube.com/*
// @match        https://www.youtube-nocookie.com/embed/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const key = 'data-sn-remaining';
  const styleId = 'sn-youtube-remaining-style';
  if (document.getElementById(styleId)) return;

  // Keep native text, tap targets and YouTube's own rendering intact.
  // The suffix takes up space inside the chip and inherits its font and colour.
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    [data-sn-remaining] {
      white-space: nowrap !important;
      min-width: max-content;
    }
    [data-sn-remaining]::after {
      content: attr(data-sn-remaining) !important;
      display: inline-block;
      flex: none;
      margin-inline-start: .3em;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: inherit;
      white-space: pre;
      direction: ltr;
      unicode-bidi: isolate;
      pointer-events: none;
    }
  `;
  (document.head || document.documentElement).append(style);

  const mobile = location.hostname === 'm.youtube.com';
  const playerSelector = mobile
    ? '#movie_player, .html5-video-player, #player-container-id, #player'
    : '#movie_player, .html5-video-player';
  const mobilePill = '.ytwPlayerTimeDisplayPill';
  const desktopTime = '.ytp-time-duration';
  let video, player, chip, lastSeconds, nextLookup = 0, pending = 0;

  function findChip() {
    // On mobile, the controls can live outside #movie_player.
    if (mobile) {
      const overlay = document.getElementById('player-control-overlay') ||
        document.querySelector('ytm-player-control-overlay-renderer, .player-control-overlay');
      const root = overlay || document;
      const pill = root.querySelector(mobilePill) ||
        root.querySelector('player-time-display, .ytwPlayerTimeDisplayHost') ||
        overlay?.querySelector('.player-controls-bottom-left .time-display, .time-second');
      if (pill) return pill;
    }
    return player.querySelector(desktopTime) ||
      player.querySelector('.ytp-time-contents') ||
      player.querySelector(mobilePill);
  }

  const two = n => String(n).padStart(2, '0');
  function format(seconds) {
    const minutes = Math.floor(seconds / 60);
    const prefix = minutes >= 60 ? Math.floor(minutes / 60) + ':' + two(minutes % 60) : minutes;
    return prefix + ':' + two(seconds % 60);
  }

  function clear() {
    if (lastSeconds !== undefined) chip?.removeAttribute(key);
    lastSeconds = undefined;
  }

  function render() {
    if (!video || document.hidden) return;
    const duration = video.duration;
    const rate = video.playbackRate;
    const left = duration - video.currentTime;
    const remaining = left / rate;
    if (readState() || !(duration > 0 && rate > 0) || !Number.isFinite(remaining)) {
      clear();
      return;
    }

    if (!chip?.isConnected) {
      // Don't query the entire page on every tick if the controls aren't mounted.
      const now = performance.now();
      if (now < nextLookup) return;
      nextLookup = now + 1000;
      clear();
      chip = findChip();
      if (!chip) return;
    }

    // Use unrounded media times. Reserve zero for the end of the video.
    const seconds = video.ended || left <= 0 ? 0 : Math.max(1, Math.floor(remaining));
    if (seconds === lastSeconds) return;
    chip.setAttribute(key, '/ -' + format(seconds));
    lastSeconds = seconds;
  }

  // True only while the stream is on air. Replays of past streams return false.
  function isLive() {
    try {
      if (player.getVideoData?.()?.isLive) return true;
      if (player.getPlayerResponse?.()?.videoDetails?.isLive) return true;
    } catch {
      // Player API not ready yet; use the page markers below.
    }
    return !!player.querySelector('.ytp-time-display.ytp-live');
  }

  // Ads and live streams can report finite durations, so check them explicitly.
  function readState() {
    return player.matches('.ad-showing, .ad-interrupting, .ytp-live, .ytp-live-dvr') || isLive();
  }
  // Observe one player's class only.
  const states = new MutationObserver(() => render());
  function connect() {
    if (document.hidden) return;
    const root = document.getElementById('movie_player') ||
      document.querySelector('.html5-video-player') ||
      (mobile && (document.getElementById('player-container-id') || document.getElementById('player'))) || null;
    const current = root?.querySelector('video.html5-main-video') || root?.querySelector('video');
    const target = current ? root : null;
    if (player !== target || video !== current) {
      states.disconnect();
      clear();
      player = target;
      video = current;
      chip = null;
      if (player) states.observe(player, { attributes: true, attributeFilter: ['class'] });
    }
    if (!video) return;
    const updated = findChip();
    if (chip !== updated) {
      clear();
      chip = updated;
    }
    nextLookup = performance.now() + 1000;
    render();
  }

  // Coalesce navigation, control rebuilds and orientation changes into one pass.
  function schedule() {
    if (pending || document.hidden) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      connect();
    });
  }

  function onMedia(event) {
    if (document.hidden || event.target.localName !== 'video') return;
    if (event.target !== video) {
      if (event.type === 'timeupdate' && video?.isConnected) return;
      if (event.target.closest(playerSelector)) schedule();
      return;
    }
    if (event.type === 'emptied') {
      clear();
      return;
    }
    if (event.type === 'loadedmetadata' || event.type === 'playing') schedule();
    render();
  }

  // Capture non-bubbling media events. No interval, frame loop or network calls.
  for (const type of ['timeupdate', 'loadedmetadata', 'durationchange', 'ratechange',
                      'seeking', 'seeked', 'playing', 'pause', 'ended', 'emptied']) {
    document.addEventListener(type, onMedia, true);
  }
  for (const type of ['yt-navigate-finish', 'yt-page-data-updated', 'yt-player-updated',
                      'fullscreenchange', 'webkitfullscreenchange', 'visibilitychange']) {
    document.addEventListener(type, schedule, true);
  }
  window.addEventListener('pageshow', schedule);
  window.addEventListener('resize', schedule, { passive: true });
  // A tap can create a fresh control overlay even while playback is paused.
  document.addEventListener('click', event => {
    if (mobile || !chip?.isConnected) {
      if (event.target.closest?.('#player, #movie_player, #player-container-id, #player-control-overlay, ytm-player-control-overlay-renderer, .html5-video-player')) schedule();
    }
  }, true);
  // Recheck once after an initially delayed mobile overlay or desktop control bar.
  window.addEventListener('load', schedule, { once: true });
  connect();
})();
