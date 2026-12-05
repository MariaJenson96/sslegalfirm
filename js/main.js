"use strict";
/**
 * SS LEGAL FIRM — site behaviour (plain TypeScript, no framework).
 *
 * Compile with:  npx tsc        (see tsconfig.json; output goes to js/main.js)
 *
 * Features:
 *  - Header: transparent → solid on scroll, scroll-spy for the home page sections
 *  - Mobile menu dialog
 *  - Bar Council disclaimer gate (remembered in localStorage)
 *  - Scroll-reveal animations
 *  - FAQ accordion
 *  - Gallery lightbox (keyboard + buttons)
 *  - Appointment form: validation, submission, success / error states
 *  - Articles listing: category filter, search and pagination (synced to the URL)
 */
/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */
const CONFIG = {
    /** POST endpoint for the appointment form. Set to '' to disable online enquiries. */
    enquiryEndpoint: '/api/enquiry',
    disclaimerStorageKey: 'advocate-disclaimer-accepted-v1',
    contact: {
        phone: '+91 6380 244948',
        phoneHref: '+919940992165',
        email: 'Sukshilegalfirm@gmail.com',
    },
    /** Offset used when scrolling to a section (height of the fixed header). */
    scrollOffset: 84,
    articlesPerPage: 6,
};
/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function swapClasses(el, remove, add) {
    remove.split(/\s+/).filter(Boolean).forEach((c) => el.classList.remove(c));
    add.split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
}
function storageGet(key) {
    try {
        return window.localStorage.getItem(key);
    }
    catch {
        return null;
    }
}
function storageSet(key, value) {
    try {
        window.localStorage.setItem(key, value);
    }
    catch { /* ignore */ }
}
function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function scrollToElement(target, smooth = true) {
    const top = typeof target === 'number'
        ? target
        : target.getBoundingClientRect().top + window.scrollY - CONFIG.scrollOffset;
    window.scrollTo({ top, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
}
/** Lock page scrolling while a dialog is open (reference counted). */
let scrollLocks = 0;
function lockScroll(lock) {
    scrollLocks = Math.max(0, scrollLocks + (lock ? 1 : -1));
    document.body.classList.toggle('scroll-locked', scrollLocks > 0);
}
/** Keep keyboard focus inside a dialog. Returns a cleanup function. */
function trapFocus(container) {
    const handler = (e) => {
        if (e.key !== 'Tab')
            return;
        const focusable = $$('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', container).filter((el) => el.offsetParent !== null);
        if (!focusable.length)
            return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        }
        else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    };
    container.addEventListener('keydown', handler);
    return () => container.removeEventListener('keydown', handler);
}
const ICONS = {
    alert: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-alert CLS" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line></svg>',
    phone: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone CLS" aria-hidden="true"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"></path></svg>',
    spinner: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle CLS" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>',
    check: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check CLS" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    x: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x CLS" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    chevronLeft: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left CLS" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    chevronRight: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right CLS" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    arrowRight: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right CLS" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>',
};
const icon = (name, cls) => ICONS[name].replace('CLS', cls);
const isHome = document.body.dataset.page === 'home';
/* ------------------------------------------------------------------ */
/* Header: solid on scroll + scroll-spy                                */
/* ------------------------------------------------------------------ */
const HEADER_SOLID = 'border-gold/20 bg-black/92 backdrop-blur-md';
const HEADER_CLEAR = 'border-transparent bg-transparent';
const BAR_SOLID = 'h-18';
const BAR_CLEAR = 'h-20 md:h-24';
const NAV_ACTIVE = 'text-gold';
const NAV_IDLE = 'text-white/80';
const MOBILE_ACTIVE = 'text-gold';
const MOBILE_IDLE = 'text-white';
let menuOpen = false;
function updateHeader() {
    const header = $('[data-site-header]');
    if (!header)
        return;
    const bar = header.firstElementChild;
    const solid = window.scrollY > 40 || !isHome || menuOpen;
    if (solid)
        swapClasses(header, HEADER_CLEAR, HEADER_SOLID);
    else
        swapClasses(header, HEADER_SOLID, HEADER_CLEAR);
    if (bar) {
        if (solid)
            swapClasses(bar, BAR_CLEAR, BAR_SOLID);
        else
            swapClasses(bar, BAR_SOLID, BAR_CLEAR);
    }
}
/** Section id a nav link points at ("home" for the home link). */
function navSection(a) {
    const href = a.getAttribute('href') || '';
    const hash = href.split('#')[1];
    return hash || 'home';
}
function setActiveSection(id) {
    $$('nav[aria-label="Primary"] a').forEach((a) => {
        const active = navSection(a) === id;
        a.dataset.active = String(active);
        if (active) {
            a.setAttribute('aria-current', 'location');
            swapClasses(a, NAV_IDLE, NAV_ACTIVE);
        }
        else {
            a.removeAttribute('aria-current');
            swapClasses(a, NAV_ACTIVE, NAV_IDLE);
        }
    });
    syncMobileMenuActive();
}
function syncMobileMenuActive() {
    const activeDesktop = $('nav[aria-label="Primary"] a[data-active="true"]');
    const activeId = activeDesktop ? navSection(activeDesktop) : null;
    $$('[data-mobile-nav] ol a').forEach((a) => {
        if (navSection(a) === activeId)
            swapClasses(a, MOBILE_IDLE, MOBILE_ACTIVE);
        else
            swapClasses(a, MOBILE_ACTIVE, MOBILE_IDLE);
    });
}
function initHeader() {
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
    if (!isHome) {
        syncMobileMenuActive();
        return;
    }
    const ids = $$('nav[aria-label="Primary"] a').map(navSection);
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting)
            setActiveSection(e.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ids.map((id) => document.getElementById(id)).forEach((el) => el && observer.observe(el));
}
/* ------------------------------------------------------------------ */
/* In-page links on the home page (smooth scroll with header offset)   */
/* ------------------------------------------------------------------ */
function initInPageLinks() {
    if (!isHome)
        return;
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
            return;
        const href = a.getAttribute('href') || '';
        let target = null;
        if (href.startsWith('#') && href.length > 1) {
            target = href === '#home' ? 0 : document.getElementById(href.slice(1));
        }
        else if (href === 'index.html' || href === './') {
            target = 0;
        }
        if (target === null)
            return;
        e.preventDefault();
        const inMenu = !!a.closest('#mobile-menu');
        if (inMenu)
            closeMobileMenu(false);
        const go = () => scrollToElement(target);
        if (inMenu)
            window.setTimeout(go, 490);
        else
            go();
        history.replaceState(null, '', href.startsWith('#') && href !== '#home' ? href : location.pathname);
    });
    // Arriving with a hash from another page: correct for the fixed header.
    if (location.hash.length > 1) {
        const el = document.getElementById(location.hash.slice(1));
        if (el)
            window.requestAnimationFrame(() => scrollToElement(el, false));
    }
}
/* ------------------------------------------------------------------ */
/* Mobile menu                                                         */
/* ------------------------------------------------------------------ */
let releaseMenuTrap = null;
function openMobileMenu() {
    var _a;
    const menu = $('#mobile-menu');
    const btn = $('[data-menu-open]');
    if (!menu || menuOpen)
        return;
    menuOpen = true;
    syncMobileMenuActive();
    menu.hidden = false;
    $$('[data-reveal]', menu).forEach((el) => el.classList.remove('is-revealed'));
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        menu.dataset.state = 'open';
        $$('[data-reveal]', menu).forEach((el, i) => {
            el.style.setProperty('--reveal-delay', `${0.25 + i * 0.07}s`);
            el.classList.add('is-revealed');
        });
    }));
    btn === null || btn === void 0 ? void 0 : btn.setAttribute('aria-expanded', 'true');
    btn === null || btn === void 0 ? void 0 : btn.setAttribute('data-state', 'open');
    lockScroll(true);
    releaseMenuTrap = trapFocus(menu);
    (_a = $('[data-menu-close]', menu)) === null || _a === void 0 ? void 0 : _a.focus();
    updateHeader();
}
function closeMobileMenu(restoreFocus = true) {
    const menu = $('#mobile-menu');
    const btn = $('[data-menu-open]');
    if (!menu || !menuOpen)
        return;
    menuOpen = false;
    menu.dataset.state = 'closed';
    btn === null || btn === void 0 ? void 0 : btn.setAttribute('aria-expanded', 'false');
    btn === null || btn === void 0 ? void 0 : btn.setAttribute('data-state', 'closed');
    lockScroll(false);
    releaseMenuTrap === null || releaseMenuTrap === void 0 ? void 0 : releaseMenuTrap();
    window.setTimeout(() => { if (!menuOpen)
        menu.hidden = true; }, prefersReducedMotion() ? 0 : 600);
    if (restoreFocus)
        btn === null || btn === void 0 ? void 0 : btn.focus();
    updateHeader();
}
function initMobileMenu() {
    var _a, _b, _c;
    (_a = $('[data-menu-open]')) === null || _a === void 0 ? void 0 : _a.addEventListener('click', openMobileMenu);
    (_b = $('[data-menu-close]')) === null || _b === void 0 ? void 0 : _b.addEventListener('click', () => closeMobileMenu());
    (_c = $('#mobile-menu')) === null || _c === void 0 ? void 0 : _c.addEventListener('keydown', (e) => { if (e.key === 'Escape')
        closeMobileMenu(); });
    // Links to other pages: just close (navigation happens normally)
    $$('#mobile-menu a').forEach((a) => a.addEventListener('click', () => {
        if (!isHome)
            closeMobileMenu(false);
    }));
    window.matchMedia('(min-width: 80rem)').addEventListener('change', (e) => { if (e.matches)
        closeMobileMenu(false); });
}
/* ------------------------------------------------------------------ */
/* Disclaimer gate                                                     */
/* ------------------------------------------------------------------ */
function initDisclaimer() {
    const gate = $('#disclaimer');
    if (!gate)
        return;
    if (storageGet(CONFIG.disclaimerStorageKey) === 'yes') {
        gate.remove();
        return;
    }
    gate.hidden = false;
    const [backdrop, dialog] = Array.from(gate.children);
    backdrop === null || backdrop === void 0 ? void 0 : backdrop.classList.add('overlay-fade');
    dialog === null || dialog === void 0 ? void 0 : dialog.classList.add('overlay-pop');
    lockScroll(true);
    const release = trapFocus(gate);
    const accept = $('[data-disclaimer-accept]', gate);
    accept === null || accept === void 0 ? void 0 : accept.focus();
    // Escape must not dismiss the gate
    gate.addEventListener('keydown', (e) => { if (e.key === 'Escape')
        e.preventDefault(); });
    accept === null || accept === void 0 ? void 0 : accept.addEventListener('click', () => {
        storageSet(CONFIG.disclaimerStorageKey, 'yes');
        release();
        lockScroll(false);
        gate.remove();
    });
}
/* ------------------------------------------------------------------ */
/* Scroll reveal                                                       */
/* ------------------------------------------------------------------ */
function initReveal() {
    const items = $$('[data-reveal]').filter((el) => !el.closest('#mobile-menu'));
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
        items.forEach((el) => el.classList.add('is-revealed'));
        return;
    }
    // Stagger siblings that reveal together
    const groups = new Map();
    items.forEach((el) => {
        const parent = el.parentElement;
        if (!groups.has(parent))
            groups.set(parent, []);
        groups.get(parent).push(el);
    });
    groups.forEach((els) => {
        if (els.length < 2)
            return;
        els.forEach((el, i) => {
            const step = el.dataset.reveal === 'rise' ? 0.12 : 0.08;
            el.style.setProperty('--reveal-delay', `${Math.min(i * step, 0.6)}s`);
        });
    });
    // "rise" lines are translated out of an overflow-hidden wrapper, so watch the wrapper instead.
    const targets = new Map();
    items.forEach((el) => {
        const watch = el.dataset.reveal === 'rise' && el.parentElement ? el.parentElement : el;
        if (!targets.has(watch))
            targets.set(watch, []);
        targets.get(watch).push(el);
    });
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (!e.isIntersecting)
                return;
            (targets.get(e.target) || []).forEach((el) => el.classList.add('is-revealed'));
            observer.unobserve(e.target);
        });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
    targets.forEach((_els, watch) => observer.observe(watch));
}
/* ------------------------------------------------------------------ */
/* Accordion (FAQ)                                                     */
/* ------------------------------------------------------------------ */
function setAccordionItem(item, open) {
    const trigger = $('[data-accordion-trigger]', item);
    const panel = $('[role="region"]', item);
    const heading = trigger === null || trigger === void 0 ? void 0 : trigger.parentElement;
    if (!trigger || !panel)
        return;
    const state = open ? 'open' : 'closed';
    [item, trigger, panel, heading].forEach((el) => el === null || el === void 0 ? void 0 : el.setAttribute('data-state', state));
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
        panel.hidden = false;
        panel.style.setProperty('--radix-accordion-content-height', `${panel.scrollHeight}px`);
    }
    else if (!panel.hidden) {
        panel.style.setProperty('--radix-accordion-content-height', `${panel.scrollHeight}px`);
        const done = () => { if (panel.dataset.state === 'closed')
            panel.hidden = true; };
        if (prefersReducedMotion())
            done();
        else
            panel.addEventListener('animationend', done, { once: true });
    }
}
function initAccordions() {
    $$('[data-accordion-trigger]').forEach((trigger) => {
        // Open panels from the initial HTML must not animate on load
        const item = trigger.closest('[data-accordion-item]');
        const panel = item && $('[role="region"]', item);
        if (panel && !panel.hidden) {
            panel.style.animation = 'none';
            window.setTimeout(() => panel.style.removeProperty('animation'), 50);
        }
        trigger.addEventListener('click', () => {
            if (!item)
                return;
            const wasOpen = trigger.getAttribute('aria-expanded') === 'true';
            // single-open, collapsible
            const group = item.parentElement;
            $$(':scope > [data-accordion-item]', group).forEach((other) => {
                if (other !== item)
                    setAccordionItem(other, false);
            });
            setAccordionItem(item, !wasOpen);
        });
    });
}
function initLightbox() {
    var _a, _b, _c, _d;
    const box = $('#lightbox');
    const buttons = $$('[data-gallery-item]');
    if (!box || !buttons.length)
        return;
    const items = buttons.map((b) => {
        var _a, _b, _c, _d;
        const img = $('img', b);
        const labels = $$('span.eyebrow, span.font-display', b);
        return {
            src: img.getAttribute('src') || '',
            alt: img.alt,
            width: img.getAttribute('width') || '',
            height: img.getAttribute('height') || '',
            category: ((_b = (_a = labels[0]) === null || _a === void 0 ? void 0 : _a.textContent) === null || _b === void 0 ? void 0 : _b.trim()) || '',
            title: ((_d = (_c = labels[1]) === null || _c === void 0 ? void 0 : _c.textContent) === null || _d === void 0 ? void 0 : _d.trim()) || '',
        };
    });
    const img = $('[data-lb-img]', box);
    const title = $('#lightbox-title', box);
    const category = $('[data-lb-category]', box);
    const counter = $('[data-lb-counter]', box);
    const figure = $('[data-lb-figure]', box);
    const [backdrop] = Array.from(box.children);
    let index = -1;
    let opener = null;
    let release = null;
    const pad = (n) => String(n).padStart(2, '0');
    const show = (i) => {
        index = (i + items.length) % items.length;
        const it = items[index];
        img.src = it.src;
        img.alt = it.alt;
        img.width = Number(it.width);
        img.height = Number(it.height);
        title.textContent = it.title;
        category.textContent = it.category;
        counter.textContent = `${pad(index + 1)} / ${pad(items.length)}`;
        figure.classList.remove('overlay-pop');
        void figure.offsetWidth; // restart animation
        figure.classList.add('overlay-pop');
    };
    const open = (i, from) => {
        var _a;
        opener = from;
        box.hidden = false;
        backdrop.classList.add('overlay-fade');
        show(i);
        lockScroll(true);
        release = trapFocus(box);
        (_a = $('[data-lb-close]', box)) === null || _a === void 0 ? void 0 : _a.focus();
    };
    const close = () => {
        if (box.hidden)
            return;
        box.hidden = true;
        lockScroll(false);
        release === null || release === void 0 ? void 0 : release();
        opener === null || opener === void 0 ? void 0 : opener.focus();
    };
    buttons.forEach((b, i) => b.addEventListener('click', () => open(i, b)));
    (_a = $('[data-lb-close]', box)) === null || _a === void 0 ? void 0 : _a.addEventListener('click', close);
    (_b = $('[data-lb-prev]', box)) === null || _b === void 0 ? void 0 : _b.addEventListener('click', () => show(index - 1));
    (_c = $('[data-lb-next]', box)) === null || _c === void 0 ? void 0 : _c.addEventListener('click', () => show(index + 1));
    const dialog = box.children[1];
    const stage = (_d = $('[data-lb-figure]', box)) === null || _d === void 0 ? void 0 : _d.parentElement;
    box.addEventListener('click', (e) => {
        // clicking the empty area around the image closes the lightbox
        if (e.target === dialog || e.target === stage)
            close();
    });
    box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape')
            close();
        if (e.key === 'ArrowRight')
            show(index + 1);
        if (e.key === 'ArrowLeft')
            show(index - 1);
    });
}
const todayISO = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
};
const VALIDATORS = {
    fullName: (v) => {
        const s = v.trim();
        if (s.length < 2)
            return 'Please enter your full name.';
        if (s.length > 80)
            return 'Name is too long.';
        if (!/^[^\p{Cc}<>]+$/u.test(s))
            return 'Please use letters only in your name.';
        return null;
    },
    phone: (v) => {
        const s = v.trim();
        if (!s)
            return 'Please enter your phone number.';
        if (!/^\+?[0-9][0-9\s-]{8,17}[0-9]$/.test(s))
            return 'Please enter a valid phone number.';
        const digits = s.replace(/\D/g, '').length;
        if (digits < 10 || digits > 15)
            return 'Phone number should contain 10 to 15 digits.';
        return null;
    },
    email: (v) => {
        const s = v.trim();
        if (!s)
            return 'Please enter your email address.';
        if (!/^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/.test(s))
            return 'Please enter a valid email address.';
        return null;
    },
    service: (v) => (v ? null : 'Please select the legal service required.'),
    preferredDate: (v) => {
        if (!v)
            return 'Please choose a preferred date.';
        if (v < todayISO())
            return 'Please choose today or a future date.';
        return null;
    },
    contactMethod: (v) => (['Phone call', 'Email', 'WhatsApp'].includes(v) ? null : 'Please choose how we should contact you.'),
    message: (v) => {
        const s = v.trim();
        if (s.length < 20)
            return 'Please add a brief description (at least 20 characters).';
        if (s.length > 800)
            return 'Please keep the description under 800 characters.';
        return null;
    },
    consent: (_v, checked) => (checked ? null : 'Please acknowledge the privacy notice to continue.'),
};
class EnquiryNotConfiguredError extends Error {
}
class EnquiryRateLimitError extends Error {
}
async function sendEnquiry(data) {
    if (data.website)
        return; // honeypot filled → silently "succeed"
    if (!CONFIG.enquiryEndpoint)
        throw new EnquiryNotConfiguredError();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    try {
        const res = await fetch(CONFIG.enquiryEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(data),
            signal: controller.signal,
        });
        // On a purely static host there is no endpoint: treat 404/405/501/503 as "not enabled".
        if ([404, 405, 501, 503].includes(res.status))
            throw new EnquiryNotConfiguredError();
        if (res.status === 429)
            throw new EnquiryRateLimitError();
        if (!res.ok)
            throw new Error(`Request failed with status ${res.status}`);
    }
    finally {
        window.clearTimeout(timer);
    }
}
function initAppointmentForm() {
    const form = $('#appointment-form');
    if (!form)
        return;
    const card = form.parentElement;
    const formTemplate = form.cloneNode(true);
    wireForm(form, card, formTemplate);
}
function wireForm(form, card, template) {
    const fieldset = $('fieldset', form);
    const submit = $('[data-submit]', form);
    const submitHtml = submit.innerHTML;
    const dateInput = $('#preferredDate', form);
    if (dateInput)
        dateInput.min = todayISO();
    const touched = new Set();
    let submitted = false;
    const control = (name) => name === 'contactMethod' ? $('[role="radiogroup"]', form)
        : name === 'consent' ? $('input[name="consent"]', form)
            : $(`#${name}`, form);
    const value = (name) => {
        var _a, _b;
        if (name === 'contactMethod')
            return { v: ((_a = $('input[name="contactMethod"]:checked', form)) === null || _a === void 0 ? void 0 : _a.value) || '' };
        if (name === 'consent') {
            const c = $('input[name="consent"]', form);
            return { v: '', checked: !!(c === null || c === void 0 ? void 0 : c.checked) };
        }
        return { v: ((_b = $(`#${name}`, form)) === null || _b === void 0 ? void 0 : _b.value) || '' };
    };
    /** Where the error message is inserted for each field. */
    const errorAnchor = (name) => {
        const c = control(name);
        if (!c)
            return null;
        if (name === 'consent')
            return c.closest('label');
        if (name === 'service')
            return c.parentElement; // wrapper with chevron icon
        return c;
    };
    const showError = (name, message) => {
        var _a, _b;
        const c = control(name);
        if (!c)
            return;
        const id = `${name}-error`;
        (_a = $(`#${id}`, form)) === null || _a === void 0 ? void 0 : _a.remove();
        const focusTarget = name === 'consent' ? c : name === 'contactMethod' ? null : c;
        if (message) {
            focusTarget === null || focusTarget === void 0 ? void 0 : focusTarget.setAttribute('aria-invalid', 'true');
            focusTarget === null || focusTarget === void 0 ? void 0 : focusTarget.setAttribute('aria-describedby', id);
            if (name === 'contactMethod')
                $$('input', c).forEach((i) => i.setAttribute('aria-describedby', id));
            const p = document.createElement('p');
            p.id = id;
            p.setAttribute('role', 'alert');
            p.className = 'flex items-center gap-2 text-[0.8rem] text-gold';
            p.innerHTML = icon('alert', 'size-3.5 shrink-0') + escapeHtml(message);
            (_b = errorAnchor(name)) === null || _b === void 0 ? void 0 : _b.insertAdjacentElement('afterend', p);
        }
        else {
            focusTarget === null || focusTarget === void 0 ? void 0 : focusTarget.removeAttribute('aria-invalid');
            focusTarget === null || focusTarget === void 0 ? void 0 : focusTarget.removeAttribute('aria-describedby');
            if (name === 'contactMethod')
                $$('input', c).forEach((i) => i.removeAttribute('aria-describedby'));
        }
    };
    const validate = (name) => {
        const { v, checked } = value(name);
        const msg = VALIDATORS[name](v, checked);
        showError(name, msg);
        return !msg;
    };
    const fields = Object.keys(VALIDATORS);
    fields.forEach((name) => {
        const els = name === 'contactMethod' ? $$('input[name="contactMethod"]', form) : [control(name)].filter(Boolean);
        els.forEach((el) => {
            el.addEventListener('blur', () => { touched.add(name); validate(name); });
            const onChange = () => { if (touched.has(name) || submitted)
                validate(name); };
            el.addEventListener('input', onChange);
            el.addEventListener('change', () => { if (name === 'contactMethod' || name === 'consent' || name === 'service')
                touched.add(name); onChange(); });
        });
    });
    // Character counter
    const message = $('#message', form);
    const counter = $('[data-char-count]', form);
    const updateCounter = () => {
        if (!message || !counter)
            return;
        const n = message.value.length;
        counter.textContent = `${n}/800`;
        counter.classList.toggle('text-gold', n > 800);
    };
    message === null || message === void 0 ? void 0 : message.addEventListener('input', updateCounter);
    const removeStatus = () => { var _a; return (_a = $('[data-form-status]', form)) === null || _a === void 0 ? void 0 : _a.remove(); };
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        submitted = true;
        removeStatus();
        const results = fields.map((f) => validate(f));
        if (results.includes(false)) {
            const firstError = $('p[role="alert"]', form);
            const name = ((firstError === null || firstError === void 0 ? void 0 : firstError.id) || '').replace(/-error$/, '');
            const first = name === 'contactMethod'
                ? $('input[name="contactMethod"]', form)
                : control(name);
            first === null || first === void 0 ? void 0 : first.focus();
            return;
        }
        const fd = new FormData(form);
        const data = {
            fullName: String(fd.get('fullName') || '').trim(),
            phone: String(fd.get('phone') || '').trim(),
            email: String(fd.get('email') || '').trim(),
            service: String(fd.get('service') || ''),
            preferredDate: String(fd.get('preferredDate') || ''),
            contactMethod: String(fd.get('contactMethod') || ''),
            message: String(fd.get('message') || '').trim(),
            consent: !!fd.get('consent'),
            website: String(fd.get('website') || ''),
        };
        fieldset.disabled = true;
        submit.disabled = true;
        form.setAttribute('aria-busy', 'true');
        submit.innerHTML = icon('spinner', 'size-4 animate-spin') + ' Sending…';
        try {
            await sendEnquiry(data);
            showSuccess(card, data.contactMethod, template);
        }
        catch (err) {
            const msg = err instanceof EnquiryNotConfiguredError
                ? `Online appointment requests are not yet enabled. Please call ${CONFIG.contact.phone} or email ${CONFIG.contact.email}.`
                : err instanceof EnquiryRateLimitError
                    ? 'You have sent several requests in a short time. Please wait a few minutes, or contact the office directly.'
                    : 'Your request could not be sent. Please check your connection and try again, or contact the office directly.';
            const box = document.createElement('div');
            box.setAttribute('role', 'alert');
            box.setAttribute('data-form-status', '');
            box.className = 'overflow-hidden overlay-fade';
            box.innerHTML = `<div class="mt-8 flex gap-4 border border-gold bg-gold/10 p-5 text-sm text-white">${icon('alert', 'size-5 shrink-0 text-gold')}<div><p>${escapeHtml(msg)}</p><a href="tel:${CONFIG.contact.phoneHref}" class="mt-3 inline-flex items-center gap-2 font-semibold text-gold hover:underline">${icon('phone', 'size-4')} ${CONFIG.contact.phone}</a></div></div>`;
            fieldset.insertAdjacentElement('afterend', box);
        }
        finally {
            fieldset.disabled = false;
            submit.disabled = false;
            form.setAttribute('aria-busy', 'false');
            submit.innerHTML = submitHtml;
        }
    });
}
function showSuccess(card, method, template) {
    var _a;
    const form = $('#appointment-form', card);
    const how = method === 'Phone call' ? 'phone' : method === 'Email' ? 'email' : method;
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.className = 'flex min-h-[32rem] flex-col items-center justify-center text-center overlay-pop';
    status.innerHTML =
        `<span class="grid size-20 place-items-center rounded-full border border-gold text-gold">${icon('check', 'size-9')}</span>` +
            '<h3 class="mt-8 font-display text-4xl text-white">Request Received</h3>' +
            `<p class="mt-4 max-w-md leading-relaxed text-white/65">Thank you. Your appointment request has been received. The office will contact you by <strong class="font-semibold text-white">${escapeHtml(how)}</strong> to confirm a suitable time.</p>` +
            '<button type="button" class="group/btn relative isolate inline-flex select-none items-center justify-center gap-3 overflow-hidden text-center sm:whitespace-nowrap rounded-button font-sans text-[0.74rem] font-semibold uppercase tracking-[0.14em] sm:text-[0.78rem] sm:tracking-[0.2em] transition-colors duration-500 ease-luxe disabled:pointer-events-none disabled:opacity-60 before:absolute before:inset-0 before:-z-10 before:origin-right before:scale-x-0 before:transition-transform before:duration-500 before:ease-luxe hover:before:origin-left hover:before:scale-x-100 focus-visible:before:origin-left focus-visible:before:scale-x-100 border border-gold/70 text-white before:bg-gold hover:text-black focus-visible:text-black min-h-12 px-6 py-3 sm:px-7 mt-10">Submit Another Request</button>';
    form === null || form === void 0 ? void 0 : form.replaceWith(status);
    (_a = $('button', status)) === null || _a === void 0 ? void 0 : _a.addEventListener('click', () => {
        var _a;
        const fresh = template.cloneNode(true);
        fresh.classList.add('overlay-fade');
        status.replaceWith(fresh);
        wireForm(fresh, card, template);
        (_a = $('#fullName', fresh)) === null || _a === void 0 ? void 0 : _a.focus();
    });
    status.tabIndex = -1;
    status.focus();
}
/* ------------------------------------------------------------------ */
/* Articles listing: filter, search, pagination                        */
/* ------------------------------------------------------------------ */
const FILTER_BASE = 'h-10 border px-4 text-xs font-medium uppercase tracking-[0.14em] transition-colors duration-300';
const FILTER_ON = 'border-gold bg-gold text-black';
const FILTER_OFF = 'border-white/15 text-white/70 hover:border-gold hover:text-gold';
const PAGE_BASE = 'grid size-11 place-items-center border font-display text-lg transition-colors duration-300 disabled:pointer-events-none disabled:opacity-30';
const PAGE_ON = 'border-gold bg-gold text-black';
const PAGE_OFF = 'border-white/15 text-white hover:border-gold hover:text-gold';
function initArticles() {
    var _a;
    const list = $('[data-articles-list]');
    if (!list)
        return;
    const section = list.closest('section');
    const filterGroup = $('[data-category-filter]');
    const search = $('#article-search');
    const results = $('#article-results');
    const pagination = $('[data-pagination]');
    const cards = $$(':scope > li', list).map((li) => {
        var _a, _b, _c, _d, _e;
        return ({
            li,
            category: ((_b = (_a = $('.eyebrow', li)) === null || _a === void 0 ? void 0 : _a.textContent) === null || _b === void 0 ? void 0 : _b.trim()) || '',
            text: [
                ((_c = $('h2, h3', li)) === null || _c === void 0 ? void 0 : _c.textContent) || '',
                ((_d = $('p.flex-1', li)) === null || _d === void 0 ? void 0 : _d.textContent) || '',
                ((_e = $('.eyebrow', li)) === null || _e === void 0 ? void 0 : _e.textContent) || '',
            ].join(' ').toLowerCase(),
        });
    });
    // Empty state + clear-search button (created once, toggled as needed)
    const empty = document.createElement('div');
    empty.className = 'mt-10 border border-gold/20 px-6 py-20 text-center';
    empty.hidden = true;
    empty.innerHTML = '<p class="font-display text-3xl text-white">No articles found</p><p class="mt-3 text-white/55">Try a different search term or category.</p><button type="button" class="gold-underline mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-gold">Reset filters</button>';
    list.insertAdjacentElement('afterend', empty);
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.setAttribute('aria-label', 'Clear search');
    clear.className = 'absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center text-white/60 hover:text-gold';
    clear.innerHTML = icon('x', 'size-4');
    search.insertAdjacentElement('afterend', clear);
    const params = new URLSearchParams(location.search);
    let state = {
        q: params.get('q') || '',
        category: params.get('category') || 'All',
        page: Math.max(1, Number(params.get('page')) || 1),
    };
    search.value = state.q;
    const writeUrl = () => {
        const p = new URLSearchParams();
        if (state.q)
            p.set('q', state.q);
        if (state.category !== 'All')
            p.set('category', state.category);
        if (state.page !== 1)
            p.set('page', String(state.page));
        const qs = p.toString();
        history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : ''));
    };
    const render = (animate = true) => {
        const q = state.q.trim().toLowerCase();
        const matches = cards.filter((c) => (state.category === 'All' || c.category === state.category) && (!q || c.text.includes(q)));
        const pages = Math.max(1, Math.ceil(matches.length / CONFIG.articlesPerPage));
        state.page = Math.min(state.page, pages);
        const start = (state.page - 1) * CONFIG.articlesPerPage;
        const visible = new Set(matches.slice(start, start + CONFIG.articlesPerPage));
        cards.forEach((c) => { c.li.hidden = !visible.has(c); });
        list.hidden = visible.size === 0;
        empty.hidden = visible.size !== 0;
        clear.hidden = !state.q;
        $$('button', filterGroup).forEach((b) => {
            const on = (b.textContent || '').trim() === state.category;
            b.setAttribute('aria-pressed', String(on));
            b.className = `${FILTER_BASE} ${on ? FILTER_ON : FILTER_OFF}`;
        });
        let text = `${matches.length} ${matches.length === 1 ? 'article' : 'articles'}`;
        if (state.category !== 'All')
            text += ` in ${state.category}`;
        if (state.q)
            text += ` matching “${state.q}”`;
        results.textContent = text;
        // Pagination
        pagination.innerHTML = '';
        pagination.hidden = pages <= 1;
        const pageBtn = (label, html, page, opts = {}) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('aria-label', label);
            if (opts.active)
                b.setAttribute('aria-current', 'page');
            b.disabled = !!opts.disabled;
            b.className = `${PAGE_BASE} ${opts.active ? PAGE_ON : PAGE_OFF}`;
            b.innerHTML = html;
            b.addEventListener('click', () => { state.page = page; update(); scrollToElement(section); });
            pagination.appendChild(b);
        };
        if (pages > 1) {
            pageBtn('Previous page', icon('chevronLeft', 'size-4'), state.page - 1, { disabled: state.page === 1 });
            for (let i = 1; i <= pages; i++)
                pageBtn(`Page ${i}`, String(i), i, { active: i === state.page });
            pageBtn('Next page', icon('chevronRight', 'size-4'), state.page + 1, { disabled: state.page === pages });
        }
        if (animate && !prefersReducedMotion()) {
            const target = visible.size ? list : empty;
            target.classList.remove('overlay-pop');
            void target.offsetWidth;
            target.classList.add('overlay-pop');
        }
    };
    const update = () => { writeUrl(); render(); };
    filterGroup.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b)
            return;
        state = { ...state, category: (b.textContent || '').trim(), page: 1 };
        update();
    });
    search.addEventListener('input', () => { state = { ...state, q: search.value, page: 1 }; update(); });
    clear.addEventListener('click', () => { state = { ...state, q: '', page: 1 }; search.value = ''; update(); search.focus(); });
    (_a = $('button', empty)) === null || _a === void 0 ? void 0 : _a.addEventListener('click', () => { state = { q: '', category: 'All', page: 1 }; search.value = ''; update(); });
    render(false);
}
/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */
function boot() {
    initHeader();
    initInPageLinks();
    initMobileMenu();
    initReveal();
    initAccordions();
    initLightbox();
    initAppointmentForm();
    initArticles();
    initDisclaimer();
}
if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', boot);
else
    boot();
