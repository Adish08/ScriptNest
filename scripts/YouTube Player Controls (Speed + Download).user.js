// ==UserScript==
// @name         YouTube Player Controls (Speed + Download)
// @namespace    https://github.com/adish08/scriptnest/youtube-player-controls
// @version      1.0.2
// @description  Unified playback speed control and one-click MP3/MP4 downloader on mobile and desktop YouTube.
// @author       Adish08
// @license      MIT
// @homepageURL  https://github.com/Adish08/ScriptNest
// @supportURL   https://github.com/Adish08/ScriptNest/issues
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Player%20Controls%20%28Speed%20%2B%20Download%29.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Player%20Controls%20%28Speed%20%2B%20Download%29.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGNsaXBQYXRoIGlkPSJzIj48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNiIvPjwvY2xpcFBhdGg+PGcgY2xpcC1wYXRoPSJ1cmwoI3MpIj48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIGZpbGw9IiMxODE4MWIiLz48cGF0aCBkPSJNMCAwaDY0TDAgNjRaIiBmaWxsPSIjZmYwMDMzIi8+PHBhdGggZD0iTTEzIDE1bDEyIDgtMTIgOFoiIGZpbGw9IiNmZmYiLz48cGF0aCBkPSJNNDQgMzF2MTZtLTYtNiA2IDYgNi02IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iNC44IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L2c+PC9zdmc+
// @match        https://m.youtube.com/*
// @match        https://www.youtube.com/*
// @match        https://cnvmp3.dev/*
// @match        https://www.cnvmp3.dev/*
// @match        https://downr.org/*
// @match        https://www.downr.org/*
// @run-at       document-idle
// @noframes
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_openInTab
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(() => {
  'use strict';
  if (document.documentElement.hasAttribute('data-sn-player-controls')) return;
  document.documentElement.dataset.snPlayerControls = '1';

  // ---- Shared utilities ----
  const rect = el => el.getBoundingClientRect();
  const isBoxVisible = (el, r = rect(el)) =>
    r.width && r.height && r.right > 0 && r.left < innerWidth &&
    r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  const mode = () => /^\/shorts\//.test(location.pathname) ? 'shorts' :
    /^\/(watch\/?$|live\/)/.test(location.pathname) ? 'watch' : '';

  function icon(path, size = 24, weight = 1.8) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const p = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'pointer-events:none;display:block;flex:none;fill:none;stroke:currentColor;stroke-width:' +
      weight + ';stroke-linecap:round;stroke-linejoin:round;width:' + size + 'px;height:' + size + 'px';
    p.setAttribute('d', path);
    svg.append(p);
    return svg;
  }

  function gmGet(key, fallback) {
    try { return typeof GM_getValue === 'function' ? GM_getValue(key, fallback) : fallback; }
    catch { return fallback; }
  }
  function gmSet(key, value) {
    try { if (typeof GM_setValue === 'function') GM_setValue(key, value); } catch {}
  }

  // ---- Converter site handoff (exits early on cnvmp3.dev / downr.org) ----
  const services = { cnvmp3: 'cnvmp3.dev', downr: 'downr.org' };
  const serviceNames = { cnvmp3: 'CnvMP3', downr: 'Downr' };
  const hostName = location.hostname.replace(/^www\./, '');
  const activeService = Object.keys(services).find(k => services[k] === hostName);
  if (activeService) {
    handleJob(activeService);
    return;
  }

  async function handleJob(id) {
    if (!location.hash.startsWith('#ydh=')) return;
    let job;
    try {
      job = JSON.parse(decodeURIComponent(location.hash.slice(5)));
      history.replaceState(history.state, '', location.pathname + location.search);
    } catch { return; }
    if (job?.id !== id || !['audio', 'video'].includes(job.kind) ||
        !Number.isFinite(job.ts) || Math.abs(Date.now() - job.ts) > 120000 ||
        !/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(job.url)) return;

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const setValue = (el, val) => {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val);
      for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true }));
    };
    const toast = (() => {
      let el;
      return (msg, ttl = 0) => {
        if (!el) {
          el = document.createElement('div');
          el.setAttribute('role', 'status');
          el.style.cssText = 'position:fixed;z-index:2147483647;bottom:20px;left:50%;transform:translateX(-50%);' +
            'font:500 13px/1.3 system-ui,-apple-system,sans-serif;color:#fff;background:rgba(24,24,28,.94);' +
            'border:1px solid rgba(255,255,255,.14);padding:10px 16px;border-radius:999px;pointer-events:none;' +
            'box-shadow:0 8px 28px rgba(0,0,0,.4);white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis';
          document.body.append(el);
        }
        el.textContent = msg;
        clearTimeout(el._t);
        if (ttl) el._t = setTimeout(() => { el.remove(); el = null; }, ttl);
      };
    })();
    const waitFor = async (finder, tries = 60, interval = 250) => {
      for (let i = 0; i < tries; i++) {
        const found = finder();
        if (found) return found;
        await sleep(interval);
      }
      return null;
    };

    if (id === 'downr') {
      const input = await waitFor(() =>
        all('input[placeholder*="Paste URL" i],input[type=url],input[type=text]')
          .find(el => !el.disabled && !el.readOnly && isBoxVisible(el)));
      if (!input || (input.value && input.value !== job.url)) return;
      setValue(input, job.url);
      const submit = await waitFor(() =>
        all('button,[role=button]').find(b => isBoxVisible(b) && !b.disabled && /^download$/i.test((b.textContent || '').trim())), 20, 200);
      if (submit) {
        submit.click();
        toast('Submitted to Downr', 2600);
      }
      return;
    }

    // cnvmp3.dev (/v55): #video-url + custom ARIA listbox dropdowns + button.convert-button
    const input = await waitFor(() =>
      document.getElementById('video-url') ||
      document.querySelector('form.fields input[inputmode="url"], form.fields input[type="text"]'));
    if (!input || (input.value && input.value !== job.url)) return;

    const form = input.closest('form.fields') || input.closest('form') || document;
    const findSelectButtons = () => all('button.select-button[aria-haspopup="listbox"]', form).filter(el => isBoxVisible(el));
    const pickListboxOption = async (trigger, patterns) => {
      if (!trigger) return { ok: false, label: '' };
      const current = trigger.textContent.trim();
      if (patterns[0].test(current)) return { ok: true, label: current };

      const labelId = (trigger.getAttribute('aria-labelledby') || '').trim().split(/\s+/)[0];
      trigger.click();
      const menu = await waitFor(() => {
        if (labelId) {
          const keyed = document.querySelector(`div.select-menu[role="listbox"][aria-labelledby="${labelId}"]`);
          if (keyed && isBoxVisible(keyed)) return keyed;
        }
        return all('div.select-menu[role="listbox"], [role="listbox"]').find(el => isBoxVisible(el));
      }, 16, 100);
      if (!menu) return { ok: false, label: current };

      const options = all('button[role="option"], [role="option"]', menu).filter(el => isBoxVisible(el));
      let chosen = null;
      for (const re of patterns) {
        chosen = options.find(o => re.test(o.textContent.trim()));
        if (chosen) break;
      }
      if (chosen) {
        const chosenLabel = chosen.textContent.trim();
        chosen.click();
        await sleep(180);
        return { ok: true, label: chosenLabel };
      }
      if (trigger.getAttribute('aria-expanded') === 'true') trigger.click();
      await sleep(100);
      return { ok: false, label: current };
    };

    await waitFor(() => findSelectButtons().length >= 1, 20, 150);

    setValue(input, job.url);
    await sleep(150);

    const formatBtn =
      form.querySelector('button.select-button[aria-labelledby~="format-label"]') ||
      findSelectButtons().find(b => /^(mp3|mp4)$/i.test(b.textContent.trim()));

    const fmtPatterns = job.kind === 'audio'
      ? [/^mp3$/i, /\bmp3\b/i, /\baudio\b/i]
      : [/^mp4$/i, /\bmp4\b/i, /\bvideo\b/i];
    const fmtResult = await pickListboxOption(formatBtn, fmtPatterns);

    await sleep(220);

    const qualityBtn =
      form.querySelector('button.select-button[aria-labelledby~="bitrate-label"]') ||
      findSelectButtons().find(b => b !== formatBtn);

    const qualPatterns = job.kind === 'audio'
      ? [/^320\s*kb\/s$/i, /320/i, /256/i, /192/i, /128/i]
      : [/^1080p$/i, /\b1080p\b/i, /^720p$/i, /\b720p\b/i, /^480p$/i, /\b480p\b/i, /^360p$/i, /\b360p\b/i];
    const qualResult = await pickListboxOption(qualityBtn, qualPatterns);

    await sleep(200);
    if (input.value !== job.url) return;

    const currentFmt = formatBtn ? formatBtn.textContent.trim() : fmtResult.label;
    const expectedFmt = job.kind === 'audio' ? /mp3|audio/i : /mp4|video/i;
    if (formatBtn && !expectedFmt.test(currentFmt)) {
      toast(`Could not switch format to ${job.kind === 'audio' ? 'MP3' : 'MP4'} — please select manually`, 4200);
      return;
    }

    const submit =
      form.querySelector('button.convert-button[type="submit"], button.convert-button') ||
      all('button[type="submit"]', form).find(b => isBoxVisible(b) && !b.disabled);
    if (submit && !submit.disabled && isBoxVisible(submit)) {
      const qualText = qualResult.ok && qualResult.label ? ' · ' + qualResult.label : '';
      toast(`Converting ${currentFmt || (job.kind === 'audio' ? 'MP3' : 'MP4')}${qualText}…`, 3200);
      submit.click();
    }
  }

  // ---- Feature toggles & shared state (persists existing Speed/Downloader keys) ----
  let speedEnabled = gmGet('sn_pc_speed', true) !== false;
  let downloadEnabled = gmGet('sn_pc_download', true) !== false;
  let provider = gmGet('ydh_service_v2') === 'downr' ? 'downr' : 'cnvmp3';

  function styleControl(control, order) {
    control.type = 'button';
    control.dataset.snControl = String(order);
    control.style.cssText = 'all:initial;box-sizing:border-box;display:inline-flex;vertical-align:middle;' +
      'align-items:center;justify-content:center;flex:none;cursor:pointer;pointer-events:auto;' +
      'font:600 14px/1 Roboto,Arial,sans-serif;color:white;text-shadow:0 1px 3px #0009;' +
      'user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation;' +
      '-webkit-tap-highlight-color:transparent;order:' + order;
    for (const name of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'dblclick', 'click']) {
      control.addEventListener(name, e => e.stopPropagation());
    }
    control.onfocus = () => control.style.outline = control.matches(':focus-visible') ? '2px solid white' : '';
    control.onblur = () => control.style.outline = '';
    return control;
  }

  // ---- Speed control ----
  const speedLists = { watch: [1, 1.5, 1.75, 2, 2.25, 2.5], shorts: [1, 1.5, 1.75, 2] };
  const rates = {};
  const previousRate = { watch: 1, shorts: 1 };
  for (const key of Object.keys(speedLists)) {
    rates[key] = 1;
    try {
      const value = Number(localStorage.getItem('ytspd_speed_' + key) ?? localStorage.getItem('ytspd_speed'));
      if (value >= 0.25 && value <= 16) rates[key] = value;
    } catch {}
  }

  let currentVideo, identity, appliedRate, nativeRateTimer;
  function activeVideo() {
    const score = (v, r) =>
      (Math.min(innerWidth, r.right) - Math.max(0, r.left)) *
      (Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) * (v.paused ? 1 : 2);
    let best = null, bestScore = -1;
    for (const v of all('video')) {
      if (v.closest('.ad-showing,.ad-interrupting,ytd-thumbnail,ytm-video-with-context-renderer')) continue;
      const r = rect(v);
      if (!isBoxVisible(v, r)) continue;
      const s = score(v, r);
      if (s > bestScore) { best = v; bestScore = s; }
    }
    return best;
  }

  function applyRate() {
    if (!speedEnabled || !currentVideo || !mode()) return;
    appliedRate = rates[mode()];
    try { if (currentVideo.playbackRate !== appliedRate) currentVideo.playbackRate = appliedRate; } catch {}
  }

  function rememberRate(key, value) {
    if (rates[key] !== 2) previousRate[key] = rates[key];
    rates[key] = value;
    try { localStorage.setItem('ytspd_speed_' + key, String(value)); } catch {}
    paintSpeed();
  }

  function chooseRate(key, value) {
    if (!speedEnabled || mode() !== key) return;
    clearTimeout(nativeRateTimer);
    rememberRate(key, value);
    currentVideo = activeVideo();
    applyRate();
  }

  // Respect changes through YouTube's own speed menu. Ignore short-lived rate changes.
  document.addEventListener('ratechange', e => {
    if (!speedEnabled || e.target !== currentVideo) return;
    clearTimeout(nativeRateTimer);
    const key = mode(), v = currentVideo;
    if (key && v.playbackRate !== appliedRate) {
      nativeRateTimer = setTimeout(() => {
        if (speedEnabled && v === currentVideo && key === mode() && v.playbackRate !== appliedRate && v.playbackRate > 0) {
          appliedRate = v.playbackRate;
          rememberRate(key, appliedRate);
        }
      }, 850);
    }
  }, true);

  function makeSpeedButton(key) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = 'Tap to cycle · Double-tap for 2× · Hold to reset';
    if (key === 'shorts') {
      b.dataset.snShorts = '1';
      const gauge = icon('M4 19a10 10 0 1 1 16 0M5 13h1M12 6v1M18 13h1', 26);
      const needle = document.createElementNS(gauge.namespaceURI, 'path');
      needle.setAttribute('d', 'M12 14V8.5');
      needle.style.cssText = 'transform-origin:12px 14px;transition:transform .18s';
      gauge.append(needle);
      b.append(gauge);
      b.style.cssText = 'all:initial;display:flex;align-items:center;justify-content:center;flex-direction:column;' +
        'color:white;font:600 12px/16px Roboto,Arial;min-width:48px;height:48px;margin:0 auto 10px;' +
        'cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none';
    }
    b.append(document.createElement('span'));
    let hold, tap, start, fired;
    const cycle = () => {
      const list = speedLists[key];
      chooseRate(key, list.find(v => v > rates[key]) || 1);
    };
    const cancel = () => {
      clearTimeout(hold);
      start = null;
      b.style.opacity = '';
    };
    b.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.stopPropagation();
      start = e;
      fired = false;
      b.style.opacity = '.65';
      try { b.setPointerCapture(e.pointerId); } catch {}
      hold = setTimeout(() => {
        fired = true;
        clearTimeout(tap);
        tap = null;
        chooseRate(key, 1);
        navigator.vibrate?.(24);
      }, 400);
    };
    b.onpointermove = e => {
      if (start && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 14) cancel();
    };
    b.onpointercancel = cancel;
    b.onpointerup = e => {
      e.stopPropagation();
      if (!start || e.pointerId !== start.pointerId) return;
      cancel();
      if (fired) return;
      if (tap) {
        clearTimeout(tap);
        tap = null;
        chooseRate(key, rates[key] === 2 ? previousRate[key] : 2);
      } else {
        tap = setTimeout(() => { tap = null; cycle(); }, 250);
      }
    };
    b.onclick = e => { e.stopPropagation(); if (!e.detail && !e.pointerType) cycle(); };
    b.oncontextmenu = e => e.preventDefault();
    for (const t of ['touchstart', 'touchend', 'dblclick']) b.addEventListener(t, e => e.stopPropagation());
    return b;
  }

  const speedWatchBtn = styleControl(makeSpeedButton('watch'), 1);
  const speedShortsBtn = makeSpeedButton('shorts');

  function paintSpeed() {
    for (const [key, b] of [['watch', speedWatchBtn], ['shorts', speedShortsBtn]]) {
      const label = rates[key] + 'x';
      if (b.lastChild.textContent === label) continue;
      b.lastChild.textContent = label;
      b.setAttribute('aria-label', 'Playback speed ' + label + '. ' + b.title);
      if (key === 'shorts') {
        b.firstChild.lastChild.style.transform =
          'rotate(' + Math.max(-110, Math.min(110, (rates[key] - 1.5) * 220)) + 'deg)';
      }
    }
  }
  paintSpeed();

  function refreshSpeed(page, force = false) {
    if (!speedEnabled) {
      speedShortsBtn.remove();
      return;
    }
    const v = page ? activeVideo() : null;
    const id = location.pathname + (new URLSearchParams(location.search).get('v') || '');
    if (force || v !== currentVideo || id !== identity) {
      clearTimeout(nativeRateTimer);
      currentVideo = v;
      identity = id;
      applyRate();
    }
    if (page !== 'shorts') { speedShortsBtn.remove(); return; }
    const like = all('like-button-view-model button,ytm-like-button-renderer button,button[aria-label^="Like" i],button[aria-label^="Unlike" i]')
      .find(el => {
        if (el.closest('ytm-comment-renderer,ytd-comment-thread-renderer,ytm-comment-thread-renderer')) return false;
        const r = rect(el);
        return r.left > innerWidth * 0.5 && isBoxVisible(el, r);
      });
    let child = like;
    while (child && child.parentElement !== document.body) {
      const parent = child.parentElement;
      if (!parent || parent.matches('ytm-reel-video-renderer,ytm-reel-player-overlay-renderer')) break;
      const peers = [...parent.children].filter(c =>
        c !== speedShortsBtn && (c.matches('button,[role=button]') || c.querySelector('button,[role=button]')));
      if (peers.length >= 3 && rect(parent).width < 165) {
        speedShortsBtn.style.position = '';
        speedShortsBtn.style.left = speedShortsBtn.style.top = '';
        if (speedShortsBtn.nextElementSibling !== child) parent.insertBefore(speedShortsBtn, child);
        return;
      }
      child = parent;
    }
    if (!like) { speedShortsBtn.remove(); return; }
    const r = rect(like);
    const host = fullscreen() || document.body;
    if (speedShortsBtn.parentElement !== host) host.append(speedShortsBtn);
    Object.assign(speedShortsBtn.style, {
      position: 'fixed',
      left: (r.left + r.width / 2 - 24) + 'px',
      top: Math.max(0, r.top - 58) + 'px',
      zIndex: '2050'
    });
  }

  // ---- Download control & Shadow DOM menu ----
  const downloadBtn = styleControl(document.createElement('button'), 2);
  downloadBtn.append(icon('M12 3.5v12m-5-5 5 5 5-5M5 19.5h14', 24, 1.9));
  downloadBtn.title = 'Download audio or video';
  downloadBtn.setAttribute('aria-label', downloadBtn.title);
  downloadBtn.setAttribute('aria-haspopup', 'dialog');
  downloadBtn.onclick = () => openMenu(downloadBtn);

  function currentWatchUrl() {
    const id = location.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1] ||
      new URLSearchParams(location.search).get('v');
    return mode() && /^[\w-]{11}$/.test(id || '') ? 'https://www.youtube.com/watch?v=' + id : '';
  }
  const uiRoot = () => fullscreen() || document.body;
  function notify(message) {
    const el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;z-index:2147483647;bottom:8%;left:50%;transform:translateX(-50%);' +
      'font:14px system-ui,-apple-system,sans-serif;color:white;background:rgba(24,24,28,.94);' +
      'border:1px solid rgba(255,255,255,.12);padding:10px 16px;border-radius:999px;pointer-events:none;' +
      'box-shadow:0 8px 28px rgba(0,0,0,.4)';
    el.textContent = message;
    uiRoot().append(el);
    setTimeout(() => el.remove(), 2400);
  }
  async function copy(link) {
    try {
      if (typeof GM_setClipboard === 'function') GM_setClipboard(link, 'text');
      else await navigator.clipboard.writeText(link);
      return true;
    } catch { return false; }
  }

  const menuCss = `
    :host{all:initial;position:fixed;inset:0;z-index:2147483647;font:500 14px/1.25 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#f5f5f7}
    .backdrop{position:fixed;inset:0;background:rgba(0,0,0,.38);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}
    .card{position:fixed;box-sizing:border-box;width:min(280px,calc(100vw - 16px));max-height:92dvh;overflow:auto;
      background:rgba(24,24,28,.96);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);
      border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:8px;
      box-shadow:0 18px 48px rgba(0,0,0,.55),0 1px 0 rgba(255,255,255,.06) inset;
      animation:pop .14s ease-out}
    @keyframes pop{from{opacity:0;transform:translateY(-4px) scale(.97)}to{opacity:1;transform:none}}
    @media(prefers-reduced-motion:reduce){.card{animation:none}}
    .head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 6px 10px 10px;
      border-bottom:1px solid rgba(255,255,255,.09);margin-bottom:4px;font-weight:600;font-size:13px;letter-spacing:.01em;color:rgba(255,255,255,.9)}
    .switch{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.08);color:#fff;border-radius:999px;
      padding:5px 10px;cursor:pointer;font:600 12px/1 system-ui,-apple-system,sans-serif;transition:background .12s,transform .08s}
    .switch:hover{background:rgba(255,255,255,.16)}
    .switch:active{transform:scale(.96)}
    .row{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;border:0;border-radius:12px;
      padding:10px;background:transparent;color:#fff;font:inherit;text-align:left;cursor:pointer;transition:background .12s,transform .08s}
    .row:hover{background:rgba(255,255,255,.09)}
    .row:active{background:rgba(255,255,255,.14);transform:scale(.99)}
    .switch:focus-visible,.row:focus-visible{outline:2px solid #59aaff;outline-offset:1px}
    .badge{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none}
    .meta{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
    .title{font-weight:600;font-size:13.5px}
    .sub{font-weight:400;font-size:11.5px;color:rgba(255,255,255,.58)}
    .kbd{font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:rgba(255,255,255,.55);
      border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);border-radius:6px;padding:4px 6px;flex:none}
    .hint{padding:8px 10px 4px;font-size:11px;color:rgba(255,255,255,.42);text-align:center}
    @media(pointer:coarse){.kbd,.hint{display:none}}
  `;
  const rowMeta = key => {
    if (key === '1') return provider === 'cnvmp3' ? 'MP3 · 320 kbps' : 'Via Downr';
    if (key === '2') return provider === 'cnvmp3' ? 'MP4 · 1080p' : 'Via Downr';
    return 'Clean watch URL';
  };

  let dialog, shadowRoot, openedUrl, lastLaunch = 0;
  function closeMenu() {
    dialog?.remove();
    dialog = null;
    shadowRoot = null;
    downloadBtn.setAttribute('aria-expanded', 'false');
  }
  function syncProviderUI() {
    if (!shadowRoot) return;
    shadowRoot.querySelector('.switch').textContent = serviceNames[provider] + ' ⇄';
    for (const key of ['1', '2']) {
      const sub = shadowRoot.querySelector(`[data-sub="${key}"]`);
      if (sub) sub.textContent = rowMeta(key);
    }
  }
  function swapProvider() {
    provider = provider === 'downr' ? 'cnvmp3' : 'downr';
    gmSet('ydh_service_v2', provider);
    if (shadowRoot) syncProviderUI();
    else notify(serviceNames[provider]);
  }
  function launchDownload(kind) {
    const link = currentWatchUrl();
    if (!link || Date.now() - lastLaunch < 1200) return;
    lastLaunch = Date.now();
    const job = { id: provider, url: link, kind, ts: lastLaunch };
    const dest = 'https://' + services[provider] + '/#ydh=' + encodeURIComponent(JSON.stringify(job));
    const copied = copy(link);
    try { GM_openInTab(dest, { active: true, insert: true }); }
    catch { window.open(dest, '_blank', 'noopener,noreferrer'); }
    copied.then(ok => notify(ok ? 'Link copied' : 'Clipboard unavailable'));
  }
  function menuAction(key) {
    if (key === 's') return swapProvider();
    closeMenu();
    if (key === 'c') copy(currentWatchUrl()).then(ok => notify(ok ? 'Clean link copied' : 'Copy failed'));
    if (key === '1' || key === '2') launchDownload(key === '1' ? 'audio' : 'video');
  }
  function openMenu(anchor) {
    if (!downloadEnabled || !currentWatchUrl()) return;
    closeMenu();
    openedUrl = currentWatchUrl();
    const host = dialog = document.createElement('div');
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-label', 'Download options');
    const root = shadowRoot = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = menuCss;
    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.onclick = e => { e.stopPropagation(); closeMenu(); };
    const box = document.createElement('div');
    box.className = 'card';
    const head = document.createElement('div');
    head.className = 'head';
    head.textContent = 'Download';
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'switch';
    pill.title = 'Switch service (S)';
    pill.textContent = serviceNames[provider] + ' ⇄';
    pill.onclick = swapProvider;
    head.append(pill);
    box.append(head);
    for (const [key, title, path, color, tint] of [
      ['1', 'Audio (MP3)', 'M10 17V5l10-2v12M10 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0', '#ff766e', 'rgba(255,118,110,.15)'],
      ['2', 'Video (MP4)', 'M3 5h13v14H3zM16 10l5-3v10l-5-3', '#69baff', 'rgba(105,186,255,.15)'],
      ['c', 'Copy clean link', 'M8 8h12v13H8zM4 16V3h11', '#e5e5ea', 'rgba(255,255,255,.10)']
    ]) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'row';
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.style.background = tint;
      const glyph = icon(path, 19, 1.9);
      glyph.style.color = color;
      badge.append(glyph);
      const meta = document.createElement('span');
      meta.className = 'meta';
      const t = document.createElement('span');
      t.className = 'title';
      t.textContent = title;
      const sub = document.createElement('span');
      sub.className = 'sub';
      sub.dataset.sub = key;
      sub.textContent = rowMeta(key);
      meta.append(t, sub);
      const kbd = document.createElement('kbd');
      kbd.className = 'kbd';
      kbd.textContent = key.toUpperCase();
      item.append(badge, meta, kbd);
      item.onclick = () => menuAction(key);
      box.append(item);
    }
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'Alt+Shift+D · S switch · Esc close';
    box.append(hint);
    for (const name of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) {
      host.addEventListener(name, e => e.stopPropagation());
    }
    root.append(style, backdrop, box);
    uiRoot().append(host);
    downloadBtn.setAttribute('aria-expanded', 'true');
    const r = anchor ? rect(anchor) : { left: innerWidth / 2, width: 0, bottom: (innerHeight - box.offsetHeight) / 2 };
    box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, r.left + r.width / 2 - box.offsetWidth / 2)) + 'px';
    box.style.top = Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, r.bottom + 6)) + 'px';
    box.children[1].focus({ preventScroll: true });
  }

  for (const name of ['popstate', 'yt-navigate-start', 'fullscreenchange', 'webkitfullscreenchange', 'orientationchange']) {
    window.addEventListener(name, closeMenu, true);
  }
  window.addEventListener('keydown', e => {
    if (!downloadEnabled || !currentWatchUrl() || e.ctrlKey || e.metaKey ||
        e.target.closest?.('input,textarea,[contenteditable=true]')) return;
    const key = e.key.toLowerCase();
    if (e.altKey && e.shiftKey && e.code === 'KeyD') openMenu();
    else if (dialog && !e.altKey && ['escape', '1', '2', 's', 'c'].includes(key)) menuAction(key);
    else return;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  let press, pressTimer, blockedShare, blockedUntil = 0, titleTapTime = 0;
  const labelOf = el => (el?.getAttribute('aria-label') || el?.textContent || '').trim();
  document.addEventListener('pointerdown', e => {
    clearTimeout(pressTimer);
    if (!downloadEnabled || !currentWatchUrl() || dialog || e.button !== 0) return;
    const share = e.target.closest('button,[role=button],ytm-button-renderer');
    if (!/^share\b/i.test(labelOf(share)) || share.closest('ytd-comment-thread-renderer,ytm-comment-thread-renderer')) return;
    press = e;
    pressTimer = setTimeout(() => {
      if (!share.isConnected) return;
      blockedShare = share;
      blockedUntil = Date.now() + 1100;
      openMenu(share);
    }, 550);
  }, true);
  document.addEventListener('pointermove', e => {
    if (press && Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 12) clearTimeout(pressTimer);
  }, true);
  for (const t of ['pointerup', 'pointercancel', 'scroll', 'yt-navigate-start']) {
    document.addEventListener(t, () => { clearTimeout(pressTimer); press = null; }, true);
  }
  document.addEventListener('click', e => {
    if (!downloadEnabled || !currentWatchUrl() || dialog?.contains(e.target)) return;
    const target = e.target;
    if (Date.now() < blockedUntil && blockedShare?.contains(target)) {
      e.preventDefault(); e.stopImmediatePropagation(); blockedShare = null; return;
    }
    const native = target.closest('ytd-download-button-renderer,ytd-menu-service-item-download-renderer');
    const el = target.closest('button,[role=button],[role=menuitem],ytm-menu-item,yt-list-item-view-model');
    if (native || (labelOf(el).toLowerCase() === 'download' &&
        el.closest('ytd-watch-metadata,ytm-slim-video-action-bar-renderer,.slim-video-action-bar-actions,ytm-bottom-sheet-renderer,ytd-popup-container'))) {
      e.preventDefault(); e.stopImmediatePropagation(); openMenu(native || el); return;
    }
    const title = target.closest('.slim-video-information-title,.slim-video-metadata-header');
    if (title && !el) {
      if (Date.now() - titleTapTime < 350) { e.preventDefault(); e.stopPropagation(); openMenu(title); }
      titleTapTime = Date.now();
    }
  }, true);

  // ---- Single unified dock controller ----
  const dockSelector = '[data-sn-dock="1"]';
  const watchButtons = () => [
    ...(speedEnabled ? [speedWatchBtn] : []),
    ...(downloadEnabled ? [downloadBtn] : [])
  ];

  function unmountButton(btn) {
    const old = btn.parentElement;
    if (!old) return;
    btn.remove();
    if (old.matches(dockSelector) && !old.childElementCount) old.remove();
  }

  function mountWatchButtons(host, desktop = false) {
    const active = watchButtons();
    const keep = new Set(active);
    for (const btn of [speedWatchBtn, downloadBtn]) {
      if (!keep.has(btn) || (btn.parentElement && btn.parentElement !== host)) {
        unmountButton(btn);
      }
    }
    if (!host || !active.length) return;
    if (desktop) {
      // Insert in reverse order via prepend so order is [speed, download] left-to-right.
      for (let i = active.length - 1; i >= 0; i--) {
        const btn = active[i];
        if (btn.parentElement !== host) host.prepend(btn);
      }
    } else {
      for (const btn of active) {
        if (btn.parentElement !== host) host.append(btn);
      }
    }
  }

  let queued = false, observed;
  function schedule() {
    if (queued || document.hidden) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; sync(); });
  }
  const observer = new MutationObserver(schedule);
  const resize = new ResizeObserver(schedule);
  function observe(node) {
    if (observed === node) return;
    observer.disconnect();
    resize.disconnect();
    observed = node;
    if (!node) return;
    observer.observe(node, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'aria-hidden', 'hidden']
    });
    resize.observe(node);
  }

  function sync() {
    const page = mode();
    refreshSpeed(page);
    if (dialog && currentWatchUrl() !== openedUrl) closeMenu();

    const active = watchButtons();
    const root = fullscreen() || document;
    if (page !== 'watch' || !active.length || root.tagName === 'VIDEO') {
      observe(null);
      mountWatchButtons(null);
      return;
    }

    // Mobile overlay may be a sibling of the video player.
    const bar = all('.player-controls-top,.player-controls-top-right,.ytm-player-controls-top-right,.player-controls-upper-right', root)
      .find(el => isBoxVisible(el));
    const overlay = bar?.closest('#player-control-overlay,ytm-player-control-overlay-renderer,.player-control-overlay')
      || all('#player-control-overlay,.player-control-overlay', root).find(el => isBoxVisible(el));

    if (!overlay && !bar) {
      const right = all('.html5-video-player .ytp-right-controls', root).find(el => isBoxVisible(el));
      observe(right?.closest('.html5-video-player') || root.querySelector('#player-control-overlay,.player-control-overlay,.player-controls-top'));
      mountWatchButtons(right, !!right);
      if (right) {
        const vis = right.closest('.ytp-autohide,.ad-showing') ? 'hidden' : 'inherit';
        active.forEach((btn, idx) => {
          btn.style.order = String(idx - 2);
          btn.style.width = '44px';
          btn.style.height = '100%';
          btn.style.visibility = vis;
        });
      }
      return;
    }

    const host = overlay || bar;
    observe(host);
    let dock = host.querySelector(':scope > ' + dockSelector);
    if (!dock) {
      dock = document.createElement('div');
      dock.dataset.snDock = '1';
      dock.style.cssText = 'position:absolute;display:flex;direction:ltr;align-items:center;' +
        'pointer-events:none;z-index:30;left:0;top:0;width:max-content;height:44px;visibility:hidden';
      host.append(dock);
    }
    mountWatchButtons(dock, false);
    active.forEach((btn, idx) => {
      btn.style.order = String(idx + 1);
      btn.style.visibility = 'inherit';
      btn.style.width = 'var(--sn-slot,48px)';
      btn.style.height = '44px';
    });

    const area = rect(host);
    const top = bar ? rect(bar) : area;
    const row = bar || host;
    const controls = all(
      'button,[role="button"],[role="switch"],ytm-autonav-toggle-button-renderer,' +
      'c3-material-button,.player-settings-icon,.player-captions-button,[aria-label*="autoplay" i]', row
    ).reduce((list, el) => {
      if (el.closest(dockSelector)) return list;
      const r = rect(el);
      if (r.width && r.height && r.width < 100 && r.right > 0 && r.left < innerWidth &&
          r.bottom > top.top && r.top < top.top + 55 && r.top < innerHeight &&
          getComputedStyle(el).visibility !== 'hidden') list.push(r);
      return list;
    }, []);

    const rightControls = controls
      .filter(r => r.left + r.width / 2 > area.left + area.width * 0.34)
      .sort((a, b) => a.left - b.left);
    const first = rightControls[0];
    const edge = first ? first.left - Math.max(0, (48 - first.width) / 2) :
      area.right - Math.min(168, area.width * 0.44);
    const start = Math.max(area.left + 3, ...controls.filter(r => r.right <= edge).map(r => r.right));
    const n = dock.childElementCount;
    const slot = Math.min(48, Math.floor((edge - start) / n));
    const tight = slot < 40;
    const x = tight ? Math.max(area.left, edge - n * 44) : edge - slot * n;
    const y = (first ? first.top + first.height / 2 : top.top + 24) - 22 + (tight ? 44 : 0);

    const r = rect(dock);
    const scale = r.width / dock.offsetWidth || 1;
    const leftPx = Math.round((parseFloat(dock.style.left) || 0) + (x - r.left) / scale);
    const topPx = Math.round((parseFloat(dock.style.top) || 0) + (y - r.top) / scale);
    const slotVal = (tight ? 44 : slot) + 'px';

    if (dock.style.getPropertyValue('--sn-slot') !== slotVal) dock.style.setProperty('--sn-slot', slotVal);
    if (dock.style.left !== leftPx + 'px') dock.style.left = leftPx + 'px';
    if (dock.style.top !== topPx + 'px') dock.style.top = topPx + 'px';

    const hidden = !first ||
      (host.matches('#player-control-overlay,.player-control-overlay,ytm-player-control-overlay-renderer') && !host.classList.contains('fadein')) ||
      [host, row].some(el => el.matches('.fadeout,.faded-out,[hidden],[aria-hidden="true"]') ||
        getComputedStyle(el).visibility === 'hidden' || Number(getComputedStyle(el).opacity) < 0.05);
    const vis = hidden ? 'hidden' : 'inherit';
    if (dock.style.visibility !== vis) dock.style.visibility = vis;
  }

  for (const t of ['loadedmetadata', 'playing']) {
    document.addEventListener(t, e => {
      if (speedEnabled && e.target?.localName === 'video' && mode()) {
        refreshSpeed(mode(), e.target === activeVideo());
      }
    }, true);
  }
  for (const event of [
    'resize', 'orientationchange', 'fullscreenchange', 'webkitfullscreenchange',
    'popstate', 'yt-navigate-finish', 'yt-page-data-updated', 'visibilitychange',
    'pageshow', 'transitionend', 'playing'
  ]) {
    window.addEventListener(event, schedule, true);
  }
  // Recover from whole-player replacements, including navigation without a YouTube event.
  setInterval(() => {
    if (mode() || observed || speedWatchBtn.isConnected || downloadBtn.isConnected || speedShortsBtn.isConnected) {
      schedule();
    }
  }, 1200);

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Download MP3', () => launchDownload('audio'));
    GM_registerMenuCommand('Download MP4', () => launchDownload('video'));
    GM_registerMenuCommand('Switch download service', swapProvider);
    GM_registerMenuCommand('Toggle Speed button', () => {
      speedEnabled = !speedEnabled;
      gmSet('sn_pc_speed', speedEnabled);
      if (!speedEnabled) { clearTimeout(nativeRateTimer); speedShortsBtn.remove(); }
      notify('Speed button ' + (speedEnabled ? 'shown' : 'hidden'));
      schedule();
    });
    GM_registerMenuCommand('Toggle Download button', () => {
      downloadEnabled = !downloadEnabled;
      gmSet('sn_pc_download', downloadEnabled);
      if (!downloadEnabled) closeMenu();
      notify('Download button ' + (downloadEnabled ? 'shown' : 'hidden'));
      schedule();
    });
  }

  schedule();
})();
