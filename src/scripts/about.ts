/**
 * About workspace: one editor. The file tree opens files into closable tabs, folders collapse, lines that link to another
 * file open it on click, the status bar follows the line under the pointer (or the arrow keys), and each file's lines
 * slide in when it opens. Reduced motion: files switch instantly. Nothing in the editor is executed.
 */
import type gsap from 'gsap';

type Opts = { gsap: typeof gsap; reduce: boolean; fine: boolean };
const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => Array.from(c.querySelectorAll<T>(s));

export function initAbout({ gsap, reduce }: Opts) {
  const root = document.querySelector<HTMLElement>('[data-about]');
  if (!root) return;
  const tabs = $$('[data-tab]', root), wraps = $$('[data-tabw]', root), files = $$('[data-file]', root), panels = $$('[data-panel]', root);
  const title = root.querySelector('[data-title]')!, pos = root.querySelector('[data-pos]')!, kind = root.querySelector('[data-kindlabel]')!, crumb = root.querySelector('[data-crumb]')!, empty = root.querySelector<HTMLElement>('[data-empty]')!;
  const scroller = root.querySelector<HTMLElement>('.scroll')!;
  // The editor and file tree scroll on their own, but only while they have room to move in the wheel's direction.
  // Once they reach an end (or have nothing to scroll) the wheel goes on to the page. Lenis's data-lenis-prevent
  // would swallow the wheel completely and make the page feel stuck while the pointer is over the editor.
  [scroller, ...$$('.tree', root)].forEach((el) => el.addEventListener('wheel', (e) => {
    const room = (e as WheelEvent).deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    if (room) e.stopPropagation();
  }, { passive: true }));
  const dirOf: Record<string, string> = {};
  files.forEach((f) => { dirOf[f.dataset.file!] = f.closest('[data-fold]')?.getAttribute('data-fold') || ''; });
  let open = wraps.filter((w) => !w.hidden).map((w) => w.dataset.tabw!);
  let current = 'about';
  const panel = (id: string) => panels.find((p) => p.dataset.panel === id)!;
  const fileName = (id: string) => (tabs.find((t) => t.dataset.tab === id)!.lastChild?.textContent || '').trim();

  function paint(id: string | null, animate: boolean, focusTab = false) {
    current = id ?? '';
    tabs.forEach((t) => { const on = t.dataset.tab === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focusTab) t.focus(); });
    files.forEach((f) => f.setAttribute('aria-pressed', String(f.dataset.file === id)));
    panels.forEach((p) => { p.hidden = p.dataset.panel !== id; });
    empty.hidden = !!id;
    if (!id) { title.textContent = 'suprith'; crumb.innerHTML = 'suprith'; kind.textContent = ''; pos.textContent = ''; return; }
    const d = dirOf[id], n = fileName(id);
    title.textContent = `suprith / ${d ? d + ' / ' : ''}${n}`;
    crumb.innerHTML = `suprith <b>›</b> ${d ? d + ' <b>›</b> ' : ''}${n}`;
    kind.textContent = panel(id).dataset.lang || ''; pos.textContent = 'Ln 1, Col 1';
    scroller.scrollTop = 0;
    const lines = $$('li', panel(id));
    gsap.killTweensOf(lines);
    gsap.set(lines, { clearProps: 'opacity,transform' });
    if (reduce || !animate) return;
    gsap.fromTo(lines, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.5, ease: 'expo.out', stagger: Math.min(0.022, 0.5 / Math.max(lines.length, 1)), clearProps: 'opacity,transform' });
  }
  function show(id: string, focus = false) {
    if (!open.includes(id)) { open.push(id); wraps.find((w) => w.dataset.tabw === id)!.hidden = false; }
    const f = files.find((x) => x.dataset.file === id)!, fold = f.closest('[data-fold]');
    if (fold?.classList.contains('shut')) toggle(fold as HTMLElement);
    if (id === current && !focus) return;
    paint(id, true, focus);
  }
  function close(id: string) {
    const i = open.indexOf(id); if (i < 0) return;
    open.splice(i, 1); wraps.find((w) => w.dataset.tabw === id)!.hidden = true;
    if (id === current) { const next = open[Math.min(i, open.length - 1)]; paint(next ?? null, true); }
  }
  function toggle(fold: HTMLElement) {
    const shut = fold.classList.toggle('shut');
    fold.querySelector('[data-dirbtn]')!.setAttribute('aria-expanded', String(!shut));
  }
  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab!)));
  $$('[data-close]', root).forEach((x) => x.addEventListener('click', () => close(x.dataset.close!)));
  files.forEach((f) => f.addEventListener('click', () => show(f.dataset.file!)));
  $$('[data-dirbtn]', root).forEach((b) => b.addEventListener('click', () => toggle(b.closest('[data-fold]') as HTMLElement)));
  root.querySelector('[role=tablist]')!.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key, shown = tabs.filter((t) => open.includes(t.dataset.tab!)), i = shown.findIndex((t) => t.dataset.tab === current);
    const n = k === 'ArrowRight' ? (i + 1) % shown.length : k === 'ArrowLeft' ? (i - 1 + shown.length) % shown.length : k === 'Home' ? 0 : k === 'End' ? shown.length - 1 : -1;
    if (n < 0 || !shown.length) return; e.preventDefault(); show(shown[n].dataset.tab!, true);
  });

  // active line: follows the pointer, and the arrow keys when the file has focus
  const setPos = (li: Element | null) => {
    panels.forEach((p) => $$('li.cur', p).forEach((x) => x.classList.remove('cur')));
    if (!li) return;
    li.classList.add('cur');
    pos.textContent = `Ln ${(li as HTMLElement).dataset.ln}, Col 1`;
  };
  panels.forEach((p) => {
    p.addEventListener('pointerover', (e) => setPos((e.target as Element).closest('li')));
    p.addEventListener('pointerleave', () => setPos(null));
    p.addEventListener('click', (e) => {
      const li = (e.target as Element).closest('li');
      if ((e.target as Element).closest('a')) return;
      if (li?.dataset.go) show(li.dataset.go); else if (li) setPos(li);
    });
    p.addEventListener('keydown', (e) => {
      const k = (e as KeyboardEvent).key;
      if (k !== 'ArrowDown' && k !== 'ArrowUp' && k !== 'Enter') return;
      const lis = $$('li', p), cur = lis.findIndex((l) => l.classList.contains('cur'));
      if (k === 'Enter') { const go = lis[cur]?.dataset.go; if (go) { e.preventDefault(); show(go); } return; }
      e.preventDefault();
      const n = Math.max(0, Math.min(lis.length - 1, cur < 0 ? 0 : cur + (k === 'ArrowDown' ? 1 : -1)));
      setPos(lis[n]); lis[n].scrollIntoView({ block: 'nearest' });
    });
  });

  // the first file types in as the editor scrolls into view
  if (!reduce) {
    const lines = $$('li', panel('about'));
    gsap.set(lines, { opacity: 0 });
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return; io.disconnect();
      gsap.to(lines, { opacity: 1, duration: 0.5, ease: 'power2.out', stagger: 0.04, delay: 0.3, clearProps: 'opacity' });
    }, { threshold: 0.35 });
    io.observe(root.querySelector('[data-win]')!);
  }
}
