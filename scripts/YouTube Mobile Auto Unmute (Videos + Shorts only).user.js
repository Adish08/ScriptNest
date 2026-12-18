// ==UserScript==
// @name         YouTube Mobile Auto Unmute (Videos + Shorts only)
// @namespace    https://tampermonkey.net/
// @version      1.3
// @description  Keeps feed previews muted; unmutes only when a video or Short is opened on m.youtube.com
// @author       Adish08
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Mobile%20Auto%20Unmute%20%28Videos%20%2B%20Shorts%20only%29.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/YouTube%20Mobile%20Auto%20Unmute%20%28Videos%20%2B%20Shorts%20only%29.user.js
// @icon         data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20512%20512%22%3E%3Crect%20width%3D%22512%22%20height%3D%22512%22%20rx%3D%22108%22%20fill%3D%22%23FF0000%22%2F%3E%3Cpath%20fill%3D%22%23FFFFFF%22%20d%3D%22M%20118%20208%20L%20118%20304%20L%20168%20304%20L%20248%20376%20L%20248%20136%20L%20168%20208%20Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23FFFFFF%22%20stroke-width%3D%2226%22%20stroke-linecap%3D%22round%22%20d%3D%22M%20292%20196%20A%2078%2078%200%200%201%20292%20316%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23FFFFFF%22%20stroke-width%3D%2226%22%20stroke-linecap%3D%22round%22%20d%3D%22M%20338%20158%20A%20132%20132%200%200%201%20338%20354%22%2F%3E%3C%2Fsvg%3E
// @match        https://m.youtube.com/*
// @noframes
// @grant        none
// @run-at       document-start
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    const TARGET_VOLUME = 1.0; // 100% volume (0.0 - 1.0)
    const DEBUG = false;

    let currentVideo = null;
    const unmutedOnce = new WeakSet();
    const boundVideos = new WeakSet();

    function log(...args) {
        if (DEBUG) console.log('[YT Auto-Unmute]', ...args);
    }

    // Only watch pages and Shorts get unmuted; feed previews are left alone
    function isPlaybackPage() {
        const p = location.pathname;
        return p.startsWith('/watch') || p.startsWith('/shorts/');
    }

    function getVideo() {
        return document.querySelector('video');
    }

    function clickUnmuteButton() {
        let btn = document.querySelector('button[aria-label="Unmute"]');
        if (!btn) {
            const all = document.querySelectorAll('button[aria-label*="mute" i]');
            for (const b of all) {
                if (/unmute/i.test(b.getAttribute('aria-label') || '')) {
                    btn = b;
                    break;
                }
            }
        }
        if (btn) {
            try {
                btn.click();
                log('Clicked Unmute button');
                return true;
            } catch (e) {
                log('Click failed', e);
            }
        }
        return false;
    }

    function forceUnmute(video) {
        if (!video) return;
        try {
            video.defaultMuted = false;
            video.muted = false;
            video.volume = TARGET_VOLUME;
            video.removeAttribute('muted');
            if (video.paused && video.readyState >= 2) {
                const p = video.play();
                if (p && p.catch) p.catch(() => {});
            }
        } catch (e) {
            log('forceUnmute error', e);
        }
    }

    function tryUnmute() {
        if (!isPlaybackPage()) return false; // feed previews stay muted

        const video = getVideo();
        if (!video) return false;

        if (video !== currentVideo) {
            bindVideo(video);
            currentVideo = video;
        }

        if (unmutedOnce.has(video)) return true;

        if (!video.muted && video.volume >= 0.99) {
            unmutedOnce.add(video);
            return true;
        }

        forceUnmute(video);

        if (video.muted) {
            clickUnmuteButton();
        }
        const ok = !video.muted;
        if (ok) unmutedOnce.add(video);
        return ok;
    }

    function bindVideo(video) {
        if (boundVideos.has(video)) return;
        boundVideos.add(video);
        log('Binding video element');

        let timer = null;
        let clickTimer = null;
        const scheduleAttempt = () => {
            if (!isPlaybackPage() || unmutedOnce.has(video)) return;
            clearTimeout(timer);
            clearTimeout(clickTimer);
            timer = setTimeout(() => {
                if (!isPlaybackPage() || unmutedOnce.has(video)) return;
                forceUnmute(video);
                if (!video.muted && video.volume >= 0.99) unmutedOnce.add(video);
            }, 50);
            clickTimer = setTimeout(() => {
                if (!isPlaybackPage() || unmutedOnce.has(video)) return;
                if (video.muted) clickUnmuteButton();
                if (!video.muted) unmutedOnce.add(video);
            }, 300);
        };

        for (const ev of ['loadedmetadata', 'canplay', 'play', 'playing']) {
            video.addEventListener(ev, scheduleAttempt);
        }
        if (isPlaybackPage()) scheduleAttempt();
    }

    // Watch for the <video> element appearing / being replaced (YouTube is a SPA)
    let queued = false;
    const observer = new MutationObserver(() => {
        if (queued || !isPlaybackPage()) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            tryUnmute();
        });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });

    // Retry burst: stops early once unmuted, or after ~15 seconds
    let retryTimer = null;
    function startBurst() {
        clearInterval(retryTimer);
        if (!isPlaybackPage()) return;
        let retries = 0;
        retryTimer = setInterval(() => {
            retries++;
            if (tryUnmute() || !isPlaybackPage() || retries >= 30) {
                clearInterval(retryTimer);
                retryTimer = null;
            }
        }, 500);
    }

    // YouTube SPA navigation events
    let lastUrl = location.href;
    const onNav = () => {
        if (location.href !== lastUrl) {
            lastUrl = location.href;
            if (currentVideo) unmutedOnce.delete(currentVideo);
        }
        if (!isPlaybackPage()) {
            clearInterval(retryTimer);
            retryTimer = null;
            return;
        }
        setTimeout(tryUnmute, 300);
        startBurst();
    };
    window.addEventListener('yt-navigate-finish', onNav);
    window.addEventListener('yt-page-data-updated', onNav);
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);

    // Prefer the Navigation API; fall back to URL polling only where unavailable
    if (window.navigation?.addEventListener) {
        window.navigation.addEventListener('currententrychange', onNav);
    } else {
        setInterval(() => {
            if (location.href !== lastUrl) onNav();
        }, 500);
    }

    // Fallback: if the browser blocks unmute without a user gesture,
    // unmute on the first tap (only takes effect once per video on watch/Shorts pages)
    const gestureUnmute = () => {
        if (isPlaybackPage() && (!currentVideo || !unmutedOnce.has(currentVideo))) {
            tryUnmute();
        }
    };
    document.addEventListener('touchstart', gestureUnmute, { passive: true });
    document.addEventListener('pointerdown', gestureUnmute, { passive: true });
    document.addEventListener('click', gestureUnmute, { passive: true });

    // Initial attempt
    startBurst();
    tryUnmute();
    log('Script loaded on', location.href);
})();
