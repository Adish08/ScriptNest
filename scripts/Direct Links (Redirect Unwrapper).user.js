// ==UserScript==
// @name         Direct Links (Redirect Unwrapper)
// @namespace    https://github.com/adish08/scriptnest/direct-links
// @version      1.0.0
// @description  Unwraps common outbound redirect links (YouTube, Facebook, Instagram, Reddit, LinkedIn, Steam, Outlook, VK, Google) on hover and click.
// @author       Adish08
// @license      MIT
// @homepageURL  https://github.com/Adish08/ScriptNest
// @supportURL   https://github.com/Adish08/ScriptNest/issues
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Direct%20Links%20%28Redirect%20Unwrapper%29.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Direct%20Links%20%28Redirect%20Unwrapper%29.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJiZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiMwZWE1ZTkiLz48c3RvcCBvZmZzZXQ9IjEwMCUiIHN0b3AtY29sb3I9IiMwMzY5YTEiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNiIgZmlsbD0idXJsKCNiZykiLz48cmVjdCB4PSIxIiB5PSIxIiB3aWR0aD0iNjIiIGhlaWdodD0iNjIiIHJ4PSIxNSIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utb3BhY2l0eT0iLjE4IiBzdHJva2Utd2lkdGg9IjEuNSIvPjxnIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSI0LjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTE3IDQ3TDQ1IDE5Ii8+PHBhdGggZD0iTTI3IDE5aDE4djE4Ii8+PC9nPjxjaXJjbGUgY3g9IjE5IiBjeT0iMjEiIHI9IjQiIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iLjQ1Ii8+PC9zdmc+
// @match        *://*/*
// @run-at       document-start
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const RULES = [
    [/^(www\.|m\.)?youtube\.com$/i, '/redirect', ['q']],
    [/^(l|lm)\.facebook\.com$/i, '/l.php', ['u']],
    [/^l\.instagram\.com$/i, '/', ['u']],
    [/^out\.reddit\.com$/i, '/', ['url']],
    [/^(www\.)?linkedin\.com$/i, '/redir/redirect', ['url']],
    [/^vk\.com$/i, '/away.php', ['to']],
    [/^steamcommunity\.com$/i, '/linkfilter/', ['u', 'url']],
    [/\.safelinks\.protection\.outlook\.com$/i, '/', ['url']],
    [/^(www\.|m\.)?google\.[a-z.]+$/i, '/url', ['q', 'url']]
  ];

  function unwrapUrl(href) {
    let url;
    try { url = new URL(href, location.href); } catch { return null; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

    for (const [hostRe, pathPrefix, params] of RULES) {
      if (!hostRe.test(url.hostname) || !url.pathname.startsWith(pathPrefix)) continue;
      for (const key of params) {
        const raw = url.searchParams.get(key);
        if (!raw) continue;
        try {
          const target = new URL(raw);
          if (target.protocol === 'http:' || target.protocol === 'https:') {
            return target.href;
          }
        } catch {}
      }
    }
    return null;
  }

  function handle(e) {
    const a = e.target?.closest?.('a[href]');
    if (!a) return;
    const direct = unwrapUrl(a.href);
    if (!direct) return;
    a.href = direct;
    // Clear framework-specific redirect attributes where present.
    a.removeAttribute('data-saferedirecturl');
    a.removeAttribute('data-lynx-uri');
  }

  for (const type of ['pointerover', 'pointerdown', 'click', 'auxclick', 'contextmenu']) {
    document.addEventListener(type, handle, true);
  }
})();
