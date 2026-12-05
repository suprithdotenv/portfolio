/**
 * Motion system: Lenis smooth scroll + GSAP / ScrollTrigger / SplitText.
 * Everything is skipped under prefers-reduced-motion, and content is fully visible without JS
 * (hidden start-states only exist while html.motion-pending).
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { initPortrait, type Portrait } from './portrait';
import { mountRadar } from './radar';
import { initDeepDive } from './deepdive';
import { initSkills } from './skills';
import { kinetic, kineticText } from './kinetic';
import { initFolders } from './folders';
import { initAbout } from './about';
import { playIntro, type Handoff } from './intro';

gsap.registerPlugin(ScrollTrigger, SplitText);

const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => c.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => Array.from(c.querySelectorAll<T>(s));
const EASE = 'expo.out';

let lenis: Lenis | null = null;
let deep: ReturnType<typeof initDeepDive> | null = null;

/* ------------------------------------------------------------------ clock */
function clock() {
  const els = $$('[data-clock]');
  if (!els.length) return;
  const f = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const tick = () => els.forEach((e) => (e.textContent = f.format(new Date())));
  tick(); setInterval(tick, 30_000);
}

/* ------------------------------------------------------------ smooth scroll */
function smooth() {
  if (reduce) return;
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.95, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollToId(id: string, focus = true) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4), onComplete: () => { /* layout above may have settled while scrolling */ if (Math.abs(el.getBoundingClientRect().top) > 4) lenis?.scrollTo(el, { offset: 0, immediate: true }); } });
  else el.scrollIntoView({ behavior: 'auto' });
  if (focus) { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
  history.replaceState(null, '', `#${id}`);
}

function anchors() {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || a.hasAttribute('data-menu-link') || a.hasAttribute('data-chap')) return;
    const id = a.getAttribute('href')!.slice(1);
    if (!id || !document.getElementById(id)) return;
    e.preventDefault();
    scrollToId(id);
  });
}

/* --------------------------------------------------------------------- nav */
function nav() {
  const bar = $('[data-nav]');
  if (bar) {
    let last = 0;
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (s) => {
        const y = s.scroll();
        bar.classList.toggle('solid', y > 60);
        bar.classList.toggle('hide', y > window.innerHeight * 0.9 && y > last && !root.classList.contains('menu-open'));
        last = y;
      },
    });
    $$<HTMLAnchorElement>('[data-link]').forEach((a) => {
      const sec = document.getElementById(a.getAttribute('href')!.slice(1));
      if (!sec) return;
      ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => a.classList.toggle('active', s.isActive) });
    });
  }

  const menu = $<HTMLDialogElement>('[data-menu]');
  if (!menu) return;
  let busy = false;
  const open = () => {
    if (busy || menu.open) return;
    busy = true; menu.showModal(); lenis?.stop(); root.classList.add('menu-open');
    $('[data-menu-open]')?.setAttribute('aria-expanded', 'true');
    if (reduce) { busy = false; return; }
    gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.9, ease: 'expo.inOut', onComplete: () => { menu.style.clipPath = ''; busy = false; } });
    gsap.from($$('.menu-links .t', menu), { yPercent: 110, duration: 1, ease: EASE, stagger: 0.07, delay: 0.35 });
    gsap.from($$('.menu-info > div', menu), { y: 24, opacity: 0, duration: 0.8, ease: EASE, stagger: 0.07, delay: 0.55 });
  };
  const close = (after?: () => void) => {
    if (busy || !menu.open) return;
    const done = () => {
      menu.close(); menu.style.clipPath = ''; lenis?.start(); root.classList.remove('menu-open');
      $('[data-menu-open]')?.setAttribute('aria-expanded', 'false'); busy = false; after?.();
    };
    busy = true;
    if (reduce) return done();
    gsap.to(menu, { clipPath: 'inset(100% 0 0 0)', duration: 0.7, ease: 'expo.inOut', onComplete: done });
  };
  $('[data-menu-open]')?.addEventListener('click', open);
  $('[data-menu-close]')?.addEventListener('click', () => close());
  menu.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  $$<HTMLAnchorElement>('[data-menu-link]', menu).forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const id = a.getAttribute('href')!.slice(1);
    close(() => scrollToId(id));
  }));
}

/* ---------------------------------------------------- interaction helpers */
function magnets() {
  if (reduce || !fine) return;
  $$('.btn, .menu-btn, [data-magnet]').forEach((el) => {
    const qx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' }), qy = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const ev = e as PointerEvent, r = el.getBoundingClientRect();
      qx((ev.clientX - (r.left + r.width / 2)) * 0.28); qy((ev.clientY - (r.top + r.height / 2)) * 0.34);
    });
    el.addEventListener('pointerleave', () => { qx(0); qy(0); });
  });
}

/** Elements with data-float drift against the cursor, at different depths. */
function floats() {
  if (reduce || !fine) return;
  const set = $$('[data-float]').map((el, i) => ({
    qx: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3' }), qy: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3' }), d: 10 + (i % 3) * 7,
  }));
  window.addEventListener('pointermove', (e) => {
    const nx = (e.clientX / innerWidth - 0.5) * 2, ny = (e.clientY / innerHeight - 0.5) * 2;
    set.forEach((s) => { s.qx(-nx * s.d); s.qy(-ny * s.d); });
  }, { passive: true });
}

/* ------------------------------------------------------------------- hero */
let frag: Portrait | null = null;

async function intro() {
  const hero = $('[data-hero]');
  const figure = $('[data-figure]');
  if (!hero || !figure) { root.classList.remove('motion-pending'); return; }

  const pre = $('[data-pre]');
  if (reduce) { // reduced motion: no preloader, no staged entrance, plain photograph
    frag = null; root.classList.remove('motion-pending'); pre?.remove(); return;
  }
  const first = true; // plays on every fresh load (skippable); in-page navigation never reloads it
  if (first) lenis?.stop();

  // The portrait's WebGL setup runs in parallel with the opening sequence.
  const portraitP = initPortrait(figure, window.matchMedia('(pointer: coarse)').matches).catch(() => null);
  let skipping = false;
  const live: gsap.core.Timeline[] = [];
  let hand: Handoff | null = null;
  let keyOff = () => {};
  if (first && pre) {
    const I = playIntro({ pre, figure, coarse: window.matchMedia('(pointer: coarse)').matches });
    const skip = () => { skipping = true; I.skip(); live.forEach((t) => t.timeScale(12)); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') skip(); };
    pre.addEventListener('click', skip);
    addEventListener('keydown', key);
    $('[data-pre-skip]')?.addEventListener('click', skip);
    hand = await I.ready;
    keyOff = () => removeEventListener('keydown', key);
  } else if (pre) pre.remove();
  const f0 = await portraitP;

  // the class goes first: GSAP must read the real (visible) layout, not the CSS-hidden one
  root.classList.remove('motion-pending');

  const ghost = $('[data-ghost]'), name = $('[data-name]'), ins = $$('[data-name] .in'), fades = $$('[data-hero-in]');

  // letters of the hero type become individual targets (cursor proximity later). Widths are locked
  // so a weight change never pushes the neighbouring letter.
  const ghostChars = ghost ? (SplitText.create(ghost, { type: 'chars', aria: 'none' }).chars as HTMLElement[]) : [];
  const nameChars = ins.flatMap((el) => SplitText.create(el, { type: 'chars', aria: 'none' }).chars as HTMLElement[]);

  gsap.set(ghost, { yPercent: 14, opacity: 0, fontVariationSettings: "'wght' 160" });
  gsap.set(ins, { yPercent: 105 });
  gsap.set(fades, { opacity: 0, y: 22 });
  gsap.set(figure, { opacity: 0 });
  lenis?.stop();

  const tl = gsap.timeline({ defaults: { ease: EASE } });
  live.push(tl);
  if (skipping) tl.timeScale(12);
  // First visit: the photograph from the opening sequence travels to the hero and hands over to the live portrait
  // (already at rest, an exact copy). Later visits: the portrait assembles out of its own particles (portrait.ts).
  let handEnd = 0;
  if (hand) { handEnd = hand.travel(tl, 0); tl.add(() => keyOff(), handEnd); }
  tl.add(() => {
    frag = f0;
    if (hand) return;
    gsap.set(figure, { opacity: 1 });
    if (f0) f0.assemble();
    else gsap.fromTo(figure, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'expo.out', clearProps: 'clipPath' });
  }, hand ? 0.5 : 0)
    .to(ghost, { yPercent: 0, opacity: 1, duration: 1.6 }, '<0.1')
    .to(ghost, { fontVariationSettings: "'wght' 800", duration: 2, ease: 'power3.out' }, '<')
    .to(ins, { yPercent: 0, duration: 1.2, stagger: 0.1 }, '<0.3')
    .to(fades, { opacity: 1, y: 0, duration: 1, stagger: 0.09, clearProps: 'y' }, '<0.3')
    ;
  tl.add(() => { lenis?.start(); if (location.hash.startsWith('#explore=')) deep?.openFromHash(); }, hand ? handEnd : 0.9);

  // the hero type answers the cursor (tracked on window, so the portrait canvas cannot swallow it)
  if (ghost) kinetic(ghost, ghostChars, { rest: 800, near: 200, radius: Math.min(340, Math.max(200, innerWidth * 0.17)), mag: 22, grow: 0.05 });
  kinetic(name as HTMLElement, nameChars, { rest: 800, near: 260, radius: Math.min(300, Math.max(140, innerWidth * 0.12)), mag: 12, grow: 0.08 });

  // hero parallax on scroll, and the ghost word answering the pointer
  const st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
  gsap.to(ghost, { yPercent: -22, ease: 'none', scrollTrigger: st });
  gsap.to(name, { yPercent: -18, ease: 'none', scrollTrigger: st });
  if (fine && ghost) {
    const qx = gsap.quickTo(ghost, 'x', { duration: 1.2, ease: 'power3' });
    hero.addEventListener('pointermove', (e) => qx(-((e as PointerEvent).clientX / innerWidth - 0.5) * 36));
  }
}

/* ---------------------------------------------------- kinetic headings */
function kineticHeadings() {
  $$<HTMLElement>('.h2:not([data-scrub]), [data-kinetic]').forEach((el) => {
    if ((el.textContent || '').trim().length > 70) return;
    kineticText(el);
  });
}

/* --------------------------------------------------------------- reveals */
function reveals() {
  if (reduce) return;
  $$('[data-words]').forEach((el) => {
    const s = SplitText.create(el, { type: 'words', aria: 'none' });
    gsap.fromTo(s.words, { opacity: 0, filter: 'blur(12px)', y: 26 },
      { opacity: 1, filter: 'blur(0px)', y: 0, stagger: 0.055, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 86%', once: true } });
  });
  $$('[data-scrub]').forEach((el) => {
    const s = SplitText.create(el, { type: 'words', aria: 'none' });
    gsap.fromTo(s.words, { opacity: 0.14 }, { opacity: 1, stagger: 0.12, ease: 'none', scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 58%', scrub: 0.4 } });
  });
  gsap.set('[data-reveal]', { opacity: 0, y: 30 });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 90%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: EASE, stagger: 0.09 }),
  });
}

/* ---------------------------------------------------------------- contact */
function contact() {
  const btn = $<HTMLButtonElement>('[data-copy]');
  const status = $('[data-copy-status]');
  btn?.addEventListener('click', async () => {
    const v = btn.dataset.copy ?? '';
    try { await navigator.clipboard.writeText(v); if (status) status.textContent = 'Email address copied.'; }
    catch { if (status) status.textContent = `Copy failed. The address is ${v}.`; }
    setTimeout(() => { if (status) status.textContent = ''; }, 2600);
  });
}

/* ------------------------------------------------------------------ footer crowd */
function crowd() {
  const wrap = $('[data-crowd]');
  if (!wrap || reduce) return;
  /* One crowd, one size. Half of it walks right, half walks left, each at their own pace and with their own bounce. */
  const L = -150, R = 1550, PAD = 130, span = R - L + PAD * 2;
  type W = { g: SVGGElement; lean: SVGGElement | null; trail: SVGGElement | null; x: number; y: number; s: number; dir: number; speed: number; cad: number; bob: number; ph: number; flip: number };
  const walkers: W[] = $$<SVGGElement>('[data-char][data-x]', wrap).map((g, n) => {
    const row = g.dataset.rowOf ?? 'back', i = +(g.dataset.i ?? 0);
    const dir = (i + (row === 'front' ? 1 : 0)) % 2 ? 1 : -1;
    const speed = 20 + ((i * 7 + n) % 4) * 9;
    return { g, lean: $<SVGGElement>('[data-lean]', g), trail: $<SVGGElement>('[data-trail]', g), x: +g.dataset.x!, y: +g.dataset.y!, s: +g.dataset.s!, dir, speed, cad: 0.9 + speed / 40, bob: 1.8 + speed / 18, ph: (n * 1.37) % 6.28, flip: 0 };
  });
  let visible = false;
  const t0 = performance.now();
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: '100px' }).observe(wrap);
  const frame = () => {
    if (!visible) return;
    const t = (performance.now() - t0) / 1000;
    for (const w of walkers) {
      const d = w.dir * w.speed * t + (w.x - L + PAD), x = L - PAD + (((d % span) + span) % span);
      const ph = t * w.cad * 6.283 + w.ph * 3;
      const bob = Math.abs(Math.sin(ph)) * w.bob;
      const tilt = w.dir * (1.6 + w.speed / 30) + Math.sin(ph) * 1.1;
      w.g.setAttribute('transform', `translate(${x.toFixed(1)} ${w.y.toFixed(1)}) scale(${w.s})`);
      w.lean?.setAttribute('transform', `translate(0 ${(-bob).toFixed(2)}) rotate(${tilt.toFixed(2)} 0 170)`);
      if (w.trail) {
        const fl = w.dir > 0 ? 0 : 1;
        w.trail.setAttribute('opacity', Math.min(0.5, (w.speed - 20) / 45).toFixed(2));
        if (fl !== w.flip) { w.flip = fl; w.trail.setAttribute('transform', fl ? 'scale(-1 1)' : ''); }
      }
    }
  };
  gsap.ticker.add(frame);
  const chars = walkers.map((w) => w.g);
  // heads turn toward the cursor
  if (!fine) return;
  const heads = chars.map((c) => {
    const h = $('[data-head]', c) as SVGGElement | null;
    return h ? { c, rot: gsap.quickTo(h, 'rotation', { duration: 0.6, ease: 'power3' }), dx: gsap.quickTo(h, 'x', { duration: 0.6, ease: 'power3' }) } : null;
  }).filter(Boolean) as { c: SVGGElement; rot: (v: number) => void; dx: (v: number) => void }[];
  wrap.addEventListener('pointermove', (e) => {
    const ev = e as PointerEvent;
    heads.forEach((h) => {
      const r = h.c.getBoundingClientRect(), mid = r.left + r.width / 2, k = Math.max(-1, Math.min(1, (ev.clientX - mid) / 420));
      h.rot(k * 7); h.dx(k * 2.2);
    });
  });
  wrap.addEventListener('pointerleave', () => heads.forEach((h) => { h.rot(0); h.dx(0); }));
}

/* ------------------------------------------------------------------- boot */
async function boot() {
  (window as unknown as { __motionBooted?: boolean }).__motionBooted = true;
  try { await document.fonts.ready; } catch { /* continue */ }
  smooth(); // Lenis first: the intro stops it while the overlay plays
  const introDone = intro(); // starts the overlay animation right now; its later stages wait on the portrait
  clock(); anchors(); nav();
  deep = initDeepDive({ gsap, getLenis: () => lenis, reduce, mountRadar });
  initSkills({ gsap, reduce, fine, openProject: (id) => deep?.open(id) });
  $$<HTMLCanvasElement>('canvas[data-radar]').forEach((c) => mountRadar(c, reduce));
  reveals(); kineticHeadings(); initFolders({ getLenis: () => lenis, reduce, fine }); initAbout({ gsap, reduce, fine }); contact(); crowd(); magnets(); floats();
  await introDone;
  if (reduce && location.hash.startsWith('#explore=')) deep?.openFromHash();
  ScrollTrigger.refresh();
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; ScrollTrigger.refresh(); } });
}

boot();
