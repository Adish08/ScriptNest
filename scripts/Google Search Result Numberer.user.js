// ==UserScript==
// @name         Google Search Result Numberer
// @namespace    https://github.com/adish08
// @version      1.2.2
// @description  Numbers organic Google search results (1, 2, 3...) on both Desktop and Mobile.
// @author       Adish08
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Google%20Search%20Result%20Numberer.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Google%20Search%20Result%20Numberer.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTYiIGZpbGw9IiMyNTYzZWIiLz48ZyBmb250LWZhbWlseT0ic3lzdGVtLXVpLC1hcHBsZS1zeXN0ZW0sUm9ib3RvLEFyaWFsLHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSI4MDAiIGZvbnQtc2l6ZT0iMTMuNSIgZmlsbD0iI2ZmZiIgdGV4dC1hbmNob3I9Im1pZGRsZSI+PHRleHQgeD0iMTYiIHk9IjIzIj4xPC90ZXh0Pjx0ZXh0IHg9IjE2IiB5PSIzNyIgb3BhY2l0eT0iMC44NSI+MjwvdGV4dD48dGV4dCB4PSIxNiIgeT0iNTEiIG9wYWNpdHk9IjAuNjUiPjM8L3RleHQ+PC9nPjxnIGZpbGw9IiNmZmYiPjxyZWN0IHg9IjI1IiB5PSIxNSIgd2lkdGg9IjI2IiBoZWlnaHQ9IjYiIHJ4PSIzIi8+PHJlY3QgeD0iMjUiIHk9IjI5IiB3aWR0aD0iMjIiIGhlaWdodD0iNiIgcng9IjMiIG9wYWNpdHk9IjAuODUiLz48cmVjdCB4PSIyNSIgeT0iNDMiIHdpZHRoPSIxNyIgaGVpZ2h0PSI2IiByeD0iMyIgb3BhY2l0eT0iMC42NSIvPjwvZz48L3N2Zz4=
// @include      /^https?:\/\/(www\.|m\.)?google\.[a-z.]+\/search/
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const ATTR = 'data-gsrn';

  // Desktop uses <h3>; Mobile uses [role="heading"][aria-level="3"] inside #rso, #search, or #main
  const HEADINGS = [
    '#rso h3',
    '#search h3',
    '#rso [role="heading"][aria-level="3"]',
    '#search [role="heading"][aria-level="3"]',
    '#main [role="heading"][aria-level="3"]'
  ].join(', ');

  // Exclude ads, People Also Ask, carousels, top stories, and knowledge panels
  const EXCLUDED = [
    '#tads',
    '#tadsb',
    '#bottomads',
    '#taw',
    '[data-text-ad]',
    '.related-question-pair',
    'g-section-with-header',
    'g-scrolling-carousel',
    '[data-initq]',
    'kp-wholepage'
  ].join(', ');

  const style = document.createElement('style');
  style.textContent = `
    [${ATTR}]::before {
      content: attr(${ATTR}) ". ";
      color: #1a73e8;
      font-weight: bold;
      margin-right: 4px;
    }
    @media (prefers-color-scheme: dark) {
      [${ATTR}]::before { color: #8ab4f8; }
    }
  `;
  (document.head || document.documentElement).appendChild(style);

  function getStartIndex() {
    const start = parseInt(new URLSearchParams(location.search).get('start'), 10);
    return (Number.isNaN(start) ? 0 : Math.max(0, start)) + 1;
  }

  function isOrganic(heading, seenAnchors) {
    if (heading.closest(EXCLUDED)) return false;

    // Ignore headings that contain another heading inside them (occasionally happens on desktop/mobile wrappers)
    if (heading.querySelector('h3, [role="heading"][aria-level="3"]')) return false;

    const a = heading.closest('a');
    if (!a || !a.href || seenAnchors.has(a)) return false;

    // Skip video thumbnail overlays or image cards that contain duration/badge text alongside headings
    if (!heading.textContent || !heading.textContent.trim()) return false;

    let url;
    try {
      url = new URL(a.href, location.href);
    } catch (_) {
      return false;
    }

    // Allow external links or Google's "/url" redirect path
    const isExternal = url.hostname !== location.hostname || url.pathname === '/url';
    if (!isExternal) return false;

    seenAnchors.add(a);
    return true;
  }

  function getDisplayTarget(heading) {
    // On mobile, the [role="heading"] div is sometimes a flex/webkit-box container wrapping an inner <div> or <span>.
    // Attaching data-gsrn to the single text-bearing child prevents flex layout breaks.
    if (
      heading.tagName !== 'H3' &&
      heading.children.length === 1 &&
      heading.firstElementChild.textContent.trim() === heading.textContent.trim()
    ) {
      return heading.firstElementChild;
    }
    return heading;
  }

  function numberResults() {
    let n = getStartIndex();
    const seenAnchors = new Set();
    const validTargets = new Set();

    document.querySelectorAll(HEADINGS).forEach((heading) => {
      if (!isOrganic(heading, seenAnchors)) return;

      const target = getDisplayTarget(heading);
      validTargets.add(target);

      const value = String(n++);
      if (target.getAttribute(ATTR) !== value) {
        target.setAttribute(ATTR, value);
      }
    });

    // Clean up stale attributes on re-rendered or disqualified nodes
    document.querySelectorAll(`[${ATTR}]`).forEach((el) => {
      if (!validTargets.has(el)) el.removeAttribute(ATTR);
    });
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      numberResults();
    });
  };

  numberResults();
  const root =
    document.getElementById('center_col') ||
    document.getElementById('rcnt') ||
    document.getElementById('main') ||
    document.body;
  new MutationObserver((records) => {
    for (const r of records) {
      for (const node of r.addedNodes) {
        if (node.nodeType === 1) return schedule();
      }
      for (const node of r.removedNodes) {
        if (node.nodeType === 1) return schedule();
      }
    }
  }).observe(root, {
    childList: true,
    subtree: true
  });
})();
