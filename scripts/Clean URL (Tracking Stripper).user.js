// ==UserScript==
// @name         Clean URL (Tracking Stripper)
// @namespace    https://github.com/adish08/scriptnest/clean-url
// @version      1.0.0
// @description  Strips common tracking parameters (utm_*, fbclid, gclid, igsh, si on YouTube/Spotify, etc.) from the address bar.
// @author       Adish08
// @license      MIT
// @homepageURL  https://github.com/Adish08/ScriptNest
// @supportURL   https://github.com/Adish08/ScriptNest/issues
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Clean%20URL%20%28Tracking%20Stripper%29.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Clean%20URL%20%28Tracking%20Stripper%29.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJiZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiMxMGI5ODEiLz48c3RvcCBvZmZzZXQ9IjEwMCUiIHN0b3AtY29sb3I9IiMwNDc4NTciLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNiIgZmlsbD0idXJsKCNiZykiLz48cmVjdCB4PSIxIiB5PSIxIiB3aWR0aD0iNjIiIGhlaWdodD0iNjIiIHJ4PSIxNSIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utb3BhY2l0eT0iLjE4IiBzdHJva2Utd2lkdGg9IjEuNSIvPjxnIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSI0LjYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCI+PHBhdGggZD0iTTI3IDM3bDEwLTEwIi8+PHBhdGggZD0iTTI0IDMxbC00IDRhNyA3IDAgMDAxMCAxMGw0LTQiLz48cGF0aCBkPSJNNDAgMzNsNC00YTcgNyAwIDAwLTEwLTEwbC00IDQiLz48L2c+PHBhdGggZD0iTTQ4IDExbDEuNyA0LjNMNTQgMTdsLTQuMyAxLjdMNDggMjNsLTEuNy00LjNMNDIgMTdsNC4zLTEuN1oiIGZpbGw9IiNmZmYiLz48L3N2Zz4=
// @match        *://*/*
// @run-at       document-start
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const GLOBAL_PARAMS = new Set([
    'fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid', 'yclid',
    'twclid', 'ttclid', 'li_fat_id', 'epik', 'wickedid',
    'mc_cid', 'mc_eid', 'mkt_tok', 'vero_id', 'vero_conv',
    'oly_anon_id', 'oly_enc_id', '_hsenc', '_hsmi',
    'igshid', 'igsh', 'ref_src', 'ref_url', 's_kwcid', 'spm'
  ]);

  const HOST_PARAMS = [
    [/(^|\.)(youtube\.com|youtu\.be)$/i, new Set(['si', 'feature', 'pp'])],
    [/(^|\.)spotify\.com$/i, new Set(['si', 'nd'])]
  ];

  function shouldStrip(key, hostParams) {
    const k = key.toLowerCase();
    return k.startsWith('utm_') || GLOBAL_PARAMS.has(k) || hostParams.some(set => set.has(k));
  }

  function cleanCurrentUrl() {
    if (!location.search) return;
    const host = location.hostname;
    const hostParams = HOST_PARAMS.filter(([re]) => re.test(host)).map(([, set]) => set);
    const url = new URL(location.href);
    let changed = false;

    for (const key of [...url.searchParams.keys()]) {
      if (shouldStrip(key, hostParams)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }

    if (changed) {
      try {
        history.replaceState(history.state, '', url.href);
      } catch {}
    }
  }

  cleanCurrentUrl();
  window.navigation?.addEventListener?.('currententrychange', cleanCurrentUrl);
  window.addEventListener('popstate', cleanCurrentUrl);
})();
