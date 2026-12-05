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

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null =>
  root.querySelector<T>(sel as any) as T | null;
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] =>
  Array.from(root.querySelectorAll(sel)) as T[];

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function swapClasses(el: Element, remove: string, add: string): void {
  remove.split(/\s+/).filter(Boolean).forEach((c) => el.classList.remove(c));
  add.split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
}

function storageGet(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function storageSet(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* ignore */ }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

function scrollToElement(target: Element | number, smooth = true): void {
  const top = typeof target === 'number'
    ? target
    : target.getBoundingClientRect().top + window.scrollY - CONFIG.scrollOffset;
  window.scrollTo({ top, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
}

/** Lock page scrolling while a dialog is open (reference counted). */
let scrollLocks = 0;
function lockScroll(lock: boolean): void {
  scrollLocks = Math.max(0, scrollLocks + (lock ? 1 : -1));
  document.body.classList.toggle('scroll-locked', scrollLocks > 0);
}

/** Keep keyboard focus inside a dialog. Returns a cleanup function. */
function trapFocus(container: HTMLElement): () => void {
  const handler = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const focusable = $$<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
      container,
    ).filter((el) => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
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
const icon = (name: keyof typeof ICONS, cls: string): string => ICONS[name].replace('CLS', cls);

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

function updateHeader(): void {
  const header = $('[data-site-header]');
  if (!header) return;
  const bar = header.firstElementChild as HTMLElement | null;
  const solid = window.scrollY > 40 || !isHome || menuOpen;
  if (solid) swapClasses(header, HEADER_CLEAR, HEADER_SOLID);
  else swapClasses(header, HEADER_SOLID, HEADER_CLEAR);
  if (bar) {
    if (solid) swapClasses(bar, BAR_CLEAR, BAR_SOLID);
    else swapClasses(bar, BAR_SOLID, BAR_CLEAR);
  }
}

/** Section id a nav link points at ("home" for the home link). */
function navSection(a: HTMLAnchorElement): string {
  const href = a.getAttribute('href') || '';
  const hash = href.split('#')[1];
  return hash || 'home';
}

function setActiveSection(id: string | null): void {
  $$<HTMLAnchorElement>('nav[aria-label="Primary"] a').forEach((a) => {
    const active = navSection(a) === id;
    a.dataset.active = String(active);
    if (active) { a.setAttribute('aria-current', 'location'); swapClasses(a, NAV_IDLE, NAV_ACTIVE); }
    else { a.removeAttribute('aria-current'); swapClasses(a, NAV_ACTIVE, NAV_IDLE); }
  });
  syncMobileMenuActive();
}

function syncMobileMenuActive(): void {
  const activeDesktop = $<HTMLAnchorElement>('nav[aria-label="Primary"] a[data-active="true"]');
  const activeId = activeDesktop ? navSection(activeDesktop) : null;
  $$<HTMLAnchorElement>('[data-mobile-nav] ol a').forEach((a) => {
    if (navSection(a) === activeId) swapClasses(a, MOBILE_IDLE, MOBILE_ACTIVE);
    else swapClasses(a, MOBILE_ACTIVE, MOBILE_IDLE);
  });
}

function initHeader(): void {
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  if (!isHome) { syncMobileMenuActive(); return; }
  const ids = $$<HTMLAnchorElement>('nav[aria-label="Primary"] a').map(navSection);
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) setActiveSection(e.target.id); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ids.map((id) => document.getElementById(id)).forEach((el) => el && observer.observe(el));
}

/* ------------------------------------------------------------------ */
/* In-page links on the home page (smooth scroll with header offset)   */
/* ------------------------------------------------------------------ */

function initInPageLinks(): void {
  if (!isHome) return;
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const href = a.getAttribute('href') || '';
    let target: Element | number | null = null;
    if (href.startsWith('#') && href.length > 1) {
      target = href === '#home' ? 0 : document.getElementById(href.slice(1));
    } else if (href === 'index.html' || href === './') {
      target = 0;
    }
    if (target === null) return;
    e.preventDefault();
    const inMenu = !!a.closest('#mobile-menu');
    if (inMenu) closeMobileMenu(false);
    const go = () => scrollToElement(target as Element | number);
    if (inMenu) window.setTimeout(go, 490); else go();
    history.replaceState(null, '', href.startsWith('#') && href !== '#home' ? href : location.pathname);
  });

  // Arriving with a hash from another page: correct for the fixed header.
  if (location.hash.length > 1) {
    const el = document.getElementById(location.hash.slice(1));
    if (el) window.requestAnimationFrame(() => scrollToElement(el, false));
  }
}

/* ------------------------------------------------------------------ */
/* Mobile menu                                                         */
/* ------------------------------------------------------------------ */

let releaseMenuTrap: (() => void) | null = null;

function openMobileMenu(): void {
  const menu = $('#mobile-menu');
  const btn = $('[data-menu-open]');
  if (!menu || menuOpen) return;
  menuOpen = true;
  syncMobileMenuActive();
  menu.hidden = false;
  $$('[data-reveal]', menu).forEach((el) => el.classList.remove('is-revealed'));
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    menu.dataset.state = 'open';
    $$('[data-reveal]', menu).forEach((el, i) => {
      (el as HTMLElement).style.setProperty('--reveal-delay', `${0.25 + i * 0.07}s`);
      el.classList.add('is-revealed');
    });
  }));
  btn?.setAttribute('aria-expanded', 'true');
  btn?.setAttribute('data-state', 'open');
  lockScroll(true);
  releaseMenuTrap = trapFocus(menu);
  $<HTMLElement>('[data-menu-close]', menu)?.focus();
  updateHeader();
}

function closeMobileMenu(restoreFocus = true): void {
  const menu = $('#mobile-menu');
  const btn = $<HTMLElement>('[data-menu-open]');
  if (!menu || !menuOpen) return;
  menuOpen = false;
  menu.dataset.state = 'closed';
  btn?.setAttribute('aria-expanded', 'false');
  btn?.setAttribute('data-state', 'closed');
  lockScroll(false);
  releaseMenuTrap?.();
  window.setTimeout(() => { if (!menuOpen) menu.hidden = true; }, prefersReducedMotion() ? 0 : 600);
  if (restoreFocus) btn?.focus();
  updateHeader();
}

function initMobileMenu(): void {
  $('[data-menu-open]')?.addEventListener('click', openMobileMenu);
  $('[data-menu-close]')?.addEventListener('click', () => closeMobileMenu());
  $('#mobile-menu')?.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMobileMenu(); });
  // Links to other pages: just close (navigation happens normally)
  $$<HTMLAnchorElement>('#mobile-menu a').forEach((a) => a.addEventListener('click', () => {
    if (!isHome) closeMobileMenu(false);
  }));
  window.matchMedia('(min-width: 80rem)').addEventListener('change', (e) => { if (e.matches) closeMobileMenu(false); });
}

/* ------------------------------------------------------------------ */
/* Disclaimer gate                                                     */
/* ------------------------------------------------------------------ */

function initDisclaimer(): void {
  const gate = $('#disclaimer');
  if (!gate) return;
  if (storageGet(CONFIG.disclaimerStorageKey) === 'yes') { gate.remove(); return; }

  gate.hidden = false;
  const [backdrop, dialog] = Array.from(gate.children) as HTMLElement[];
  backdrop?.classList.add('overlay-fade');
  dialog?.classList.add('overlay-pop');
  lockScroll(true);
  const release = trapFocus(gate);
  const accept = $<HTMLButtonElement>('[data-disclaimer-accept]', gate);
  accept?.focus();
  // Escape must not dismiss the gate
  gate.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); });
  accept?.addEventListener('click', () => {
    storageSet(CONFIG.disclaimerStorageKey, 'yes');
    release();
    lockScroll(false);
    gate.remove();
  });
}

/* ------------------------------------------------------------------ */
/* Scroll reveal                                                       */
/* ------------------------------------------------------------------ */

function initReveal(): void {
  const items = $$<HTMLElement>('[data-reveal]').filter((el) => !el.closest('#mobile-menu'));
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-revealed'));
    return;
  }
  // Stagger siblings that reveal together
  const groups = new Map<Element, HTMLElement[]>();
  items.forEach((el) => {
    const parent = el.parentElement as Element;
    if (!groups.has(parent)) groups.set(parent, []);
    (groups.get(parent) as HTMLElement[]).push(el);
  });
  groups.forEach((els) => {
    if (els.length < 2) return;
    els.forEach((el, i) => {
      const step = el.dataset.reveal === 'rise' ? 0.12 : 0.08;
      el.style.setProperty('--reveal-delay', `${Math.min(i * step, 0.6)}s`);
    });
  });

  // "rise" lines are translated out of an overflow-hidden wrapper, so watch the wrapper instead.
  const targets = new Map<Element, HTMLElement[]>();
  items.forEach((el) => {
    const watch = el.dataset.reveal === 'rise' && el.parentElement ? el.parentElement : el;
    if (!targets.has(watch)) targets.set(watch, []);
    (targets.get(watch) as HTMLElement[]).push(el);
  });
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      (targets.get(e.target) || []).forEach((el) => el.classList.add('is-revealed'));
      observer.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
  targets.forEach((_els, watch) => observer.observe(watch));
}

/* ------------------------------------------------------------------ */
/* Accordion (FAQ)                                                     */
/* ------------------------------------------------------------------ */

function setAccordionItem(item: HTMLElement, open: boolean): void {
  const trigger = $<HTMLButtonElement>('[data-accordion-trigger]', item);
  const panel = $<HTMLElement>('[role="region"]', item);
  const heading = trigger?.parentElement;
  if (!trigger || !panel) return;
  const state = open ? 'open' : 'closed';
  [item, trigger, panel, heading].forEach((el) => el?.setAttribute('data-state', state));
  trigger.setAttribute('aria-expanded', String(open));

  if (open) {
    panel.hidden = false;
    panel.style.setProperty('--radix-accordion-content-height', `${panel.scrollHeight}px`);
  } else if (!panel.hidden) {
    panel.style.setProperty('--radix-accordion-content-height', `${panel.scrollHeight}px`);
    const done = () => { if (panel.dataset.state === 'closed') panel.hidden = true; };
    if (prefersReducedMotion()) done();
    else panel.addEventListener('animationend', done, { once: true });
  }
}

function initAccordions(): void {
  $$<HTMLButtonElement>('[data-accordion-trigger]').forEach((trigger) => {
    // Open panels from the initial HTML must not animate on load
    const item = trigger.closest<HTMLElement>('[data-accordion-item]');
    const panel = item && $<HTMLElement>('[role="region"]', item);
    if (panel && !panel.hidden) {
      panel.style.animation = 'none';
      window.setTimeout(() => panel.style.removeProperty('animation'), 50);
    }
    trigger.addEventListener('click', () => {
      if (!item) return;
      const wasOpen = trigger.getAttribute('aria-expanded') === 'true';
      // single-open, collapsible
      const group = item.parentElement as HTMLElement;
      $$<HTMLElement>(':scope > [data-accordion-item]', group).forEach((other) => {
        if (other !== item) setAccordionItem(other, false);
      });
      setAccordionItem(item, !wasOpen);
    });
  });
}

/* ------------------------------------------------------------------ */
/* Gallery lightbox                                                    */
/* ------------------------------------------------------------------ */

interface GalleryItem { src: string; alt: string; width: string; height: string; title: string; category: string; }

function initLightbox(): void {
  const box = $('#lightbox');
  const buttons = $$<HTMLButtonElement>('[data-gallery-item]');
  if (!box || !buttons.length) return;

  const items: GalleryItem[] = buttons.map((b) => {
    const img = $<HTMLImageElement>('img', b) as HTMLImageElement;
    const labels = $$('span.eyebrow, span.font-display', b);
    return {
      src: img.getAttribute('src') || '',
      alt: img.alt,
      width: img.getAttribute('width') || '',
      height: img.getAttribute('height') || '',
      category: labels[0]?.textContent?.trim() || '',
      title: labels[1]?.textContent?.trim() || '',
    };
  });

  const img = $<HTMLImageElement>('[data-lb-img]', box) as HTMLImageElement;
  const title = $('#lightbox-title', box) as HTMLElement;
  const category = $('[data-lb-category]', box) as HTMLElement;
  const counter = $('[data-lb-counter]', box) as HTMLElement;
  const figure = $('[data-lb-figure]', box) as HTMLElement;
  const [backdrop] = Array.from(box.children) as HTMLElement[];

  let index = -1;
  let opener: HTMLElement | null = null;
  let release: (() => void) | null = null;

  const pad = (n: number) => String(n).padStart(2, '0');
  const show = (i: number) => {
    index = (i + items.length) % items.length;
    const it = items[index];
    img.src = it.src; img.alt = it.alt; img.width = Number(it.width); img.height = Number(it.height);
    title.textContent = it.title;
    category.textContent = it.category;
    counter.textContent = `${pad(index + 1)} / ${pad(items.length)}`;
    figure.classList.remove('overlay-pop');
    void figure.offsetWidth; // restart animation
    figure.classList.add('overlay-pop');
  };
  const open = (i: number, from: HTMLElement) => {
    opener = from;
    box.hidden = false;
    backdrop.classList.add('overlay-fade');
    show(i);
    lockScroll(true);
    release = trapFocus(box);
    $<HTMLElement>('[data-lb-close]', box)?.focus();
  };
  const close = () => {
    if (box.hidden) return;
    box.hidden = true;
    lockScroll(false);
    release?.();
    opener?.focus();
  };

  buttons.forEach((b, i) => b.addEventListener('click', () => open(i, b)));
  $('[data-lb-close]', box)?.addEventListener('click', close);
  $('[data-lb-prev]', box)?.addEventListener('click', () => show(index - 1));
  $('[data-lb-next]', box)?.addEventListener('click', () => show(index + 1));
  const dialog = box.children[1] as HTMLElement;
  const stage = $('[data-lb-figure]', box)?.parentElement as HTMLElement;
  box.addEventListener('click', (e) => {
    // clicking the empty area around the image closes the lightbox
    if (e.target === dialog || e.target === stage) close();
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(index + 1);
    if (e.key === 'ArrowLeft') show(index - 1);
  });
}

/* ------------------------------------------------------------------ */
/* Appointment form                                                    */
/* ------------------------------------------------------------------ */

type FieldName = 'fullName' | 'phone' | 'email' | 'service' | 'preferredDate' | 'contactMethod' | 'message' | 'consent';

const todayISO = (): string => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const VALIDATORS: Record<FieldName, (v: string, checked?: boolean) => string | null> = {
  fullName: (v) => {
    const s = v.trim();
    if (s.length < 2) return 'Please enter your full name.';
    if (s.length > 80) return 'Name is too long.';
    if (!/^[^\p{Cc}<>]+$/u.test(s)) return 'Please use letters only in your name.';
    return null;
  },
  phone: (v) => {
    const s = v.trim();
    if (!s) return 'Please enter your phone number.';
    if (!/^\+?[0-9][0-9\s-]{8,17}[0-9]$/.test(s)) return 'Please enter a valid phone number.';
    const digits = s.replace(/\D/g, '').length;
    if (digits < 10 || digits > 15) return 'Phone number should contain 10 to 15 digits.';
    return null;
  },
  email: (v) => {
    const s = v.trim();
    if (!s) return 'Please enter your email address.';
    if (!/^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/.test(s)) return 'Please enter a valid email address.';
    return null;
  },
  service: (v) => (v ? null : 'Please select the legal service required.'),
  preferredDate: (v) => {
    if (!v) return 'Please choose a preferred date.';
    if (v < todayISO()) return 'Please choose today or a future date.';
    return null;
  },
  contactMethod: (v) => (['Phone call', 'Email', 'WhatsApp'].includes(v) ? null : 'Please choose how we should contact you.'),
  message: (v) => {
    const s = v.trim();
    if (s.length < 20) return 'Please add a brief description (at least 20 characters).';
    if (s.length > 800) return 'Please keep the description under 800 characters.';
    return null;
  },
  consent: (_v, checked) => (checked ? null : 'Please acknowledge the privacy notice to continue.'),
};

class EnquiryNotConfiguredError extends Error {}
class EnquiryRateLimitError extends Error {}

async function sendEnquiry(data: Record<string, unknown>): Promise<void> {
  if (data.website) return; // honeypot filled → silently "succeed"
  if (!CONFIG.enquiryEndpoint) throw new EnquiryNotConfiguredError();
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
    if ([404, 405, 501, 503].includes(res.status)) throw new EnquiryNotConfiguredError();
    if (res.status === 429) throw new EnquiryRateLimitError();
    if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
  } finally {
    window.clearTimeout(timer);
  }
}

function initAppointmentForm(): void {
  const form = $<HTMLFormElement>('#appointment-form');
  if (!form) return;
  const card = form.parentElement as HTMLElement;
  const formTemplate = form.cloneNode(true) as HTMLFormElement;
  wireForm(form, card, formTemplate);
}

function wireForm(form: HTMLFormElement, card: HTMLElement, template: HTMLFormElement): void {
  const fieldset = $<HTMLFieldSetElement>('fieldset', form) as HTMLFieldSetElement;
  const submit = $<HTMLButtonElement>('[data-submit]', form) as HTMLButtonElement;
  const submitHtml = submit.innerHTML;
  const dateInput = $<HTMLInputElement>('#preferredDate', form);
  if (dateInput) dateInput.min = todayISO();

  const touched = new Set<FieldName>();
  let submitted = false;

  const control = (name: FieldName): HTMLElement | null =>
    name === 'contactMethod' ? $('[role="radiogroup"]', form)
      : name === 'consent' ? ($('input[name="consent"]', form) as HTMLElement | null)
        : $(`#${name}`, form);

  const value = (name: FieldName): { v: string; checked?: boolean } => {
    if (name === 'contactMethod') return { v: ($<HTMLInputElement>('input[name="contactMethod"]:checked', form)?.value) || '' };
    if (name === 'consent') { const c = $<HTMLInputElement>('input[name="consent"]', form); return { v: '', checked: !!c?.checked }; }
    return { v: ($<HTMLInputElement>(`#${name}`, form)?.value) || '' };
  };

  /** Where the error message is inserted for each field. */
  const errorAnchor = (name: FieldName): Element | null => {
    const c = control(name);
    if (!c) return null;
    if (name === 'consent') return c.closest('label');
    if (name === 'service') return c.parentElement; // wrapper with chevron icon
    return c;
  };

  const showError = (name: FieldName, message: string | null) => {
    const c = control(name);
    if (!c) return;
    const id = `${name}-error`;
    $(`#${id}`, form)?.remove();
    const focusTarget = name === 'consent' ? c : name === 'contactMethod' ? null : c;
    if (message) {
      focusTarget?.setAttribute('aria-invalid', 'true');
      focusTarget?.setAttribute('aria-describedby', id);
      if (name === 'contactMethod') $$('input', c).forEach((i) => i.setAttribute('aria-describedby', id));
      const p = document.createElement('p');
      p.id = id;
      p.setAttribute('role', 'alert');
      p.className = 'flex items-center gap-2 text-[0.8rem] text-gold';
      p.innerHTML = icon('alert', 'size-3.5 shrink-0') + escapeHtml(message);
      errorAnchor(name)?.insertAdjacentElement('afterend', p);
    } else {
      focusTarget?.removeAttribute('aria-invalid');
      focusTarget?.removeAttribute('aria-describedby');
      if (name === 'contactMethod') $$('input', c).forEach((i) => i.removeAttribute('aria-describedby'));
    }
  };

  const validate = (name: FieldName): boolean => {
    const { v, checked } = value(name);
    const msg = VALIDATORS[name](v, checked);
    showError(name, msg);
    return !msg;
  };

  const fields = Object.keys(VALIDATORS) as FieldName[];
  fields.forEach((name) => {
    const els = name === 'contactMethod' ? $$('input[name="contactMethod"]', form) : [control(name)].filter(Boolean) as HTMLElement[];
    els.forEach((el) => {
      el.addEventListener('blur', () => { touched.add(name); validate(name); });
      const onChange = () => { if (touched.has(name) || submitted) validate(name); };
      el.addEventListener('input', onChange);
      el.addEventListener('change', () => { if (name === 'contactMethod' || name === 'consent' || name === 'service') touched.add(name); onChange(); });
    });
  });

  // Character counter
  const message = $<HTMLTextAreaElement>('#message', form);
  const counter = $('[data-char-count]', form);
  const updateCounter = () => {
    if (!message || !counter) return;
    const n = message.value.length;
    counter.textContent = `${n}/800`;
    counter.classList.toggle('text-gold', n > 800);
  };
  message?.addEventListener('input', updateCounter);

  const removeStatus = () => $('[data-form-status]', form)?.remove();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitted = true;
    removeStatus();
    const results = fields.map((f) => validate(f));
    if (results.includes(false)) {
      const firstError = $('p[role="alert"]', form);
      const name = (firstError?.id || '').replace(/-error$/, '') as FieldName;
      const first = name === 'contactMethod'
        ? $<HTMLElement>('input[name="contactMethod"]', form)
        : (control(name) as HTMLElement | null);
      first?.focus();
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
    } catch (err) {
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
    } finally {
      fieldset.disabled = false;
      submit.disabled = false;
      form.setAttribute('aria-busy', 'false');
      submit.innerHTML = submitHtml;
    }
  });
}

function showSuccess(card: HTMLElement, method: string, template: HTMLFormElement): void {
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
  form?.replaceWith(status);
  $<HTMLButtonElement>('button', status)?.addEventListener('click', () => {
    const fresh = template.cloneNode(true) as HTMLFormElement;
    fresh.classList.add('overlay-fade');
    status.replaceWith(fresh);
    wireForm(fresh, card, template);
    $<HTMLInputElement>('#fullName', fresh)?.focus();
  });
  (status as HTMLElement).tabIndex = -1;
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

function initArticles(): void {
  const list = $<HTMLUListElement>('[data-articles-list]');
  if (!list) return;
  const section = list.closest('section') as HTMLElement;
  const filterGroup = $('[data-category-filter]') as HTMLElement;
  const search = $<HTMLInputElement>('#article-search') as HTMLInputElement;
  const results = $('#article-results') as HTMLElement;
  const pagination = $('[data-pagination]') as HTMLElement;
  const cards = $$<HTMLLIElement>(':scope > li', list).map((li) => ({
    li,
    category: $('.eyebrow', li)?.textContent?.trim() || '',
    text: [
      $('h2, h3', li)?.textContent || '',
      $('p.flex-1', li)?.textContent || '',
      $('.eyebrow', li)?.textContent || '',
    ].join(' ').toLowerCase(),
  }));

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
    if (state.q) p.set('q', state.q);
    if (state.category !== 'All') p.set('category', state.category);
    if (state.page !== 1) p.set('page', String(state.page));
    const qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : ''));
  };

  const render = (animate = true) => {
    const q = state.q.trim().toLowerCase();
    const matches = cards.filter((c) =>
      (state.category === 'All' || c.category === state.category) && (!q || c.text.includes(q)));
    const pages = Math.max(1, Math.ceil(matches.length / CONFIG.articlesPerPage));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * CONFIG.articlesPerPage;
    const visible = new Set(matches.slice(start, start + CONFIG.articlesPerPage));

    cards.forEach((c) => { c.li.hidden = !visible.has(c); });
    list.hidden = visible.size === 0;
    empty.hidden = visible.size !== 0;
    clear.hidden = !state.q;

    $$<HTMLButtonElement>('button', filterGroup).forEach((b) => {
      const on = (b.textContent || '').trim() === state.category;
      b.setAttribute('aria-pressed', String(on));
      b.className = `${FILTER_BASE} ${on ? FILTER_ON : FILTER_OFF}`;
    });

    let text = `${matches.length} ${matches.length === 1 ? 'article' : 'articles'}`;
    if (state.category !== 'All') text += ` in ${state.category}`;
    if (state.q) text += ` matching “${state.q}”`;
    results.textContent = text;

    // Pagination
    pagination.innerHTML = '';
    pagination.hidden = pages <= 1;
    const pageBtn = (label: string, html: string, page: number, opts: { active?: boolean; disabled?: boolean } = {}) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', label);
      if (opts.active) b.setAttribute('aria-current', 'page');
      b.disabled = !!opts.disabled;
      b.className = `${PAGE_BASE} ${opts.active ? PAGE_ON : PAGE_OFF}`;
      b.innerHTML = html;
      b.addEventListener('click', () => { state.page = page; update(); scrollToElement(section); });
      pagination.appendChild(b);
    };
    if (pages > 1) {
      pageBtn('Previous page', icon('chevronLeft', 'size-4'), state.page - 1, { disabled: state.page === 1 });
      for (let i = 1; i <= pages; i++) pageBtn(`Page ${i}`, String(i), i, { active: i === state.page });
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
    const b = (e.target as Element).closest('button');
    if (!b) return;
    state = { ...state, category: (b.textContent || '').trim(), page: 1 };
    update();
  });
  search.addEventListener('input', () => { state = { ...state, q: search.value, page: 1 }; update(); });
  clear.addEventListener('click', () => { state = { ...state, q: '', page: 1 }; search.value = ''; update(); search.focus(); });
  $('button', empty)?.addEventListener('click', () => { state = { q: '', category: 'All', page: 1 }; search.value = ''; update(); });

  render(false);
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function boot(): void {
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

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
