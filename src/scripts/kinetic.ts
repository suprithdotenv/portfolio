/**
 * Kinetic type: every letter of a display heading is its own target.
 *
 * Near the pointer a letter gets thinner (variable-font weight), is pulled toward the cursor (magnetic), swells, leans
 * into the direction the cursor travels and stretches with its speed. Falloff is a smoothstep. Every channel is a
 * damped spring and neighbours on a line are spring-coupled, so a disturbance overshoots and travels along the word
 * as a wave instead of every letter easing identically. Widths are locked so a weight change never reflows neighbours.
 *
 * Tracking is on `window`, not on the heading: the hero portrait canvas sits above the name and the ghost word
 * and would swallow the events. Distances are computed from geometry.
 *
 * Touch / no hover: there is no cursor, so each heading plays one staggered weight wave when it scrolls into view
 * (and responds to a finger held on it). Reduced motion: nothing is split or animated.
 *
 * The loop runs only while the pointer moved recently or a letter is still settling.
 */
import gsap from 'gsap';

type Cfg = { rest: number; near: number; radius: number; mag: number; grow: number };
// every animated channel is a spring: w weight, x/y magnetic offset, s swell, k lean (skew), t stretch (scaleY)
type Ch = 'w' | 'x' | 'y' | 's' | 'k' | 't';
const CH: Ch[] = ['w', 'x', 'y', 's', 'k', 't'];
type L = { el: HTMLElement; v: Record<Ch, number>; d: Record<Ch, number>; p: number; cx: number; cy: number; line: number };
type G = { host: HTMLElement; ls: L[]; cfg: Cfg; settling: boolean; waved: boolean };

const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const groups: G[] = [];
let pt: { x: number; y: number } | null = null;
const pv = { x: 0, y: 0 }; // smoothed pointer velocity, px per frame
let lastMove = 0, raf = 0, waving = 0, bound = false, lastT = 0;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Freeze each letter's box at its width in the rest weight so animating weight cannot reflow neighbours. */
function lock(ls: L[], rest: number) {
  ls.forEach((l) => { l.el.style.width = ''; });
  const saved = ls.map((l) => [l.el.style.fontVariationSettings, l.el.style.transform] as const);
  ls.forEach((l) => { l.el.style.fontVariationSettings = `'wght' ${rest}`; l.el.style.transform = 'none'; });
  const w = ls.map((l) => l.el.getBoundingClientRect().width);
  ls.forEach((l, i) => { l.el.style.display = 'inline-block'; l.el.style.width = `${w[i]}px`; l.el.style.textAlign = 'center'; [l.el.style.fontVariationSettings, l.el.style.transform] = saved[i]; });
  // letters on the same visual line are neighbours: the wave travels along them
  let line = 0, lastTop = -1e9;
  ls.forEach((l) => { const top = l.el.getBoundingClientRect().top; if (Math.abs(top - lastTop) > 8) line++; lastTop = top; l.line = line; });
}

const K = 190, D = 21, COUPLE = 70; // spring stiffness, damping, neighbour coupling

function tick(now: number) {
  raf = 0;
  const dt = Math.min(0.034, lastT ? (now - lastT) / 1000 : 0.016); lastT = now;
  const live = pt && now - lastMove < 450;
  pv.x *= 0.86; pv.y *= 0.86;
  let busy = false;
  for (const g of groups) {
    const hr = g.host.getBoundingClientRect();
    if (hr.bottom < -50 || hr.top > innerHeight + 50) continue;
    const R = g.cfg.radius, c = g.cfg;
    const inside = !!pt && pt.x > hr.left - R && pt.x < hr.right + R && pt.y > hr.top - R && pt.y < hr.bottom + R;
    if (!inside && !g.settling && !waving) continue;
    const n = g.ls.length, tg: Record<Ch, number>[] = [];
    for (const l of g.ls) {
      const r = l.el.getBoundingClientRect();
      l.cx = r.left + r.width / 2 - l.v.x; l.cy = r.top + r.height / 2 - l.v.y; // untransformed centre
      const t: Record<Ch, number> = { w: c.rest, x: 0, y: 0, s: 1, k: 0, t: 1 };
      if (pt && inside) {
        const dx = pt.x - l.cx, dy = pt.y - l.cy, d = Math.hypot(dx, dy), f = smooth(Math.max(0, 1 - d / R));
        t.w = c.rest + (c.near - c.rest) * f;
        const m = d > 1 ? (c.mag * f) / d : 0;
        t.x = dx * m; t.y = dy * m; t.s = 1 + c.grow * f;
        t.k = clamp(pv.x * 0.55, -9, 9) * f;                       // the letter leans into the direction the cursor travels
        t.t = 1 + clamp(Math.abs(pv.y) * 0.012 + Math.abs(pv.x) * 0.004, 0, 0.09) * f; // and stretches a little with speed
      }
      if (l.p) t.w -= (c.rest - c.near) * 0.8 * Math.sin(Math.PI * l.p); // touch-device wave
      tg.push(t);
    }
    let moving = false;
    g.ls.forEach((l, i) => {
      for (const ch of CH) {
        let a = (tg[i][ch] - l.v[ch]) * K - l.d[ch] * D;
        if (ch === 'w' || ch === 'x' || ch === 'k') { // coupling to the neighbours on the same line: a disturbance propagates
          const L0 = i > 0 && g.ls[i - 1].line === l.line ? g.ls[i - 1].v[ch] : l.v[ch];
          const R0 = i < n - 1 && g.ls[i + 1].line === l.line ? g.ls[i + 1].v[ch] : l.v[ch];
          a += ((L0 + R0) / 2 - l.v[ch]) * COUPLE * (ch === 'w' ? 1 : 0.0006 * 100);
        }
        l.d[ch] += a * dt; l.v[ch] += l.d[ch] * dt;
        const tol = ch === 'w' ? 0.4 : ch === 's' || ch === 't' ? 0.0015 : 0.03;
        if (Math.abs(tg[i][ch] - l.v[ch]) > tol || Math.abs(l.d[ch]) > tol * 8) moving = true;
        else { l.v[ch] = tg[i][ch]; l.d[ch] = 0; }
      }
      const v = l.v;
      l.el.style.fontVariationSettings = `'wght' ${clamp(v.w, 100, 900).toFixed(0)}`;
      const sx = v.s * (1 + (c.rest - clamp(v.w, 100, 900)) * 0.00012), sy = v.s * v.t; // thin letters read a touch wider
      l.el.style.transform = Math.abs(v.x) > 0.01 || Math.abs(v.y) > 0.01 || Math.abs(v.k) > 0.05 || Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001
        ? `translate3d(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px, 0) skewX(${(-v.k).toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})` : '';
    });
    g.settling = moving; if (moving) busy = true;
  }
  if (live || busy || waving) raf = requestAnimationFrame(tick); else lastT = 0;
}
const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

function bind() {
  if (bound) return; bound = true;
  let lx = 0, ly = 0;
  const set = (e: PointerEvent) => {
    pv.x = pv.x * 0.7 + (e.clientX - lx) * 0.3; pv.y = pv.y * 0.7 + (e.clientY - ly) * 0.3;
    lx = e.clientX; ly = e.clientY; pt = { x: lx, y: ly }; lastMove = performance.now(); go();
  };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) set(e); }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { lx = e.clientX; ly = e.clientY; set(e); } }, { passive: true });
  const off = () => { pt = null; groups.forEach((g) => { g.settling = true; }); go(); };
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') off(); }, { passive: true });
  addEventListener('pointercancel', off, { passive: true });
  document.documentElement.addEventListener('pointerleave', off);
  addEventListener('scroll', () => { if (pt && fine) { lastMove = performance.now(); go(); } }, { passive: true });
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(() => groups.forEach((g) => { lock(g.ls, g.cfg.rest); }), 160); });
}

/** Make `els` (already split into one element per letter) respond to the pointer. */
export function kinetic(host: HTMLElement, els: HTMLElement[], cfg?: Partial<Cfg>) {
  if (reduce || !els.length) return;
  const cs = getComputedStyle(host), fs = parseFloat(cs.fontSize) || 48;
  const rest = Math.round(parseFloat(cs.fontWeight) || 760);
  const c: Cfg = { rest, near: Math.max(160, rest - 520), radius: Math.min(300, Math.max(110, fs * 1.15)), mag: Math.min(16, Math.max(4, fs * 0.075)), grow: 0.07, ...cfg };
  const ls: L[] = els.map((el) => ({ el, v: { w: c.rest, x: 0, y: 0, s: 1, k: 0, t: 1 }, d: { w: 0, x: 0, y: 0, s: 0, k: 0, t: 0 }, p: 0, cx: 0, cy: 0, line: 0 }));
  lock(ls, c.rest);
  const g: G = { host, ls, cfg: c, settling: false, waved: false };
  groups.push(g);
  bind();
  if (!fine) { // touch: one staggered weight wave on first sight
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting || g.waved) return;
      g.waved = true; io.disconnect();
      waving++; go();
      gsap.fromTo(ls, { p: 0 }, { p: 1, duration: 0.9, ease: 'sine.inOut', stagger: { each: 0.045, from: 'start' }, onComplete: () => { ls.forEach((l) => { l.p = 0; }); g.settling = true; waving = Math.max(0, waving - 1); go(); } });
    }, { threshold: 0.6 });
    io.observe(host);
  }
}

/**
 * Split the text inside `host` into word and letter spans (keeping <br> and inline elements such as .tone),
 * add a screen-reader copy, and register the letters. Safe to call after SplitText has already wrapped words.
 */
export function kineticText(host: HTMLElement, cfg?: Partial<Cfg>) {
  if (reduce || host.dataset.kin) return;
  host.dataset.kin = '1';
  const label = (host.textContent || '').replace(/\s+/g, ' ').trim();
  const letters: HTMLElement[] = [];
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        const txt = n.textContent || '';
        if (!txt.trim()) return;
        const frag = document.createDocumentFragment();
        txt.split(/(\s+)/).forEach((tok) => {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'kw'; w.style.cssText = 'display:inline-block;white-space:nowrap'; w.setAttribute('aria-hidden', 'true');
          [...tok].forEach((ch) => { const s = document.createElement('span'); s.className = 'kl'; s.textContent = ch; w.appendChild(s); letters.push(s); });
          frag.appendChild(w);
        });
        n.parentNode!.replaceChild(frag, n);
      } else if (n.nodeType === 1 && !(n as Element).classList.contains('sr-only') && (n as Element).tagName !== 'BR') walk(n);
    });
  };
  walk(host);
  const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = label; host.prepend(sr);
  kinetic(host, letters, cfg);
}
