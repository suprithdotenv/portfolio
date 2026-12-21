/**
 * "Explore the engineering": full-screen case-study dialogs.
 * Native <dialog> gives focus trapping, Esc handling and inert background for free.
 */
import type gsap from 'gsap';
import type Lenis from 'lenis';

type Opts = {
  gsap: typeof gsap;
  getLenis: () => Lenis | null;
  reduce: boolean;
};

const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => Array.from(c.querySelectorAll<T>(s));

export function initDeepDive({ gsap, getLenis, reduce }: Opts) {
  const dialogs = new Map<string, HTMLDialogElement>();
  $$<HTMLDialogElement>('dialog[data-dd]').forEach((d) => dialogs.set(d.dataset.dd!, d));
  let current: string | null = null;
  let opener: HTMLElement | null = null;
  const stoppers = new Map<string, () => void>();

  /* ---- architecture diagram: select a node, or trace the whole flow ---- */
  function wireFlow(dlg: HTMLDialogElement) {
    const flow = dlg.querySelector<HTMLElement>('[data-flow]');
    if (!flow) return;
    const nodes = $$<HTMLButtonElement>('[data-node]', flow);
    const panes = $$<HTMLElement>('[data-pane]', flow);
    const trace = flow.querySelector<HTMLButtonElement>('[data-trace]')!;
    let timer = 0, playing = false;
    const select = (i: number, pulse = false) => {
      nodes.forEach((n, k) => n.setAttribute('aria-pressed', String(k === i)));
      panes.forEach((p, k) => { p.hidden = k !== i; });
      if (pulse && !reduce) { nodes[i].classList.remove('packet'); void nodes[i].offsetWidth; nodes[i].classList.add('packet'); }
      if (!reduce) gsap.fromTo(panes[i], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out' });
    };
    const stop = () => { playing = false; clearTimeout(timer); trace.firstChild!.textContent = 'Trace the data flow '; trace.querySelector('.ic')!.textContent = '▶'; };
    const run = (i: number) => {
      if (!playing) return;
      select(i, true);
      if (i + 1 < nodes.length) timer = window.setTimeout(() => run(i + 1), reduce ? 2600 : 1700);
      else timer = window.setTimeout(stop, 2200);
    };
    nodes.forEach((n, i) => n.addEventListener('click', () => { stop(); select(i, true); }));
    trace.addEventListener('click', () => {
      if (playing) { stop(); return; }
      playing = true; trace.firstChild!.textContent = 'Pause trace '; trace.querySelector('.ic')!.textContent = '❚❚'; run(0);
    });
    stoppers.set(dlg.dataset.dd!, stop);
  }

  /* ---- chapters: smooth scroll inside the dialog, highlight the current one ---- */
  function wireChapters(dlg: HTMLDialogElement) {
    const scroller = dlg.querySelector<HTMLElement>('[data-dd-scroll]')!;
    const links = $$<HTMLAnchorElement>('[data-chap]', dlg);
    const bar = dlg.querySelector<HTMLElement>('.dd-bar')!, strip = dlg.querySelector<HTMLElement>('.dd-chap')!;
    links.forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const el = document.getElementById(a.getAttribute('href')!.slice(1));
      if (el) scroller.scrollTo({ top: el.offsetTop - bar.offsetHeight - 6, behavior: reduce ? 'auto' : 'smooth' });
    }));
    let ticking = false;
    scroller.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        let on = -1;
        links.forEach((a, i) => { const el = document.getElementById(a.getAttribute('href')!.slice(1)); if (el && el.offsetTop - bar.offsetHeight - 80 <= scroller.scrollTop) on = i; });
        links.forEach((a, i) => a.classList.toggle('on', i === on));
        // on phones the chapter strip scrolls sideways: keep the current chapter in view
        const cur = links[on];
        if (cur && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: cur.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
      });
    }, { passive: true });
  }

  dialogs.forEach((dlg, id) => {
    wireFlow(dlg); wireChapters(dlg);
    dlg.querySelector('[data-dd-close]')?.addEventListener('click', () => close());
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.querySelector<HTMLElement>('[data-dd-next]')?.addEventListener('click', (e) => open((e.currentTarget as HTMLElement).dataset.ddNext!, { swap: true }));
    void id;
  });

  function lockPage(on: boolean) {
    document.documentElement.classList.toggle('dd-open', on);
    const l = getLenis();
    if (on) l?.stop(); else l?.start();
  }

  function open(id: string, o: { swap?: boolean; fromHash?: boolean } = {}) {
    const dlg = dialogs.get(id);
    if (!dlg || (current === id && dlg.open)) return;
    const prev = current ? dialogs.get(current) : null;
    if (!o.swap) opener = (document.activeElement as HTMLElement) ?? null;
    dlg.showModal();
    lockPage(true);
    const scroller = dlg.querySelector<HTMLElement>('[data-dd-scroll]')!;
    scroller.scrollTop = 0;
    current = id;
    if (!o.fromHash) history.pushState({ dd: id }, '', `#explore=${id}`);

    const settle = () => { if (prev && prev !== dlg) { stoppers.get(prev.dataset.dd!)?.(); prev.close(); } dlg.querySelector<HTMLElement>('[data-dd-close]')?.focus({ preventScroll: true }); };
    if (reduce) { settle(); return; }
    gsap.fromTo(dlg, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 0.9, ease: 'expo.inOut', onComplete: () => { dlg.style.clipPath = ''; settle(); } });
    gsap.from(dlg.querySelectorAll('.dd-hero > *, .dd-visual > *'), { y: 46, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.07, delay: 0.5 });
  }

  function close(o: { fromPop?: boolean } = {}) {
    const dlg = current ? dialogs.get(current) : null;
    if (!dlg || !dlg.open) return;
    const id = current!;
    const finish = () => {
      stoppers.get(id)?.(); dlg.close(); dlg.style.clipPath = ''; current = null; lockPage(false);
      if (!o.fromPop) history.replaceState(null, '', `#${id}`);
      opener?.focus?.({ preventScroll: true }); opener = null;
    };
    if (reduce) return finish();
    gsap.to(dlg, { clipPath: 'inset(0 0 100% 0)', duration: 0.7, ease: 'expo.inOut', onComplete: finish });
  }

  const fromHash = () => {
    const m = location.hash.match(/^#explore=([\w-]+)$/);
    return m && dialogs.has(m[1]) ? m[1] : null;
  };
  window.addEventListener('popstate', () => {
    const id = fromHash();
    if (id) open(id, { fromHash: true }); else if (current) close({ fromPop: true });
  });

  // any element with data-open launches a case study (project buttons, skill detail chips)
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-open]');
    if (t) { e.preventDefault(); open(t.dataset.open!); }
  });

  return {
    open: (id: string) => open(id),
    openFromHash: () => { const id = fromHash(); if (id) open(id, { fromHash: true }); },
  };
}
