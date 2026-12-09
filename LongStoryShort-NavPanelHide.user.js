// ==UserScript==
// @name         LSS — сокрытие nav-wrap с выездом по наведению
// @namespace    https://longstoryshort.app/
// @version      2.0.0
// @description  Прячет верхнюю навигацию Long Story Short; при наведении курсора к верхнему краю она плавно выезжает вниз, при уходе курсора — плавно убирается вверх.
// @author       lead
// @match        https://longstoryshort.app/*
// @downloadURL  https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-NavPanelHide.user.js
// @updateURL    https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-NavPanelHide.user.js
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==

(function () {
    'use strict';

    const CONFIG = {
        minWidth: 860,   // с этой ширины работает скрытие (как у шапки на digital-страницах)
        edge: 12,        // зона у верхнего края окна, которая вызывает шапку, px
        closeDelay: 160, // задержка перед сокрытием, чтобы не было дёрганья, мс
        duration: 360,   // длительность анимации, мс
    };

    const STYLE_ID = 'lss-nav-hover-style';
    const READY_CLASS = 'lss-nav-hover';
    const OPEN_CLASS = 'lss-nav-open';
    const HEIGHT_VAR = '--lss-nav-height';

    const CSS = `
@media (min-width: ${CONFIG.minWidth}px) {
    html.${READY_CLASS} header.nav-wrap {
        margin-top: calc(-1 * var(${HEIGHT_VAR}, 61px)) !important;
        transform: translateY(0) !important;
        transition:
            transform ${CONFIG.duration}ms cubic-bezier(.22, 1, .36, 1),
            box-shadow ${CONFIG.duration}ms ease !important;
        will-change: transform;
    }

    html.${READY_CLASS}.${OPEN_CLASS} header.nav-wrap {
        transform: translateY(var(${HEIGHT_VAR}, 61px)) !important;
        box-shadow: 0 10px 28px rgba(0, 0, 0, .4) !important;
    }
}

@media (min-width: ${CONFIG.minWidth}px) and (prefers-reduced-motion: reduce) {
    html.${READY_CLASS} header.nav-wrap {
        transition-duration: 1ms !important;
    }
}
`;

    const html = document.documentElement;
    const media = window.matchMedia(`(min-width: ${CONFIG.minWidth}px)`);

    let nav = null;
    let isOpen = false;
    let closeTimer = 0;
    let retryTimer = 0;
    let resizeObserver = null;

    function injectStyle() {
        if (document.getElementById(STYLE_ID)) return;

        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = CSS;
        (document.head || document.documentElement).appendChild(style);
    }

    function measure() {
        if (!nav) return;

        const height = nav.getBoundingClientRect().height;
        if (height > 0) {
            html.style.setProperty(HEIGHT_VAR, `${height.toFixed(2)}px`);
        }
    }

    function openNav() {
        if (isOpen || !media.matches || !nav) return;

        cancelClose();
        isOpen = true;
        html.classList.add(OPEN_CLASS);
    }

    function closeNav() {
        cancelClose();

        if (!isOpen) return;

        isOpen = false;
        html.classList.remove(OPEN_CLASS);
    }

    function cancelClose() {
        if (!closeTimer) return;

        window.clearTimeout(closeTimer);
        closeTimer = 0;
    }

    function scheduleClose() {
        if (!isOpen || closeTimer) return;

        closeTimer = window.setTimeout(() => {
            closeTimer = 0;

            if (!isOpen) return;

            // Не закрываем, пока фокус внутри шапки.
            if (nav && document.activeElement && nav.contains(document.activeElement)) {
                return;
            }

            // Не закрываем, пока открыто меню/диалог (например, меню аккаунта).
            if (hasOpenOverlay()) return;

            closeNav();
        }, CONFIG.closeDelay);
    }

    function hasOpenOverlay() {
        const overlays = document.querySelectorAll('[role="menu"], [role="dialog"], .mantine-Menu-dropdown');

        for (const element of overlays) {
            if (element.closest('header.nav-wrap')) continue;

            const rect = element.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) return true;
        }

        return false;
    }

    function onPointerMove(event) {
        if (!nav || !media.matches) return;
        if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;

        if (event.clientY <= CONFIG.edge) {
            openNav();
            return;
        }

        if (isOpen && !nav.contains(event.target) && !hasOpenOverlay()) {
            scheduleClose();
        }
    }

    function onPointerLeave() {
        if (isOpen) scheduleClose();
    }

    function onFocusIn(event) {
        if (nav && nav.contains(event.target)) {
            openNav();
        }
    }

    function onFocusOut(event) {
        if (nav && !nav.contains(event.relatedTarget)) {
            scheduleClose();
        }
    }

    function onKeyDown(event) {
        if (event.key === 'Escape' && isOpen) {
            closeNav();
        }
    }

    function onResize() {
        measure();

        if (!media.matches) {
            closeNav();
        }
    }

    function setup() {
        const found = document.querySelector('header.nav-wrap');
        if (!found) return false;

        if (found !== nav) {
            if (nav) {
                nav.removeEventListener('pointerleave', onPointerLeave);
                nav.removeEventListener('focusout', onFocusOut);
            }

            nav = found;

            if ('ResizeObserver' in window) {
                if (!resizeObserver) {
                    resizeObserver = new ResizeObserver(measure);
                }
                resizeObserver.disconnect();
                resizeObserver.observe(nav);
            }

            nav.addEventListener('pointerleave', onPointerLeave);
            nav.addEventListener('focusout', onFocusOut);
        }

        measure();
        return true;
    }

    function setupWithRetry() {
        if (setup()) return;

        let attempts = 0;
        retryTimer = window.setInterval(() => {
            attempts += 1;

            if (setup() || attempts >= 40) {
                window.clearInterval(retryTimer);
                retryTimer = 0;
            }
        }, 250);
    }

    function bindGlobalListeners() {
        document.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('focusin', onFocusIn, true);
        document.addEventListener('keydown', onKeyDown);
        window.addEventListener('resize', onResize, { passive: true });

        if (typeof media.addEventListener === 'function') {
            media.addEventListener('change', onResize);
        } else if (typeof media.addListener === 'function') {
            media.addListener(onResize);
        }
    }

    function init() {
        injectStyle();
        html.classList.add(READY_CLASS);
        bindGlobalListeners();

        const observer = new MutationObserver(() => {
            if (!nav || !nav.isConnected) {
                setup();
            }
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', setupWithRetry, { once: true });
        } else {
            setupWithRetry();
        }
    }

    init();
})();
