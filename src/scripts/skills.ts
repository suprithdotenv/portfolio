/** Skills: tabbed clusters, cursor-attracted chips, evidence on hover/focus, links into the case studies. */
import type gsap from 'gsap';

type Opts = { gsap: typeof gsap; reduce: boolean; fine: boolean; openProject: (id: string) => void };
const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => Array.from(c.querySelectorAll<T>(s));

export function initSkills({ gsap, reduce, fine, openProject }: Opts) {
  const root = document.querySelector<HTMLElement>('[data-skills]');
  if (!root) return;
  const tabs = $$<HTMLButtonElement>('[data-cat]', root);
  const fields = $$<HTMLElement>('[data-field]', root);
  const dName = root.querySelector('[data-d-name]')!, dEv = root.querySelector('[data-d-ev]')!, dProj = root.querySelector<HTMLElement>('[data-d-proj]')!;
  let pinned: HTMLElement | null = null;

  const show = (chip: HTMLElement) => {
    dName.textContent = chip.dataset.name ?? '';
    dEv.textContent = chip.dataset.evidence ?? '';
    dProj.replaceChildren();
    (chip.dataset.projects ?? '').split('|').filter(Boolean).forEach((p) => {
      const [id, name] = p.split(':');
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.open = id; b.textContent = `${name} ↗`;
      b.setAttribute('aria-label', `Open the ${name} case study`);
      dProj.append(b);
    });
  };

  const select = (cat: string, focus = false) => {
    tabs.forEach((t) => { const on = t.dataset.cat === cat; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    fields.forEach((f) => {
      const on = f.dataset.field === cat;
      f.hidden = !on;
      if (on && !reduce) gsap.fromTo($$('.sk', f), { opacity: 0, y: 18, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'expo.out', stagger: 0.045, clearProps: 'opacity,scale' });
    });
    pinned?.classList.remove('pin'); pinned = null;
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.cat!));
    t.addEventListener('mouseenter', () => { if (fine && t.getAttribute('aria-selected') !== 'true') select(t.dataset.cat!); });
    t.addEventListener('keydown', (e) => {
      const k = e.key;
      if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) return;
      e.preventDefault();
      const n = k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : (i + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      select(tabs[n].dataset.cat!, true);
    });
  });

  const chips = $$<HTMLElement>('[data-skill]', root);
  chips.forEach((c) => {
    c.addEventListener('mouseenter', () => { if (!pinned) show(c); });
    c.addEventListener('focus', () => { if (!pinned) show(c); });
    c.addEventListener('click', () => {
      if (pinned === c) { c.classList.remove('pin'); pinned = null; return; }
      pinned?.classList.remove('pin'); pinned = c; c.classList.add('pin'); show(c);
    });
  });
  const first = chips[0]; if (first) show(first);

  /* ---- connections: a skill reaches out to the projects that evidence it; a project lights every skill it evidences ---- */
  const stage = root.querySelector<HTMLElement>('.stage')!;
  const svg = root.querySelector<SVGSVGElement>('[data-links]')!;
  const nodes = $$<HTMLElement>('[data-rail-node]', root);
  const nodeBy = (id: string) => nodes.find((n) => n.dataset.railNode === id)!;
  const clear = () => { svg.replaceChildren(); nodes.forEach((n) => n.classList.remove('lit', 'dim')); chips.forEach((c) => c.classList.remove('rel', 'dim')); };
  const curve = (a: HTMLElement, b: HTMLElement) => {
    const s = stage.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const x1 = ra.left + ra.width / 2 - s.left, y1 = ra.bottom - s.top, x2 = rb.left + rb.width / 2 - s.left, y2 = rb.top - s.top, d = Math.max(30, (y2 - y1) * 0.5);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M${x1} ${y1}C${x1} ${y1 + d} ${x2} ${y2 - d} ${x2} ${y2}`);
    svg.append(path);
    if (!reduce) { const len = path.getTotalLength(); gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.7, ease: 'expo.out' }); }
  };
  const linkSkill = (c: HTMLElement) => {
    clear();
    const ids = (c.dataset.projects ?? '').split('|').filter(Boolean).map((p) => p.split(':')[0]);
    nodes.forEach((n) => n.classList.toggle('lit', ids.includes(n.dataset.railNode!))); nodes.forEach((n) => n.classList.toggle('dim', !ids.includes(n.dataset.railNode!)));
    ids.forEach((id) => curve(c, nodeBy(id)));
  };
  const linkProject = (id: string) => {
    clear();
    const field = fields.find((f) => !f.hidden); if (!field) return;
    const mine = $$<HTMLElement>('[data-skill]', field);
    nodes.forEach((n) => { n.classList.toggle('lit', n.dataset.railNode === id); n.classList.toggle('dim', n.dataset.railNode !== id); });
    mine.forEach((c) => { const uses = (c.dataset.projects ?? '').split('|').some((p) => p.startsWith(id + ':')); c.classList.toggle('rel', uses); c.classList.toggle('dim', !uses); if (uses) curve(c, nodeBy(id)); });
  };
  chips.forEach((c) => {
    c.addEventListener('mouseenter', () => { if (!pinned) linkSkill(c); });
    c.addEventListener('focus', () => { if (!pinned) linkSkill(c); });
    c.addEventListener('mouseleave', () => { if (!pinned) clear(); });
    c.addEventListener('blur', () => { if (!pinned) clear(); });
    c.addEventListener('click', () => { if (pinned) linkSkill(pinned); else clear(); });
  });
  nodes.forEach((n) => {
    n.addEventListener('mouseenter', () => linkProject(n.dataset.railNode!));
    n.addEventListener('focus', () => linkProject(n.dataset.railNode!));
    n.addEventListener('mouseleave', () => { if (pinned) linkSkill(pinned); else clear(); });
    n.addEventListener('blur', () => { if (pinned) linkSkill(pinned); else clear(); });
  });
  tabs.forEach((t) => t.addEventListener('click', clear));
  addEventListener('resize', () => { if (pinned) linkSkill(pinned); else clear(); });

  // chips lean toward the pointer, like a loose cluster
  if (reduce || !fine) return;
  fields.forEach((f) => {
    const list = $$<HTMLElement>('.sk', f);
    const q = list.map((el) => ({ el, x: gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' }) }));
    f.addEventListener('pointermove', (e) => {
      const ev = e as PointerEvent;
      q.forEach(({ el, x, y }) => {
        const r = el.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy);
        const pull = Math.max(0, 1 - d / 190);
        x(dx * 0.22 * pull); y(dy * 0.22 * pull);
      });
    });
    f.addEventListener('pointerleave', () => q.forEach(({ x, y }) => { x(0); y(0); }));
  });
  void openProject;
}
