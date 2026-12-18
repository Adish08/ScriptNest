// ==UserScript==
// @name         Enable Text Selection & Right-Click
// @namespace    https://github.com/adish08/scriptnest/enable-selection
// @version      1.0.0
// @description  Press Alt+Shift+C (or use the menu command) to unlock text selection, copy, and right-click on restrictive sites.
// @author       Adish08
// @license      MIT
// @homepageURL  https://github.com/Adish08/ScriptNest
// @supportURL   https://github.com/Adish08/ScriptNest/issues
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Enable%20Text%20Selection%20%26%20Right-Click.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Enable%20Text%20Selection%20%26%20Right-Click.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJiZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiM2MzY2ZjEiLz48c3RvcCBvZmZzZXQ9IjEwMCUiIHN0b3AtY29sb3I9IiMzNzMwYTMiLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNiIgZmlsbD0idXJsKCNiZykiLz48cmVjdCB4PSIxIiB5PSIxIiB3aWR0aD0iNjIiIGhlaWdodD0iNjIiIHJ4PSIxNSIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utb3BhY2l0eT0iLjE4IiBzdHJva2Utd2lkdGg9IjEuNSIvPjxnIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSI0LjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTI0IDE4aDE2TTI0IDQ2aDE2TTMyIDE4djI4Ii8+PHBhdGggZD0iTTE2IDI2aDRNMTYgMzhoNE00NCAyNmg0TTQ0IDM4aDQiIHN0cm9rZS1vcGFjaXR5PSIuNTUiIHN0cm9rZS13aWR0aD0iMy42Ii8+PC9nPjwvc3ZnPg==
// @match        *://*/*
// @run-at       document-idle
// @noframes
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  'use strict';

  const EVENTS = ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart'];
  const STYLE_ID = 'sn-unlock-selection-style';
  let unlocked = false;
  let styleEl = null;

  const stop = e => e.stopPropagation();

  function toast(message) {
    const el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;z-index:2147483647;bottom:20px;left:50%;transform:translateX(-50%);' +
      'font:500 13px/1.3 system-ui,-apple-system,sans-serif;color:#fff;background:rgba(24,24,28,.94);' +
      'border:1px solid rgba(255,255,255,.14);padding:10px 16px;border-radius:999px;pointer-events:none;' +
      'box-shadow:0 8px 28px rgba(0,0,0,.4)';
    el.textContent = message;
    (document.body || document.documentElement).append(el);
    setTimeout(() => el.remove(), 1800);
  }

  function toggle() {
    unlocked = !unlocked;
    if (unlocked) {
      styleEl = document.getElementById(STYLE_ID) || document.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.textContent = '*{-webkit-user-select:text!important;user-select:text!important}';
      (document.head || document.documentElement).append(styleEl);
      for (const type of EVENTS) window.addEventListener(type, stop, true);
      toast('Selection & right-click unlocked');
    } else {
      styleEl?.remove();
      for (const type of EVENTS) window.removeEventListener(type, stop, true);
      toast('Restored site defaults');
    }
  }

  window.addEventListener('keydown', e => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyC') {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Toggle Selection & Right-Click', toggle);
  }
})();
