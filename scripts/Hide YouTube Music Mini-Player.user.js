// ==UserScript==
// @name         Hide YouTube Music Mini-Player
// @namespace    http://tampermonkey.net
// @version      1.4.1
// @description  Hides the floating mini-player box while keeping the bottom playback bar visible
// @author       Adish08
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Hide%20YouTube%20Music%20Mini-Player.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/Hide%20YouTube%20Music%20Mini-Player.user.js
// @match        https://music.youtube.com/*
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTYiIGZpbGw9IiNmZjAwMzMiLz48cmVjdCB4PSIxMSIgeT0iNDQiIHdpZHRoPSI0MiIgaGVpZ2h0PSI4IiByeD0iNCIgZmlsbD0iI2ZmZiIvPjxjaXJjbGUgY3g9IjE3IiBjeT0iNDgiIHI9IjIiIGZpbGw9IiNmZjAwMzMiLz48cmVjdCB4PSIyOCIgeT0iMTMiIHdpZHRoPSIyNSIgaGVpZ2h0PSIyMSIgcng9IjUiIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4yOCIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjMuMiIvPjxsaW5lIHgxPSIyNSIgeTE9IjM3IiB4Mj0iNTYiIHkyPSIxMCIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjQuMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9zdmc+
// @noframes
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';
    const style = document.createElement('style');
    style.textContent = `
        ytmusic-player[player-ui-state="MINIPLAYER"] {
            display: none !important;
        }
    `;
    (document.head || document.documentElement).appendChild(style);
})();
