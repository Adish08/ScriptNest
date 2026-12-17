// ==UserScript==
// @name         YouTube Speed Button (Mobile + Desktop)
// @namespace    adish.shorts.speed
// @version      4.1.1
// @description  Tap to cycle, double-tap for 2x, hold for normal speed. Separate Shorts memory.
// @author       adish08
// @match        https://m.youtube.com/*
// @match        https://www.youtube.com/*
// @run-at       document-idle
// @noframes
// @grant        none
// @icon         data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23ff1e1e%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23b80000%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%2264%22%20height%3D%2264%22%20rx%3D%2216%22%20fill%3D%22%23121212%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%2260%22%20height%3D%2260%22%20rx%3D%2214%22%20fill%3D%22none%22%20stroke%3D%22%232e2e2e%22%20stroke-width%3D%222%22%2F%3E%3Cpath%20d%3D%22M%2015.03%2048.97%20A%2024%2024%200%201%201%2048.97%2048.97%22%20fill%3D%22none%22%20stroke%3D%22%23333333%22%20stroke-width%3D%225%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M%2015.03%2048.97%20A%2024%2024%200%201%201%2048.97%2048.97%22%20fill%3D%22none%22%20stroke%3D%22url%28%23g%29%22%20stroke-width%3D%225%22%20stroke-linecap%3D%22round%22%20stroke-dasharray%3D%22113%22%20stroke-dashoffset%3D%2224%22%2F%3E%3Cpath%20d%3D%22M%2016%2032%20H%2020%20M%2032%2014%20V%2018%20M%2044%2032%20H%2048%22%20stroke%3D%22%23888888%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M%2032%2034%20L%2044%2021%22%20stroke%3D%22%23ffffff%22%20stroke-width%3D%224%22%20stroke-linecap%3D%22round%22%2F%3E%3Ccircle%20cx%3D%2232%22%20cy%3D%2234%22%20r%3D%224.5%22%20fill%3D%22%23ff2a2a%22%20stroke%3D%22%23121212%22%20stroke-width%3D%221.5%22%2F%3E%3Ctext%20x%3D%2232%22%20y%3D%2254%22%20text-anchor%3D%22middle%22%20font-family%3D%22Roboto%2CArial%2Csans-serif%22%20font-weight%3D%22800%22%20font-size%3D%2212%22%20fill%3D%22%23ffffff%22%20letter-spacing%3D%22-0.3%22%3E2x%3C%2Ftext%3E%3C%2Fsvg%3E
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Speed%20Button%20%28Mobile%20-%20Shorts%20%2B%20Videos%29.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Speed%20Button%20%28Mobile%20-%20Shorts%20%2B%20Videos%29.user.js
// ==/UserScript==

(() => {
  'use strict';
  if (document.documentElement.hasAttribute('data-sn-speed')) return;
  document.documentElement.dataset.snSpeed = '4';
  // Both scripts share only this DOM node. CSS order is independent of execution order.
  const rect = el => el.getBoundingClientRect();
  const visible = el => {
    const r = rect(el);
    return r.width && r.height && r.right > 0 && r.left < innerWidth &&
      r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
  };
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

  function install(control, order, onPage) {
    control.type = 'button';
    control.dataset.snControl = String(order);
    control.style.cssText = 'all:initial;box-sizing:border-box;display:inline-flex;vertical-align:middle;' +
      'align-items:center;justify-content:center;flex:none;cursor:pointer;pointer-events:auto;' +
      'font:600 14px/1 Roboto,Arial,sans-serif;color:white;text-shadow:0 1px 3px #0009;' +
      'user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation;' +
      '-webkit-tap-highlight-color:transparent;order:' + order;
    for (const name of ['pointerdown','pointerup','touchstart','touchend','mousedown','mouseup','dblclick','click']) {
      control.addEventListener(name, e => e.stopPropagation());
    }
    control.onfocus = () => control.style.outline = control.matches(':focus-visible') ? '2px solid white' : '';
    control.onblur = () => control.style.outline = '';
    const dockSelector = '[data-sn-dock="4"]';
    function mount(host, desktop = false) {
      const old = control.parentElement;
      if (old === host) return;
      control.remove();
      if (old?.matches(dockSelector) && !old.childElementCount) old.remove();
      if (desktop) {
        const speed = host.querySelector(':scope > [data-sn-control="1"]');
        if (order === 2 && speed) speed.after(control);
        else host.prepend(control);
      }
      else host?.append(control);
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
      observer.observe(node, {childList:true, subtree:true, attributes:true,
        attributeFilter:['class','aria-hidden','hidden']});
      resize.observe(node);
    }
    function sync() {
      const page = mode();
      onPage(page);
      const root = fullscreen() || document;
      if (page !== 'watch' || root.tagName === 'VIDEO') {
        observe(null);
        mount(null);
        return;
      }
      // On mobile the overlay may be a sibling of the video player.
      const bar = all('.player-controls-top,.player-controls-top-right,.ytm-player-controls-top-right,.player-controls-upper-right', root)
        .find(visible);
      const overlay = bar?.closest('#player-control-overlay,ytm-player-control-overlay-renderer,.player-control-overlay')
        || all('#player-control-overlay,.player-control-overlay',root).find(visible);
      if (!overlay && !bar) {
        const right = all('.html5-video-player .ytp-right-controls',root).find(visible);
        observe(right?.closest('.html5-video-player') || root.querySelector('#player-control-overlay,.player-control-overlay,.player-controls-top'));
        mount(right, !!right);
        if (right) {
          control.style.order = String(order - 3);
          control.style.width = '44px';
          control.style.height = '100%';
          control.style.visibility = right.closest('.ytp-autohide,.ad-showing') ? 'hidden' : 'inherit';
        }
        return;
      }
      const host = overlay || bar;
      observe(host);
      let dock = host.querySelector(':scope > ' + dockSelector);
      if (!dock) {
        dock = document.createElement('div');
        dock.dataset.snDock = '4';
        dock.style.cssText = 'position:absolute;display:flex;direction:ltr;align-items:center;' +
          'pointer-events:none;z-index:30;left:0;top:0;width:max-content;height:44px;visibility:hidden';
        host.append(dock);
      }
      mount(dock);
      control.style.order = String(order);
      control.style.visibility = 'inherit';
      control.style.width = 'var(--sn-slot,48px)';
      control.style.height = '44px';
      const area = rect(host);
      const top = bar ? rect(bar) : area;
      const row = bar || host;
      const controls = all('button,[role="button"],[role="switch"],ytm-autonav-toggle-button-renderer,' +
        'c3-material-button,.player-settings-icon,.player-captions-button,[aria-label*="autoplay" i]', row)
        .filter(el => !el.closest(dockSelector) && visible(el))
        .map(rect).filter(r => r.width < 100 && r.top < top.top + 55 && r.bottom > top.top);
      const right = controls.filter(r => r.left + r.width/2 > area.left + area.width * .34)
        .sort((a,b) => a.left - b.left);
      const first = right[0];
      // Leave space for the native trio even if YouTube only exposes the outer bar.
      const edge = first ? first.left - Math.max(0,(48-first.width)/2) :
        area.right - Math.min(168,area.width*.44);
      const start = Math.max(area.left + 3,...controls.filter(r => r.right <= edge).map(r => r.right));
      const n = dock.childElementCount;
      const slot = Math.min(48, Math.floor((edge-start)/n));
      const tight = slot < 40;
      dock.style.setProperty('--sn-slot', (tight ? 44 : slot) + 'px');
      const x = tight ? Math.max(area.left,edge - n*44) : edge - slot*n;
      const y = (first ? first.top + first.height/2 : top.top + 24) - 22 + (tight ? 44 : 0);
      // Account for positioned ancestors without changing any native style.
      const r = rect(dock);
      const scale = r.width / dock.offsetWidth || 1;
      dock.style.left = Math.round(parseFloat(dock.style.left)+(x-r.left)/scale)+'px';
      dock.style.top = Math.round(parseFloat(dock.style.top)+(y-r.top)/scale)+'px';
      const hidden = !first || (host.matches('#player-control-overlay,.player-control-overlay,ytm-player-control-overlay-renderer') && !host.classList.contains('fadein')) || [host, row].some(el => el.matches('.fadeout,.faded-out,[hidden],[aria-hidden="true"]')
        || getComputedStyle(el).visibility === 'hidden' || Number(getComputedStyle(el).opacity) < .05);
      dock.style.visibility = hidden ? 'hidden' : 'inherit';
    }
    for (const event of ['resize','orientationchange','fullscreenchange','webkitfullscreenchange',
      'popstate','yt-navigate-finish','yt-page-data-updated','visibilitychange','pageshow','transitionend','playing']) {
      window.addEventListener(event, schedule, true);
    }
    // Recover from whole-player replacements, including navigation without a YouTube event.
    setInterval(() => { if (mode() || control.isConnected || observed || document.querySelector('[data-sn-shorts]')) schedule(); }, 950);
    schedule();
  }

  const lists = {watch:[1,1.5,1.75,2,2.25,2.5], shorts:[1,1.5,1.75,2]};
  const rates = {}, previous = {watch:1, shorts:1};
  for (const key of Object.keys(lists)) {
    rates[key] = 1;
    try {
      const value = Number(localStorage.getItem('ytspd_speed_'+key) ?? localStorage.getItem('ytspd_speed'));
      if (value >= .25 && value <= 16) rates[key] = value;
    } catch {}
  }
  let current, identity, applied, nativeTimer;
  function activeVideo() {
    function score(v) {
      const r = rect(v);
      return (Math.min(innerWidth,r.right)-Math.max(0,r.left)) *
        (Math.min(innerHeight,r.bottom)-Math.max(0,r.top)) * (v.paused ? 1 : 2);
    }
    return all('video').filter(v => visible(v) && !v.closest('.ad-showing,.ad-interrupting,ytd-thumbnail,ytm-video-with-context-renderer'))
      .sort((a,b) => score(b)-score(a))[0];
  }
  function apply() {
    if (!current || !mode()) return;
    applied = rates[mode()];
    try { if (current.playbackRate !== applied) current.playbackRate = applied; } catch {}
  }
  function remember(key, value) {
    if (rates[key] !== 2) previous[key] = rates[key];
    rates[key] = value;
    try { localStorage.setItem('ytspd_speed_'+key,String(value)); } catch {}
    paint();
  }
  function choose(key, value) {
    if (mode() !== key) return;
    clearTimeout(nativeTimer);
    remember(key,value);
    current = activeVideo();
    apply();
  }
  // Respect changes through YouTube's own menu. Ignore short-lived rate changes.
  document.addEventListener('ratechange', e => {
    if (e.target !== current) return;
    clearTimeout(nativeTimer);
    const key = mode(), v = current;
    if (key && v.playbackRate !== applied) nativeTimer = setTimeout(() => {
      if (v === current && key === mode() && v.playbackRate !== applied && v.playbackRate > 0) {
        applied = v.playbackRate;
        remember(key, applied);
      }
    },850);
  }, true);
  function make(key) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = 'Tap to cycle · Double-tap for 2× · Hold to reset';
    if (key === 'shorts') {
      b.dataset.snShorts = '1';
      const gauge = icon('M4 19a10 10 0 1 1 16 0M5 13h1M12 6v1M18 13h1',26);
      const needle = document.createElementNS(gauge.namespaceURI,'path');
      needle.setAttribute('d','M12 14V8.5');
      needle.style.cssText = 'transform-origin:12px 14px;transition:transform .18s';
      gauge.append(needle);
      b.append(gauge);
      b.style.cssText = 'all:initial;display:flex;align-items:center;justify-content:center;flex-direction:column;' +
        'color:white;font:600 12px/16px Roboto,Arial;min-width:48px;height:48px;margin:0 auto 10px;' +
        'cursor:pointer;filter:drop-shadow(0 1px 2px #000);user-select:none;-webkit-user-select:none;touch-action:none';
    }
    b.append(document.createElement('span'));
    let hold, tap, start, fired;
    function cycle() {
      const list = lists[key];
      choose(key,list.find(v => v > rates[key]) || 1);
    }
    function cancel() {
      clearTimeout(hold);
      start = null;
      b.style.opacity = '';
    }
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
        choose(key,1);
        navigator.vibrate?.(24);
      },400);
    };
    b.onpointermove = e => {
      if (start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>14) cancel();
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
        choose(key,rates[key] === 2 ? previous[key] : 2);
      } else tap = setTimeout(() => { tap = null; cycle(); },250);
    };
    b.onclick = e => { e.stopPropagation(); if (!e.detail && !e.pointerType) cycle(); };
    b.oncontextmenu = e => e.preventDefault();
    for (const t of ['touchstart','touchend','dblclick']) b.addEventListener(t,e => e.stopPropagation());
    return b;
  }
  const watch = make('watch'), shorts = make('shorts');
  function paint() {
    for (const [key,b] of Object.entries({watch,shorts})) {
      const label = rates[key]+'x';
      if (b.lastChild.textContent === label) continue;
      b.lastChild.textContent = label;
      b.setAttribute('aria-label','Playback speed '+label+'. '+b.title);
      if (key === 'shorts') b.firstChild.lastChild.style.transform =
        'rotate('+Math.max(-110,Math.min(110,(rates[key]-1.5)*220))+'deg)';
    }
  }
  paint();
  function refresh(page, force = false) {
    const v = page ? activeVideo() : null;
    const id = location.pathname + (new URLSearchParams(location.search).get('v') || '');
    if (force || v !== current || id !== identity) {
      clearTimeout(nativeTimer);
      current = v;
      identity = id;
      apply();
    }
    if (page !== 'shorts') { shorts.remove(); return; }
    const like = all('like-button-view-model button,ytm-like-button-renderer button,button[aria-label^="Like" i],button[aria-label^="Unlike" i]')
      .find(el => visible(el) && rect(el).left > innerWidth*.5 &&
        !el.closest('ytm-comment-renderer,ytd-comment-thread-renderer,ytm-comment-thread-renderer'));
    let child = like;
    while (child && child.parentElement !== document.body) {
      const parent = child.parentElement;
      if (!parent || parent.matches('ytm-reel-video-renderer,ytm-reel-player-overlay-renderer')) break;
      const peers = [...parent.children].filter(c => c !== shorts && (c.matches('button,[role=button]') || c.querySelector('button,[role=button]')));
      if (peers.length >= 3 && rect(parent).width < 165) {
        shorts.style.position = '';
        shorts.style.left = shorts.style.top = '';
        if (shorts.nextElementSibling !== child) parent.insertBefore(shorts,child);
        return;
      }
      child = parent;
    }
    if (!like) { shorts.remove(); return; }
    const r = rect(like);
    const host = fullscreen() || document.body;
    if (shorts.parentElement !== host) host.append(shorts);
    Object.assign(shorts.style,{position:'fixed',left:(r.left+r.width/2-24)+'px',
      top:Math.max(0,r.top-58)+'px',zIndex:'2050'});
  }
  for (const t of ['loadedmetadata','playing']) document.addEventListener(t,e => {
    if (e.target instanceof HTMLVideoElement && mode()) refresh(mode(),e.target === activeVideo());
  },true);
  install(watch,1,refresh);
})();
