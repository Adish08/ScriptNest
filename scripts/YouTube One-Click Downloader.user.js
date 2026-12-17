// ==UserScript==
// @name         YouTube One-Click Downloader (Mobile + Desktop)
// @namespace    https://github.com/adish08
// @version      9.1.1
// @description  Outlined player control, MP3/MP4 service handoff, clean links and Share shortcuts.
// @author       adish08
// @license      MIT
// @match        https://m.youtube.com/*
// @match        https://www.youtube.com/*
// @match        https://cnvmp3.top/*
// @match        https://www.cnvmp3.top/*
// @match        https://downr.org/*
// @match        https://www.downr.org/*
// @run-at       document-idle
// @noframes
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_openInTab
// @grant        GM_getValue
// @grant        GM_setValue
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTQiIGZpbGw9IiNmZjAwMzMiLz48cGF0aCBkPSJNMzIgMTR2MjJNMjMgMjdsOSA5IDktOU0xNiA0NHY0YTQgNCAwIDAwNCA0aDI0YTQgNCAwIDAwNC00di00IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PC9zdmc+
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20One-Click%20Downloader.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20One-Click%20Downloader.user.js
// ==/UserScript==

(() => {
  'use strict';
  if (document.documentElement.hasAttribute('data-sn-download')) return;
  document.documentElement.dataset.snDownload = '9';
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

  const services = {cnvmp3:'cnvmp3.top', downr:'downr.org'};
  const hostName = location.hostname.replace(/^www\./,'');
  const service = Object.keys(services).find(k => services[k] === hostName);
  if (service) { handleJob(service); return; }
  const names = {cnvmp3:'CnvMP3',downr:'Downr'};
  let provider = 'cnvmp3';
  try { if (GM_getValue('ydh_service_v2') === 'downr') provider = 'downr'; } catch {}
  const arrow = 'M12 3.5v12m-5-5 5 5 5-5M5 19.5h14';
  const button = document.createElement('button');
  button.append(icon(arrow,24,1.9));
  button.title = 'Download audio or video';
  button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-haspopup','dialog');
  button.onclick = () => open(button);

  function url() {
    const id = location.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1] ||
      new URLSearchParams(location.search).get('v');
    return mode() && /^[\w-]{11}$/.test(id || '') ? 'https://www.youtube.com/watch?v='+id : '';
  }
  const ui = () => fullscreen() || document.body;
  function notify(message) {
    const el = document.createElement('div');
    el.setAttribute('role','status');
    el.style.cssText = 'position:fixed;z-index:2147483647;bottom:8%;left:50%;transform:translateX(-50%);' +
      'font:14px system-ui;color:white;background:#222;padding:10px 16px;border-radius:18px;pointer-events:none';
    el.textContent = message;
    ui().append(el);
    setTimeout(() => el.remove(),2400);
  }
  async function copy(link) {
    try {
      if (typeof GM_setClipboard === 'function') await GM_setClipboard(link,'text');
      else await navigator.clipboard.writeText(link);
      return true;
    } catch { return false; }
  }
  let dialog, openedUrl, lastLaunch = 0;
  function close() {
    dialog?.remove();
    dialog = null;
    button.setAttribute('aria-expanded','false');
  }
  function swap() {
    provider = provider === 'downr' ? 'cnvmp3' : 'downr';
    try { GM_setValue('ydh_service_v2',provider); } catch {}
    if (dialog) dialog.querySelector('.switch').textContent = names[provider]+' ⇄';
    else notify(names[provider]);
  }
  function launch(kind) {
    const link = url();
    if (!link || Date.now()-lastLaunch < 1200) return;
    lastLaunch = Date.now();
    const job = {id:provider,url:link,kind,ts:lastLaunch};
    // Bind the payload to this tab's fragment so unrelated visits cannot consume it.
    const dest = 'https://'+services[provider]+'/#ydh='+encodeURIComponent(JSON.stringify(job));
    const copied = copy(link);
    try { GM_openInTab(dest,{active:true,insert:true}); }
    catch { window.open(dest,'_blank','noopener,noreferrer'); }
    copied.then(ok => notify(ok ? 'Link copied' : 'Clipboard unavailable'));
  }
  function action(key) {
    if (key === 's') return swap();
    close();
    if (key === 'c') copy(url()).then(ok => notify(ok ? 'Clean link copied' : 'Copy failed'));
    if (key === '1' || key === '2') launch(key === '1' ? 'audio' : 'video');
  }
  function open(anchor) {
    if (!url()) return;
    close();
    openedUrl = url();
    const panel = dialog = document.createElement('div');
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-label','Download options');
    panel.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0004;pointer-events:auto';
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;box-sizing:border-box;width:min(260px,94vw);max-height:94dvh;overflow:auto;' +
      'background:rgba(27,27,30,.96);backdrop-filter:blur(20px);border:1px solid #ffffff24;padding:8px;' +
      'border-radius:20px;box-shadow:0 12px 42px #0008;color:white;font:500 14px system-ui';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:4px 8px 8px;border-bottom:1px solid #ffffff20';
    head.textContent = 'Download';
    const pill = document.createElement('button');
    pill.className = 'switch';
    pill.title = 'Switch service (S)';
    pill.style.cssText = 'border:0;background:#ffffff18;border-radius:18px;color:white;padding:8px;cursor:pointer;font:500 13px system-ui';
    pill.textContent = names[provider]+' ⇄';
    pill.onclick = swap;
    head.append(pill);
    box.append(head);
    for (const [key,label,path,color] of [
      ['1','Audio (MP3)','M10 17V5l10-2v12M10 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0','#ff766e'],
      ['2','Video (MP4)','M3 5h13v14H3zM16 10l5-3v10l-5-3','#69baff'],
      ['c','Copy clean link','M8 8h12v13H8zM4 16V3h11','white']
    ]) {
      const item = document.createElement('button');
      item.type = 'button';
      item.style.cssText = 'display:flex;align-items:center;gap:14px;width:100%;border:0;border-radius:12px;' +
        'padding:14px;background:transparent;color:white;font:inherit;cursor:pointer';
      item.onpointerenter = () => item.style.background = '#ffffff12';
      item.onpointerleave = () => item.style.background = 'transparent';
      const glyph = icon(path,21);
      glyph.style.color = color;
      item.append(glyph,label);
      item.title = key.toUpperCase();
      item.onclick = () => action(key);
      box.append(item);
    }
    panel.append(box);
    panel.onclick = e => { e.stopPropagation(); if (e.target === panel) close(); };
    for (const name of ['pointerdown','pointerup','touchstart','touchend']) panel.addEventListener(name,e => e.stopPropagation());
    ui().append(panel);
    button.setAttribute('aria-expanded','true');
    const r = anchor ? rect(anchor) : {left:innerWidth/2,width:0,bottom:(innerHeight-box.offsetHeight)/2};
    box.style.left = Math.max(4,Math.min(innerWidth-box.offsetWidth-8,r.left+r.width/2-box.offsetWidth/2))+'px';
    box.style.top = Math.max(4,Math.min(innerHeight-box.offsetHeight-8,r.bottom+5))+'px';
    box.children[1].focus({preventScroll:true});
  }
  for (const name of ['popstate','yt-navigate-start','fullscreenchange','webkitfullscreenchange','orientationchange']) {
    window.addEventListener(name,close,true);
  }
  window.addEventListener('keydown',e => {
    if (!url() || e.ctrlKey || e.metaKey || e.target.closest?.('input,textarea,[contenteditable=true]')) return;
    const key = e.key.toLowerCase();
    if (e.altKey && e.shiftKey && e.code === 'KeyD') open();
    else if (dialog && !e.altKey && ['escape','1','2','s','c'].includes(key)) action(key);
    else return;
    e.stopPropagation();
    e.preventDefault();
  },true);

  let press, timer, blocked, until = 0, titleTime = 0;
  const label = el => (el?.getAttribute('aria-label') || el?.textContent || '').trim();
  document.addEventListener('pointerdown',e => {
    clearTimeout(timer);
    if (!url() || dialog || e.button !== 0) return;
    const share = e.target.closest('button,[role=button],ytm-button-renderer');
    if (!/^share\b/i.test(label(share)) || share.closest('ytd-comment-thread-renderer,ytm-comment-thread-renderer')) return;
    press = e;
    timer = setTimeout(() => {
      if (!share.isConnected) return;
      blocked = share;
      until = Date.now()+1100;
      open(share);
    },550);
  },true);
  document.addEventListener('pointermove',e => {
    if (press && Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>12) clearTimeout(timer);
  },true);
  for (const t of ['pointerup','pointercancel','scroll','yt-navigate-start']) {
    document.addEventListener(t,() => { clearTimeout(timer); press = null; },true);
  }
  document.addEventListener('click',e => {
    if (!url() || dialog?.contains(e.target)) return;
    const target = e.target;
    if (Date.now()<until && blocked?.contains(target)) {
      e.preventDefault(); e.stopImmediatePropagation(); blocked = null; return;
    }
    const native = target.closest('ytd-download-button-renderer,ytd-menu-service-item-download-renderer');
    const el = target.closest('button,[role=button],[role=menuitem],ytm-menu-item,yt-list-item-view-model');
    if (native || (label(el).toLowerCase() === 'download' &&
        el.closest('ytd-watch-metadata,ytm-slim-video-action-bar-renderer,.slim-video-action-bar-actions,ytm-bottom-sheet-renderer,ytd-popup-container'))) {
      e.preventDefault(); e.stopImmediatePropagation(); open(native || el); return;
    }
    const title = target.closest('.slim-video-information-title,.slim-video-metadata-header');
    if (title && !el) {
      if (Date.now()-titleTime < 350) { e.preventDefault(); e.stopPropagation(); open(title); }
      titleTime = Date.now();
    }
  },true);
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Download MP3',() => launch('audio'));
    GM_registerMenuCommand('Download MP4',() => launch('video'));
    GM_registerMenuCommand('Switch service',swap);
  }
  install(button,2,() => { if (dialog && url() !== openedUrl) close(); });

  // Only submit a recognized conversion form after confirming its format.
  async function handleJob(id) {
    if (!location.hash.startsWith('#ydh=')) return;
    let job;
    try {
      job = JSON.parse(decodeURIComponent(location.hash.slice(5)));
      history.replaceState(history.state,'',location.pathname+location.search);
    } catch { return; }
    if (job?.id !== id || !['audio','video'].includes(job.kind) ||
        !Number.isFinite(job.ts) || Math.abs(Date.now()-job.ts)>120000 ||
        !/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(job.url)) return;
    const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
    const format = job.kind === 'audio' ? /^(mp3|audio)$/i : /^(mp4|video)$/i;
    const quality = job.kind === 'audio' ? /^320\s*(kbps|kb\/s)$/i : /^1080p$/i;
    const field = () => all('input[type=url],input[type=text],input[type=search],input:not([type]),textarea')
      .find(el => !el.disabled && !el.readOnly && el.getClientRects().length &&
        /url|link|youtube|paste|http/i.test([el.type,el.placeholder,el.id,el.name,el.getAttribute('aria-label')].join(' ')));
    for (let i=0;i<60 && !field();i++) await sleep(250);
    if (!field()) return;
    await sleep(400);
    function choose(pattern, category) {
      for (const select of all('select')) {
        const options = [...select.options];
        if (!options.some(o => category.test(o.text.trim()))) continue;
        const option = options.find(o => pattern.test(o.text.trim()) || pattern.test(o.value.trim()));
        if (!option || option.disabled) continue;
        select.selectedIndex = option.index;
        for (const t of ['input','change']) select.dispatchEvent(new Event(t,{bubbles:true}));
        return true;
      }
      return false;
    }
    async function pick(pattern, category) {
      if (choose(pattern,category)) return true;
      const items = () => all('button,label,[role=tab],[role=radio],[role=option],[role=button],li,span,div')
        .filter(el => el.children.length <= 1 && visible(el) && category.test(el.textContent.trim()));
      const first = items()[0];
      if (!first) return false;
      const match = () => items().find(el => pattern.test(el.textContent.trim()));
      if (match() === first && items().length === 1) return true;
      if (!match()) { first.click(); await sleep(350); }
      const item = match();
      if (!item) { first.click(); return false; }
      item.click();
      await sleep(300);
      return true;
    }
    const ready = await pick(format,/^(mp3|mp4|audio|video)$/i);
    await sleep(300);
    if (ready && id === 'cnvmp3') await pick(quality,job.kind === 'audio' ? /^\d+\s*(kbps|kb\/s)$/i : /^\d+p$/i);
    const input = field();
    if (!input || (input.value && input.value !== job.url)) return;
    const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto,'value').set.call(input,job.url);
    for (const t of ['input','change']) input.dispatchEvent(new Event(t,{bubbles:true}));
    if (!ready) return;
    await sleep(450);
    const scope = input.closest('form') || input.parentElement?.parentElement;
    if (!scope || input.value !== job.url) return;
    const submit = all('button,[role=button],input[type=submit]',scope).find(b =>
      visible(b) && !b.disabled && /^(convert|download|fetch|start|get video|search)( now)?$/i.test((b.textContent || b.value || b.getAttribute('aria-label') || '').trim()));
    submit?.click();
  }
})();
