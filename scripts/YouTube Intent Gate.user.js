// ==UserScript==
// @name         YouTube Intent Gate
// @namespace    yt-intent-gate
// @version      3.0.3
// @author       Adish08
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Intent%20Gate.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Intent%20Gate.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0Ij48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNCIgZmlsbD0iI2YwMyIvPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik0xMyA5cTggMSAxNCA3YTI3IDI3IDAgMCAxIDEwIDBxNi02IDE0LTcgMCA4LTMgMTMgMTEgMTIgMCAyMCAwIDE1LTE2IDE1VDE2IDQyUTUgMzQgMTYgMjJxLTMtNS0zLTEzWiIvPjxnIGZpbGw9IiNmMDMiPjxjaXJjbGUgY3g9IjIyIiBjeT0iMzAiIHI9IjYuNSIvPjxjaXJjbGUgY3g9IjQyIiBjeT0iMzAiIHI9IjYuNSIvPjxwYXRoIGQ9Ik0yOSAzNGg2bC0zIDV6bS0xIDggMTAgNS0xMCA1WiIvPjwvZz48ZyBmaWxsPSJ3aGl0ZSI+PGNpcmNsZSBjeD0iMjAiIGN5PSIyOCIgcj0iMS43Ii8+PGNpcmNsZSBjeD0iNDAiIGN5PSIyOCIgcj0iMS43Ii8+PC9nPjwvc3ZnPgo=
// @description  Pause before opening Home, hide Shorts navigation and take 30-second breaks while watching Shorts.
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  if (window.__ytIntentGateLoaded) return;
  window.__ytIntentGateLoaded = true;

  // Edit defaults here. Zero unlock TTL means until the tab closes.
  const CONFIG = {
    HOME: {
      ENABLED: true, COUNTDOWN_SECONDS: 21, UNLOCK_TTL_MINUTES: 15,
      SHOW_SUBSCRIPTIONS: true,
      SHOW_WATCH_LATER: true, SHOW_HISTORY: true,
    },
    SHORTS: {
      ENABLED: true, HIDE_NAV: true, HIDE_CONTENT: false, REDIRECT: false,
      MAX_SCROLLS: 5, MAX_WATCH_SECONDS: 180, // 0 disables that trigger
      PROGRESSIVE_COOLDOWN: false, COOLDOWNS: [30],
      RESET_MINUTES: 60, PERSIST_ON_REFRESH: true, SYNC_ACROSS_TABS: true,
      PAUSE_VIDEO: true, RESUME_AFTER_CONTINUE: true,
    },
    BEHAVIOUR: {
      PAUSE_WHEN_HIDDEN: true, KEEP_MOBILE_BOTTOM_NAV: true, RESPECT_REDUCED_MOTION: true,
    },
    FOCUS_MODE: {
      ENABLED: false, HIDE_HOME_FEED: true, HIDE_SHORTS: true,
      HIDE_RECOMMENDATIONS: true, HIDE_END_SCREENS: true,
      HIDE_COMMENTS: false, DISABLE_AUTOPLAY: true, ALLOW_PLAYLISTS: true,
    },
    DISTRACTIONS: {
      HIDE_RECOMMENDATIONS: false, HIDE_END_SCREENS: false,
      HIDE_COMMENTS: false, DISABLE_AUTOPLAY: false,
    },
    STATS: { ENABLED: false, RETENTION_DAYS: 30 },
    DEBUG: false,
  };
  const { HOME: H, SHORTS: S, BEHAVIOUR: B, FOCUS_MODE: F, STATS: T } = CONFIG;
  const option = key => CONFIG.DISTRACTIONS[key] || (F.ENABLED && F[key]);
  const focusHome = F.ENABLED && F.HIDE_HOME_FEED;
  const focusShorts = F.ENABLED && F.HIDE_SHORTS;
  const mobile = location.hostname === 'm.youtube.com';
  const homeKey = 'yt-gate:unlockedAt';
  const shortKey = 'yt-gate:shorts-v3';
  const statsKey = 'yt-gate:daily-v3';
  const log = (...args) => { if (CONFIG.DEBUG) console.debug('[yt-gate]', ...args); };
  const $ = selector => document.querySelector(selector);
  const memory = new Map();
  function storage(name) {
    try { return window[name]; } catch { return null; }
  }
  const local = storage('localStorage'), session = storage('sessionStorage');
  const store = !S.PERSIST_ON_REFRESH ? null : S.SYNC_ACROSS_TABS ? local || session : session;
  function read(db, key, fallback) {
    if (memory.has(key)) return memory.get(key);
    try { return JSON.parse(db?.getItem(key) || 'null') ?? fallback; }
    catch { return fallback; }
  }
  function write(db, key, value) {
    try {
      if (!db) throw Error('Storage unavailable');
      db.setItem(key, JSON.stringify(value));
      memory.delete(key);
    } catch { memory.set(key, value); }
  }
  function day(d = new Date()) {
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2,'0')).join('-');
  }
  function stat(key, amount = 1) {
    if (!T.ENABLED) return;
    const all = read(local, statsKey, {});
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - Math.max(1, T.RETENTION_DAYS) + 1);
    for (const date of Object.keys(all)) if (date < day(cutoff)) delete all[date];
    const today = all[day()] ||= {};
    today[key] = (today[key] || 0) + amount;
    write(local, statsKey, all);
  }

  // Mobile ytm-tab-renderer is a content panel. A single Short must never hide
  // an entire page. Only individual guide and bottom-bar controls may use :has.
  const navItem = [
    'ytd-guide-entry-renderer','ytd-mini-guide-entry-renderer',
    'ytm-pivot-bar-item-renderer','ytm-pivot-bar-item-view-model',
    'ytm-pivot-bar-renderer [role="tab"]','ytm-pivot-bar-renderer > .pivot-bar-item',
  ].join(',');
  const navRoots = 'ytm-pivot-bar-renderer,ytm-pivot-bar-view-model,ytd-guide-renderer,ytd-mini-guide-renderer';
  const marker = ':is([href="/shorts"],[href^="/shorts/"],[href^="/shorts?"],[href^="https://www.youtube.com/shorts"],[href^="https://m.youtube.com/shorts"],[aria-label="Shorts" i],[title="Shorts" i],.pivot-shorts,[data-tab-id="FEshorts"])';
  const hideNav = S.HIDE_NAV || focusShorts;
  // Home uses an opaque overlay only. Leave all native browse panes measurable.
  const hidden = [];
  if (hideNav) hidden.push(
    ':is(' + navItem + ')[data-ytig-shortcut]',
    ':is(' + navItem + ')' + marker,
    ':is(' + navItem + '):has(' + marker + ')',
    'yt-tab-shape[tab-title="Shorts" i]',
    ':is(' + navRoots + ') :is(button,a)' + marker,
    ':is(' + navRoots + ') :is(button,a)[data-ytig-shortcut]'
  );
  if (S.HIDE_CONTENT || focusShorts) hidden.push(
    'ytd-reel-shelf-renderer','ytd-rich-shelf-renderer[is-shorts]','ytm-reel-shelf-renderer',
    'ytm-shorts-lockup-view-model','ytm-shorts-lockup-view-model-v2',
    ':is(ytd-rich-section-renderer,ytd-rich-item-renderer,ytd-video-renderer,ytd-grid-video-renderer,ytd-compact-video-renderer,yt-lockup-view-model,ytm-video-with-context-renderer,ytm-rich-item-renderer):has(a[href^="/shorts/"])'
  );
  if (option('HIDE_RECOMMENDATIONS')) hidden.push('ytd-watch-next-secondary-results-renderer','ytd-watch-flexy #related','ytm-watch-next-secondary-results-renderer','ytm-video-with-context-renderer[is-related]','ytm-watch ytm-item-section-renderer[data-content-type="related"]');
  if (option('HIDE_END_SCREENS')) hidden.push('.ytp-ce-element','.ytp-endscreen-content','.ytp-videowall-still');
  if (option('HIDE_COMMENTS')) hidden.push('ytd-comments','ytm-comments-entry-point-header-renderer','ytm-comment-section-renderer','ytm-comments-entry-point-renderer');
  const style = document.createElement('style');
  style.textContent = hidden.map(sel => sel + '{display:none!important}').join('\n') +
    'html[yt-shorts-limited],html[yt-shorts-limited] :is(ytd-shorts,#shorts-container){overflow:hidden!important;overscroll-behavior:none}';

  // Some mobile builds only expose a text label. Track just the navigation subtree.
  const navObserver = new MutationObserver(refreshLabels);
  // A late mobile bar can arrive after the initial navigation events.
  const barMount = new MutationObserver(() => {
    if ($('ytm-pivot-bar-renderer,ytm-pivot-bar-view-model')) {
      barMount.disconnect();
      findBars();
      layout();
    }
  });
  let bars = [];
  function refreshLabels() {
    for (const bar of bars) {
      for (const item of bar.querySelectorAll(navItem + ',button,a')) {
        const label = item.textContent.trim();
        const match = /^(shorts|शॉर्ट्स|શૉર્ટ્સ)$/i.test(label);
        if (item.hasAttribute('data-ytig-shortcut') !== match)
          item.toggleAttribute('data-ytig-shortcut', match);
      }
    }
  }
  function findBars() {
    if (!hideNav) return;
    navObserver.disconnect();
    bars = [...document.querySelectorAll(navRoots)];
    barMount.disconnect();
    if (mobile && document.body && location.pathname === '/' &&
        !$('ytm-pivot-bar-renderer,ytm-pivot-bar-view-model')) {
      barMount.observe(document.body,{childList:true,subtree:true});
    }
    for (const bar of bars) navObserver.observe(bar, {subtree:true, childList:true, characterData:true});
    refreshLabels();
  }

  // A shadow tree keeps YouTube's button, typography and form rules out of the card.
  const css = `
    :host{--bg:var(--yt-spec-base-background,#fff);--ink:var(--yt-spec-text-primary,#151515);
      --dim:var(--yt-spec-text-secondary,#606060);--chip:rgba(128,128,128,.16);
      color:var(--ink);font:15px/1.45 Roboto,Arial,sans-serif}
    @media(prefers-color-scheme:dark){:host{--bg:var(--yt-spec-base-background,#101010);
      --ink:var(--yt-spec-text-primary,#f5f5f5);--dim:var(--yt-spec-text-secondary,#bdbdbd)}}
    *{box-sizing:border-box}
    .home{position:fixed;touch-action:pan-y;inset:var(--top,56px) 0 var(--bottom,0px);display:flex;
      background:var(--bg);z-index:2010;overflow:auto;overscroll-behavior:contain}
    dialog{border:0;border-radius:24px;background:var(--bg);color:inherit;width:min(420px,94vw);
      padding:0;max-height:92dvh;overflow:auto;overscroll-behavior:contain}
    dialog::backdrop{background:rgba(0,0,0,.78)}
    section{display:flex;align-items:center;flex-direction:column;gap:15px;text-align:center;
      width:min(100%,510px);margin:auto;padding:24px 16px}
    h1,h2,p{margin:0} h1,h2{font-size:clamp(21px,4vw,28px);line-height:1.18;letter-spacing:-.5px}
    p{color:var(--dim);max-width:380px} .owl{width:94px;height:88px;animation:floatOwl 3.6s ease-in-out infinite}
    @keyframes floatOwl{50%{transform:translateY(-4px)}}
    nav{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:7px}
    button{font:500 14px Roboto,Arial,sans-serif;color:inherit;border:none;border-radius:24px;
      padding:0 15px;background:var(--chip);height:42px}
    button{cursor:pointer}button:enabled:hover{filter:brightness(.87)}
    button:focus-visible{outline:3px solid #399bff;outline-offset:2px}
    .primary{background:var(--ink);color:var(--bg);min-width:160px;font-weight:600}
    button:disabled{opacity:.48;cursor:default}
    .dial{position:relative;width:126px;aspect-ratio:1;display:grid;place-items:center}
    .dial svg{position:absolute;inset:0;width:100%;transform:rotate(-90deg)}
    circle{fill:none;stroke-width:6;stroke:var(--chip)}
    .arc{stroke:#f03;stroke-linecap:round;stroke-dasharray:100;animation:drain var(--time) linear forwards}
    @keyframes drain{to{stroke-dashoffset:100}}
    strong{font-size:34px;font-variant-numeric:tabular-nums;line-height:1}
    small{display:block;color:var(--dim);font-size:12px;margin-top:4px}
    .ready .arc{animation:none;stroke:#28ab61}
    details{font-size:13px;color:var(--dim)}summary{cursor:pointer}
    @media(max-width:480px){section{gap:13px}nav button{font-size:13px;padding:0 11px}
      .owl{width:80px;height:76px}.dial{width:112px}}
    @media(max-height:640px){section{gap:9px;padding:12px}.owl{display:none}.dial{width:92px}strong{font-size:26px}}
  ` + (B.RESPECT_REDUCED_MOTION ? '@media(prefers-reduced-motion:reduce){.owl,.arc{animation:none}}' : '');

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function svg(tag, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    node.append(...children);
    return node;
  }
  function owl() {
    const path = (d, fill) => svg('path',{d,fill});
    const eye = x => svg('g',{},
      svg('circle',{cx:x,cy:41,r:16,style:'fill:white;stroke:#ff7844;stroke-width:3'}),
      svg('circle',{cx:x,cy:41,r:10,style:'fill:#192869;stroke:#ffb62d;stroke-width:4'}),
      svg('circle',{cx:x+3,cy:38,r:3,style:'fill:white;stroke:none'}));
    return svg('svg',{viewBox:'0 0 108 100',class:'owl','aria-hidden':true},
      path('M13 91H95V97H13Z','#82543e'),
      path('M24 30L11 4L39 15Q54 9 69 15L97 4L84 30C106 65 89 91 54 91S2 65 24 30','#3545aa'),
      path('M29 55Q54 36 79 55Q85 90 54 90Q23 90 29 55','#edf1ff'),
      path('M41 65l6 5 6-5 6 5 6-5-6 10-6-5-6 5Z','#96a4da'),
      eye(36),eye(72),path('M48 47L54 43L60 47L54 56Z M31 87h14v7H31Z M63 87h14v7H63Z','#ffad19'));
  }
  function button(text, action, cls) {
    const btn = el('button',text,cls);
    btn.type = 'button';
    btn.onclick = action;
    return btn;
  }
  function go(url) { location.assign(url); }
  function shortcuts(card) {
    const nav = el('nav');
    for (const [show,label,url] of [
      [H.SHOW_SUBSCRIPTIONS,'Subscriptions','/feed/subscriptions'],
      [H.SHOW_WATCH_LATER,'Watch Later','/playlist?list=WL'],
      [H.SHOW_HISTORY,'History','/feed/history'],
    ]) if (show) nav.append(button(label, () => go(url)));
    card.append(nav);
  }

  let gate = null, expiry = 0, lastPath = '', shortId = '';
  let away = false;
  const visible = () => !away && (!B.PAUSE_WHEN_HIDDEN || !document.hidden);
  const hostObserver = new MutationObserver(() => {
    if (gate && !gate.host.isConnected && document.body) {
      document.body.append(gate.host);
      if (gate.shorts) {
        gate.panel.close();
        gate.panel.showModal();
      }
      syncRing();
    }
    if (!style.isConnected && document.head) document.head.append(style);
  });
  function layout() {
    if (!gate || gate.shorts) return;
    const header = $('ytd-masthead,ytm-mobile-topbar-renderer,ytm-mobile-topbar-renderer-v2');
    const nav = mobile && B.KEEP_MOBILE_BOTTOM_NAV && $('ytm-pivot-bar-renderer,ytm-pivot-bar-view-model');
    const top = header?.getBoundingClientRect().bottom;
    const bottom = nav && innerHeight - nav.getBoundingClientRect().top;
    gate.host.style.setProperty('--top', (top > 0 && top < 150 ? top : mobile ? 48 : 56) + 'px');
    gate.host.style.setProperty('--bottom', (bottom > 0 && bottom < 150 ? bottom :
      mobile && B.KEEP_MOBILE_BOTTOM_NAV ? 56 : 0) + 'px');
    for (const item of [header,nav]) if (item) gate.resize?.observe(item);
  }
  function closeGate() {
    if (!gate) return;
    const old = gate;
    gate = null;
    clearTimeout(old.timer);
    old.controller.abort();
    old.resize?.disconnect();
    hostObserver.disconnect();
    if (old.shorts) old.panel.close();
    old.host.remove();
    if (old.shorts) document.documentElement.removeAttribute('yt-shorts-limited');
  }
  function syncRing() {
    const g = gate;
    if (!g || g.done || g.fixed) return;
    g.arc.style.animationPlayState = visible() ? 'running' : 'paused';
    const anim = g.arc.getAnimations?.()[0];
    if (anim) anim.currentTime = g.total - g.left;
  }
  function tick() {
    const g = gate;
    if (!g || g.done || g.fixed) return;
    clearTimeout(g.timer);
    const now = performance.now();
    if (g.last !== null) g.left = Math.max(0,g.left - (now - g.last));
    g.last = visible() ? now : null;
    if (g.shorts) {
      const state = load();
      if (state.lock !== g.lock) { reconcile(state); return; }
      const before = g.left;
      g.left = Math.min(g.left,state.left);
      if (before !== g.left) syncRing();
      // Persist cooldown progress roughly every 5s instead of every 1s tick.
      if (state.left - g.left >= 5000 || (g.left === 0 && state.left > 0)) {
        save({...state,left:g.left});
      }
    }
    const n = Math.ceil(g.left / 1000);
    g.num.textContent = n >= 60 ? Math.floor(n/60) + ':' + String(n%60).padStart(2,'0') : String(n);
    g.unit.textContent = n >= 60 ? 'min : sec' : n === 1 ? 'second' : 'seconds';
    if (!n) {
      g.done = true;
      g.card.classList.add('ready');
      g.unit.textContent = 'ready';
      g.status.textContent = g.shorts ? 'Break complete. Continue or leave Shorts?' : 'Still want to open your feed?';
      g.ok.disabled = false;
    } else if (visible()) {
      g.timer = setTimeout(tick, Math.max(1, Math.ceil(g.left - (n-1)*1000)));
    }
  }
  function show(state = null) {
    const shorts = !!state;
    if (!document.body) return;
    if (gate && gate.shorts === shorts && (!shorts || gate.lock === state.lock)) return;
    closeGate();
    const host = el('div');
    host.id = shorts ? 'yt-shorts-limit-root' : 'yt-gate-root';
    const root = host.attachShadow({mode:'open'});
    const panel = el(shorts ? 'dialog' : 'div',null,shorts ? '' : 'home');
    if (!shorts) panel.setAttribute('role','region');
    const card = el('section');
    const title = shorts ? (state.reason === 'time' ? 'Time for a Shorts break' :
      'You’ve scrolled ' + S.MAX_SCROLLS + (S.MAX_SCROLLS === 1 ? ' time' : ' times')) : 'What did you come here to do?';
    panel.setAttribute('aria-label',title);
    const owlEl = owl();
    card.append(owlEl, el(shorts ? 'h2' : 'h1',title), el('p',shorts ?
      'Take a moment to decide what you want to watch next.' :
      'Find a specific video or pick up where you left off.'));
    if (!shorts) shortcuts(card);
    const total = shorts ? state.total : H.COUNTDOWN_SECONDS*1000;
    const dial = el('div',null,'dial'), num = el('strong'), unit = el('small'), count = el('div');
    const circle = {cx:50,cy:50,r:45,pathLength:100};
    const arc = svg('circle',{...circle,class:'arc'});
    dial.style.setProperty('--time',total+'ms');
    count.append(num,unit);
    dial.append(svg('svg',{viewBox:'0 0 100 100','aria-hidden':true},svg('circle',circle),arc),count);
    const status = el('p',shorts ? 'You can leave Shorts at any time.' : 'Your feed stays closed until you choose to open it.');
    status.setAttribute('role','status');
    const ok = button(shorts ? 'Continue watching' + (S.MAX_SCROLLS ? ' ('+S.MAX_SCROLLS+' more)' : '') : 'Open my feed',proceed,'primary');
    ok.disabled = true;
    const actions = el('nav');
    if (shorts) actions.append(button('Leave Shorts',() => {stat('exits');go('/feed/subscriptions');}));
    actions.append(ok);
    const fixed = !shorts && focusHome;
    if (fixed) card.append(el('p','Focus mode is on. Your home feed is hidden.'));
    else card.append(dial,status,actions);
    if (T.ENABLED) {
      const details = el('details');
      details.append(el('summary','Today’s activity'));
      details.ontoggle = () => {
        if (!details.open) return;
        const data = read(local,statsKey,{})[day()] || {};
        details.querySelector('p')?.remove();
        details.append(el('p', ['visits','unlocks','shorts','breaks','exits'].map(k => (data[k]||0)+' '+k).join(' · ') +
          ' · '+Math.floor((data.watchMs||0)/1000)+'s watched'));
      };
      card.append(details);
    }
    panel.append(card);
    root.append(el('style',css),panel);
    if (document.hidden) owlEl.style.animationPlayState = 'paused';
    const controller = new AbortController();
    gate = {shorts,host,panel,card,owlEl,num,unit,arc,status,ok,controller,fixed,lock:state?.lock,
      total,left:state?.left ?? total,last:null,done:false};
    if (shorts) document.documentElement.setAttribute('yt-shorts-limited','');
    document.body.append(host);
    hostObserver.observe(document.body,{childList:true});
    if (document.head) hostObserver.observe(document.head,{childList:true});
    if (shorts) {
      playing = null;
      pending = 0;
      panel.oncancel = e => e.preventDefault();
      panel.showModal();
      const opts = {signal:controller.signal,capture:true,passive:false};
      const block = e => {
        if (e.composedPath().includes(panel)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      for (const type of ['wheel','touchmove']) window.addEventListener(type,block,opts);
      window.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
          return;
        }
        if (['ArrowUp','ArrowDown','PageUp','PageDown','j','k','J','K','Home','End','Escape'].includes(e.key)) {
          e.preventDefault(); e.stopImmediatePropagation();
        }
      },opts);
      if (S.PAUSE_VIDEO) holdPlayback(gate);
    } else {
      if (window.ResizeObserver) gate.resize = new ResizeObserver(layout);
      window.addEventListener('resize',layout,{signal:controller.signal});
      layout();
    }
    tick();
    syncRing();
  }
  // A play event is asynchronous. Pausing only from that event lets the
  // player advance a frame on every retry. Hold requests before playback starts.
  function holdPlayback(g) {
    const {signal} = g.controller;
    const proto = HTMLMediaElement.prototype;
    const original = proto.play;
    const held = new Set();
    const active = () => gate === g && !signal.aborted && !!currentId();
    const isVideo = v => v instanceof HTMLVideoElement;
    // One pending result avoids tight retries from callers that await play().
    // Never replay queued requests, including those from off-screen Shorts.
    let cancel;
    const blocked = new Promise((_, reject) => { cancel = reject; });
    blocked.catch(() => {});
    function guardedPlay(...args) {
      if (!active() || !isVideo(this)) return original.apply(this,args);
      held.add(this);
      return blocked;
    }
    try { proto.play = guardedPlay; } catch (err) { log(err); }
    signal.addEventListener('abort', () => {
      // Keep any other extension's later wrapper intact.
      try { if (proto.play === guardedPlay) proto.play = original; } catch (err) { log(err); }
      cancel(new DOMException('Shorts playback interrupted by Intent Gate', 'AbortError'));
      held.clear();
    }, {once:true});

    function stop(v) {
      if (!active() || !isVideo(v)) return;
      if (v.paused && !v.autoplay) return;
      held.add(v);
      // pause() also cancels pending native autoplay during a source change.
      try { v.pause(); } catch (err) { log(err); }
    }
    // Fallback for native autoplay, cached play methods and player replacements.
    for (const type of ['loadstart','play','playing']) {
      window.addEventListener(type, event => stop(event.target), {capture:true,signal});
    }
    for (const v of document.querySelectorAll('video')) {
      if (!v.paused) {
        held.add(v);
        const player = v.closest('.html5-video-player, #movie_player');
        try { player?.pauseVideo?.(); } catch (err) { log(err); }
      }
      stop(v);
    }
    g.resumeTarget = () => {
      // The third-party player may replace or preload videos behind the modal.
      // Prefer the active reel, then the most visible connected candidate.
      let best = null, score = -1;
      for (const v of held) {
        if (!v.isConnected || v.ended || v.closest('[hidden],[aria-hidden="true"]')) continue;
        const r = v.getBoundingClientRect();
        const width = Math.min(innerWidth,r.right) - Math.max(0,r.left);
        const height = Math.min(innerHeight,r.bottom) - Math.max(0,r.top);
        if (width <= 0 || height <= 0) continue;
        const reel = v.closest('ytd-reel-video-renderer[is-active],ytm-reel-video-renderer[is-active]');
        const rank = (reel ? innerWidth * innerHeight : 0) + width * height;
        if (rank >= score) { best = v; score = rank; }
      }
      return best;
    };
  }
  function proceed() {
    if (!gate?.done) return;
    if (gate.shorts) {
      const st = load();
      if (st.lock !== gate.lock || st.left > 0) return reconcile(st);
      const video = S.RESUME_AFTER_CONTINUE && gate.resumeTarget?.();
      save({...fresh(),level:st.level});
      closeGate();
      if (video?.isConnected && currentId()) {
        try { video.play()?.catch(log); } catch (err) { log(err); }
      }
    } else {
      stat('unlocks');
      write(session,homeKey,Date.now());
      closeGate();
      route();
    }
  }

  // Counters and the current break are shared within a single YouTube origin.
  const currentId = () => location.pathname.match(/^\/shorts\/([^/]+)/)?.[1] || '';
  const fresh = () => ({steps:0,watch:0,level:0,at:Date.now(),lock:'',left:0,total:0});
  function load() {
    const st = read(store,shortKey,fresh());
    // Migrate a longer progressive cooldown left by an older version.
    const cap = (S.COOLDOWNS[0] ?? 30) * 1000;
    if (st.lock && !S.PROGRESSIVE_COOLDOWN && st.total > cap) {
      const elapsed = st.total - st.left;
      return {...st, total:cap, left:Math.max(0,cap-elapsed)};
    }
    return st;
  }
  function save(st) { write(store,shortKey,{...st,at:Date.now()}); }
  function reconcile(st) {
    if (!shortId || !S.ENABLED) return;
    if (st.lock) {
      if (gate?.lock !== st.lock) show(st);
      else if (st.left < gate.left) { gate.left = st.left; gate.last = null; tick(); syncRing(); }
    } else if (gate?.shorts) closeGate();
  }
  function advance(steps, ms) {
    const st = load();
    if (st.lock) return reconcile(st);
    st.steps += steps;
    st.watch += ms;
    if (ms) stat('watchMs',ms);
    const time = S.MAX_WATCH_SECONDS > 0 && st.watch >= S.MAX_WATCH_SECONDS*1000;
    if (time || (S.MAX_SCROLLS > 0 && st.steps >= S.MAX_SCROLLS)) {
      const i = S.PROGRESSIVE_COOLDOWN ? Math.min(st.level,S.COOLDOWNS.length-1) : 0;
      st.total = st.left = (S.COOLDOWNS[i] ?? 30)*1000;
      st.level++;
      st.reason = time ? 'time' : 'scroll';
      st.lock = Date.now() + '-' + Math.random();
      stat('breaks');
    }
    save(st);
    reconcile(st);
  }
  // Sample actual playing time at media events. No timer on ordinary watch pages.
  let playing = null, since = 0, pending = 0;
  function flush(stop = true) {
    const now = performance.now();
    if (playing && !gate?.shorts) pending += Math.min(1500, Math.max(0,now-since));
    since = now;
    if (stop) playing = null;
    if ((stop || pending >= 5000) && pending && shortId && !gate?.shorts) {
      const ms = Math.round(pending);
      pending = 0;
      advance(0,ms);
    }
    if (gate?.shorts) { playing = null; pending = 0; }
  }
  function media(e) {
    const v = e.target;
    if (!shortId || !(v instanceof HTMLVideoElement) || gate?.shorts || !visible()) return;
    if (['pause','waiting','ended','seeking','emptied'].includes(e.type)) {
      if (v === playing) flush();
    } else if (!v.paused && !v.ended && !v.seeking && v.readyState >= 2) {
      if (playing !== v) { flush(); playing = v; since = performance.now(); }
      else flush(false);
    }
  }
  function checkpoint() {
    if (!shortId) return;
    flush();
    const st = load();
    if (gate?.shorts && gate.lock === st.lock && st.left > gate.left) {
      save({...st, left: gate.left});
    } else {
      save(st);
    }
  }
  function visibility() {
    if (gate) gate.owlEl.style.animationPlayState = !document.hidden && !away ? 'running' : 'paused';
    if (!visible()) checkpoint();
    tick();
    syncRing();
    if (!document.hidden && !away) route();
  }
  function autoplay() {
    if (!option('DISABLE_AUTOPLAY') || location.pathname !== '/watch') return;
    if (F.ENABLED && F.ALLOW_PLAYLISTS && new URLSearchParams(location.search).has('list')) return;
    const toggle = $('.ytp-autonav-toggle-button[aria-checked="true"],ytm-autonav-toggle-button-renderer [aria-checked="true"],ytm-autonav-toggle-button-renderer [aria-pressed="true"]');
    if (toggle) toggle.click();
  }
  function route() {
    if (!document.documentElement || away) return;
    if (!style.isConnected && document.head) document.head.append(style);
    const path = location.pathname, id = currentId();
    const wasHome = lastPath === '/';
    lastPath = path;
    if (path !== '/') barMount.disconnect();
    clearTimeout(expiry);
    if (id && (S.REDIRECT || focusShorts)) {
      location.replace('/watch?v='+encodeURIComponent(id));
      return;
    }
    if (shortId && shortId !== id) {
      if (gate?.shorts) tick();
      checkpoint();
    }
    const previous = shortId;
    shortId = S.ENABLED ? id : '';
    if (!shortId && gate?.shorts) closeGate();
    if (path === '/' && (H.ENABLED || focusHome)) {
      if (!wasHome) stat('visits');
      const opened = Number(read(session,homeKey,0));
      const left = opened + H.UNLOCK_TTL_MINUTES*60000 - Date.now();
      if (!focusHome && opened && (!H.UNLOCK_TTL_MINUTES || left > 0)) {
        closeGate();
        if (H.UNLOCK_TTL_MINUTES) expiry = setTimeout(route,Math.min(left,2147483647));
      } else {
        show();
        layout();
      }
    } else {
      if (gate && !gate.shorts) closeGate();
    }
    if (shortId) {
      if (!previous) {
        const st = load();
        if (S.RESET_MINUTES && Date.now()-st.at >= S.RESET_MINUTES*60000) save(fresh());
      }
      if (previous !== shortId) {
        stat('shorts');
        if (previous) advance(1,0);
      }
      reconcile(load());
    }
    if (path === '/watch') autoplay();
    log(path);
  }
  function boot() {
    route();
    findBars();
    // Avoid wrapping YouTube's history methods in modern browsers.
    if (!window.navigation?.addEventListener) for (const name of ['pushState','replaceState']) {
      const original = history[name];
      try {
        history[name] = function(...args) {
          const result = original.apply(this,args);
          try { route(); } catch (error) { console.warn('[yt-gate]',error); }
          return result;
        };
      } catch (error) { log(error); }
    }
    window.navigation?.addEventListener?.('currententrychange',route);
    for (const name of ['popstate','yt-navigate-finish','yt-page-data-updated','state-navigatefinish','DOMContentLoaded','load']) {
      window.addEventListener(name, e => {
        if (name === 'load' && e.target !== document) return;
        route();
        findBars();
      },true);
    }
    for (const tag of ['ytm-pivot-bar-renderer','ytd-guide-renderer','ytd-mini-guide-renderer']) {
      if (hideNav) customElements.whenDefined(tag).then(() => requestAnimationFrame(findBars));
    }
    if (S.ENABLED) for (const type of ['playing','timeupdate','waiting','pause','ended','seeking','emptied'])
      document.addEventListener(type,media,true);
    if (option('DISABLE_AUTOPLAY')) document.addEventListener('playing',autoplay,true);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',() => { away = true; visibility(); });
    window.addEventListener('pageshow',() => { away = false; visibility(); findBars(); });
    if (store && store === local) window.addEventListener('storage',e => {
      if (e.key === shortKey && shortId) reconcile(load());
    });
  }
  if (document.documentElement) boot();
  else {
    const observer = new MutationObserver(() => {
      if (document.documentElement) { observer.disconnect(); boot(); }
    });
    observer.observe(document,{childList:true});
  }
})();
