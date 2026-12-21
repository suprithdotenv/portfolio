/**
 * Project folders: hover, open, explore, close.
 *
 * Desk: each folder tilts toward the pointer (perspective), its flap lifts and the sheet inside slides up.
 * Open: a clone of the folder flies to a dock, the flap swings open, and the project's cards leave the folder's
 * mouth one after another into a composition that is different for every project (CSS grid areas). Inside the
 * cards the project's own visual draws itself (route, funnel bars, track). One GSAP timeline drives all of it,
 * so closing is the same timeline in reverse: the cards go back in, the flap closes, the folder flies home.
 *
 * Accessibility: folders are buttons; the opened folder is a modal dialog (focus moves in and is trapped, the rest
 * of the page is inert, Esc and the Back button close it, focus returns to the folder). Reduced motion: no flight,
 * the folder simply opens and closes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import { kineticText } from './kinetic';

type Opts = { getLenis: () => Lenis | null; reduce: boolean; fine: boolean };
const $ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => c.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => Array.from(c.querySelectorAll<T>(s));

export function initFolders({ getLenis, reduce, fine }: Opts) {
  const desk = $('[data-desk]'), fo = $('[data-fo]');
  if (!desk || !fo) return;
  document.body.appendChild(fo);
  const root = document.documentElement;
  const veil = $('[data-fo-veil]', fo)!, closeBtn = $<HTMLButtonElement>('[data-fo-close]', fo)!, scroller = $('[data-fo-scroll]', fo)!;
  const folders = $$('.fd', desk);

  /* ---------------------------------------------------------------- desk */
  folders.forEach((fd) => {
    const btn = $<HTMLElement>('.fd-btn', fd)!, front = $<HTMLElement>('.fd-front', fd)!;
    gsap.set(btn, { transformPerspective: 900 });
    if (fine && !reduce) {
      const rx = gsap.quickTo(btn, 'rotationX', { duration: 0.6, ease: 'power3' });
      const ry = gsap.quickTo(btn, 'rotationY', { duration: 0.6, ease: 'power3' });
      btn.addEventListener('pointerenter', () => gsap.to(btn, { y: -12, scale: 1.035, duration: 0.7, ease: 'expo.out', overwrite: 'auto' }));
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        ry(px * 16); rx(-py * 11);
        front.style.setProperty('--mx', `${(px + 0.5) * 100}%`); front.style.setProperty('--my', `${(py + 0.5) * 100}%`);
      });
      btn.addEventListener('pointerleave', () => { rx(0); ry(0); gsap.to(btn, { y: 0, scale: 1, duration: 0.9, ease: 'expo.out', overwrite: 'auto' }); });
    }
    // the folder's own name answers the pointer letter by letter (registered by motion.ts via [data-kinetic])
  });

  if (!reduce) { // the desk is dealt onto the table once, as it scrolls into view
    const btns = folders.map((f) => $('.fd-btn', f)!);
    gsap.from(btns, { y: 90, rotationX: -28, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: { each: 0.1, from: 'random' }, scrollTrigger: { trigger: desk, start: 'top 78%', once: true }, clearProps: 'opacity' });
  }

  /* ---------------------------------------------------------- open / close */
  let active: null | { id: string; fd: HTMLElement; btn: HTMLElement; set: HTMLElement; wrap: HTMLElement | null; tl: gsap.core.Timeline | null; bail: number } = null;
  let closing = false, openW = innerWidth;
  const rest = () => [$('main'), $('.nav'), $('.skip-link')].filter(Boolean) as HTMLElement[];
  const setInert = (on: boolean) => rest().forEach((el) => { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });

  const draw = (p: SVGGeometryElement) => { const len = p.getTotalLength(); return gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }); };

  /** Return everything a project's timeline animates to its authored state. GSAP from() leaves its start values behind
   *  when a timeline is reversed or killed, and a second timeline would then read those as the end state. */
  function reset(set: HTMLElement) {
    const t = (sel: string) => $$(sel, set);
    const all = [...t('[data-cd]'), ...t('[data-pop]'), ...t('[data-bar]')];
    gsap.killTweensOf([...all, ...t('.kl'), ...t('[data-draw]')]);
    // GSAP warns on an empty target list, and most folders lack some of these hooks
    if (all.length) gsap.set(all, { clearProps: 'all' });
    const kl = t('.kl');
    if (kl.length) gsap.set(kl, { clearProps: 'opacity,filter' });
    t<SVGGeometryElement>('[data-draw]').forEach((p) => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; });
    gsap.set([veil, closeBtn], { clearProps: 'all' });
  }

  function open(id: string) {
    if (active || closing) return;
    const fd = $<HTMLElement>(`[data-fd="${id}"]`, desk)!, btn = $<HTMLElement>('.fd-btn', fd)!;
    const set = $<HTMLElement>(`[data-set="${id}"]`, fo)!;
    $$('[data-set]', fo).forEach((s) => { if (s !== set) reset(s); s.hidden = s !== set; });
    reset(set);
    fo.hidden = false; scroller.scrollTop = 0;
    root.classList.add('fo-open'); getLenis()?.stop(); setInert(true);
    const nm = $('[data-kin-lazy]', set); if (nm && !nm.dataset.kin) kineticText(nm);
    active = { id, fd, btn, set, wrap: null, tl: null, bail: 0 }; openW = innerWidth;
    closeBtn.focus({ preventScroll: true });

    const cards = $$('[data-cd]', set);
    if (reduce) { fd.classList.add('gone'); return; }

    // the clone: same pose as the folder on the desk
    const w = fd.offsetWidth, h = fd.offsetHeight, fr = fd.getBoundingClientRect();
    const cx = fr.left + fr.width / 2, cy = fr.top + fr.height / 2;
    const wrap = document.createElement('div');
    wrap.className = 'fo-clone'; wrap.setAttribute('aria-hidden', 'true');
    wrap.setAttribute('style', fd.getAttribute('style') || '');
    const cl = btn.cloneNode(true) as HTMLElement;
    cl.removeAttribute('data-fd-open'); cl.removeAttribute('aria-label'); cl.setAttribute('tabindex', '-1');
    $$('[data-kin]', cl).forEach((e) => e.removeAttribute('data-kin'));
    cl.style.cssText = ''; // drop hover tilt copied from the original
    wrap.appendChild(cl);
    wrap.style.left = `${cx - w / 2}px`; wrap.style.top = `${cy - h / 2}px`; wrap.style.width = `${w}px`; wrap.style.height = `${h}px`;
    fo.appendChild(wrap); active.wrap = wrap;
    const rot = parseFloat(getComputedStyle(fd).getPropertyValue('--r')) || 0;
    gsap.set(wrap, { rotation: rot, transformOrigin: '50% 50%' });
    gsap.set(cl, { transformPerspective: 1100, transformOrigin: '50% 50%' });
    fd.classList.add('gone');

    const dr = $('[data-dock]', set)!.getBoundingClientRect();
    const s = Math.min(dr.width / w, (dr.height + 6) / h) || 0.7;
    const tcx = dr.left + dr.width / 2, tcy = dr.top + dr.height / 2;
    const front = $('.fd-front', cl)!, peek = $('.fd-peek', cl)!;
    const mouth = { x: tcx, y: tcy - h * s * 0.25 };

    const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, onReverseComplete: () => cleanup() });
    active.tl = tl;
    tl.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0)
      .fromTo(closeBtn, { y: -18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7 }, 0.35)
      .to(wrap, { x: tcx - cx, y: tcy - cy, scale: s, rotation: 0, duration: 1.05, ease: 'expo.inOut' }, 0)
      .to(front, { rotationX: -104, duration: 0.85, ease: 'power3.inOut' }, 0.5)
      .to(peek, { yPercent: -34, duration: 0.9 }, 0.62);

    cards.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const dx = mouth.x - (r.left + r.width / 2), dy = mouth.y - (r.top + r.height / 2);
      tl.from(c, { x: dx, y: dy, scale: 0.16, rotation: (i % 2 ? 1 : -1) * (5 + i * 2.2), rotationX: 38, transformPerspective: 1000, opacity: 0, duration: 1.2, ease: 'expo.out' }, 0.78 + i * 0.085);
    });
    const pops = $$('[data-pop]', set); if (pops.length) tl.from(pops, { y: 14, opacity: 0, duration: 0.7, stagger: 0.05 }, 1.55);
    $$<SVGGeometryElement>('[data-draw]', set).forEach((p) => tl.add(draw(p), 1.5));
    const bars = $$('[data-bar]', set); if (bars.length) tl.from(bars, { scaleX: 0, transformOrigin: '0 50%', duration: 1, stagger: 0.12 }, 1.5);
    const letters = $$('.kl', set); if (letters.length) tl.from(letters, { opacity: 0, filter: 'blur(8px)', duration: 0.7, stagger: 0.03 }, 1.2);
  }

  function cleanup() {
    if (!active) return;
    const { fd, wrap, set, tl, bail } = active;
    clearTimeout(bail); tl?.kill();
    if (wrap) { gsap.killTweensOf([wrap, ...$$('*', wrap)]); wrap.remove(); }
    $$('.fo-clone', fo).forEach((c) => c.remove());
    fd.classList.remove('gone');
    fo.hidden = true; set.hidden = true;
    reset(set);
    setInert(false); root.classList.remove('fo-open'); getLenis()?.start();
    const b = active.btn; active = null; closing = false;
    b.focus({ preventScroll: true });
  }

  function close() {
    if (!active || closing) return;
    closing = true;
    const tl = active.tl;
    if (reduce || !tl) { cleanup(); return; }
    if (tl.time() > 2.6) tl.time(2.6); // skip the invisible tail (inner pops and line draws) so closing starts at once
    if (tl.time() < 0.02) { cleanup(); return; } // nothing to play back
    tl.timeScale(2.3).reverse();
    // belt and braces: a reverse that never reports completion must not leave the folder half open
    active.bail = window.setTimeout(() => { if (active && closing) cleanup(); }, (tl.time() / 2.3) * 1000 + 600);
  }

  desk.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-fd-open]');
    if (b) open(b.dataset.fdOpen!);
  });
  closeBtn.addEventListener('click', close);
  veil.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.key === 'Escape' && !$('dialog[open]')) { e.preventDefault(); close(); return; }
    if (e.key === 'Tab' && !$('dialog[open]')) { // keep focus inside the opened folder
      const f = $$<HTMLElement>('button, a[href]', fo).filter((x) => x.offsetParent !== null && !x.closest('[hidden]') && !x.closest('[aria-hidden="true"]'));
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!fo.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });
  // the deep-dive dialog restarts page scrolling when it closes; the folder is still open underneath
  document.addEventListener('close', (e) => { if (active && (e.target as Element).matches?.('dialog.dd')) getLenis()?.stop(); }, true);
  let rt = 0;
  addEventListener('resize', () => { if (!active || innerWidth === openW) return; clearTimeout(rt); rt = window.setTimeout(() => { active?.tl?.kill(); closing = true; cleanup(); }, 120); });

  ScrollTrigger.refresh();
  return { open, close };
}
