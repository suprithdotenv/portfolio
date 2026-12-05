/**
 * Procedural ink-illustration generator for the footer crowd.
 *
 * Every line is one stroke weight in one ink colour; outlines are jittered and smoothed through Catmull-Rom
 * curves so they read as pen lines, not vectors. Each character is described by a small spec (hair, face,
 * clothing, pose, prop), so the crowd is a designed cast of individuals, not one figure with random swaps.
 *
 * Coordinates are local to each character: the origin is the base of the neck. The head group is drawn
 * around that origin so it can rotate toward the cursor.
 */

type P = [number, number];
type Rng = () => number;
const INK = '#121212';
const PAPER = '#ffffff';
const SW = 2.5;

export function rng(seed: number): Rng {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const f = (n: number) => Math.round(n * 10) / 10;

/** jittered Catmull-Rom path through points */
function pen(pts: P[], r: Rng, closed = false, amp = 0.7): string {
  const q = pts.map(([x, y]) => [x + (r() - 0.5) * 2 * amp, y + (r() - 0.5) * 2 * amp] as P);
  const n = q.length;
  const g = (i: number) => (closed ? q[(i + n) % n] : q[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(q[0][0])} ${f(q[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}
const mirror = (pts: P[]): P[] => pts.map(([x, y]) => [-x, y] as P);
const el = (d: string, fill = 'none', stroke = INK, w = SW) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const circ = (x: number, y: number, rad: number, fill = INK, stroke = 'none') => `<circle cx="${f(x)}" cy="${f(y)}" r="${rad}" fill="${fill}" stroke="${stroke}" stroke-width="${SW}"/>`;
const ell = (x: number, y: number, rx: number, ry: number, fill = PAPER, w = SW) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;

export type Spec = {
  hair: 'crop' | 'side' | 'curly' | 'afro' | 'long' | 'pony' | 'bun' | 'bob' | 'bald' | 'scarf' | 'cap' | 'beanie' | 'wave';
  eyes?: 'dot' | 'oval' | 'happy' | 'lash' | 'sleepy';
  brow?: 'flat' | 'arch' | 'worry' | 'raise' | 'frown';
  mouth?: 'smile' | 'grin' | 'flat' | 'o' | 'smirk' | 'sad';
  glasses?: 'round' | 'rect' | 'cat';
  beard?: 'full' | 'goatee' | 'stubble' | 'moustache';
  top: 'crew' | 'vneck' | 'collar' | 'hoodie' | 'jacket' | 'sweater' | 'kurta' | 'tank';
  fill?: 'black' | 'white';
  pose?: 'down' | 'crossed' | 'wave' | 'chin' | 'hold' | 'pocket';
  prop?: 'book' | 'laptop' | 'ball' | 'mug' | 'phone';
  acc?: 'headphones' | 'backpack' | 'lanyard' | 'earring' | 'scarfneck';
  hairFill?: 'black' | 'white'; // white = grey/blond, drawn as outline only
  build?: number;               // shoulder half-width multiplier
  face?: number;                // head width multiplier
  tilt?: number;                // head tilt degrees
};

function head(s: Spec, r: Rng): { back: string; front: string } {
  const fw = 23 * (s.face ?? 1), fh = 28, cy = -29;
  const hf = s.hairFill === 'white' ? PAPER : INK;
  const hl = hf === INK ? PAPER : INK; // highlight strokes
  let back = '', front = '';
  const strands = (pts: P[][]) => pts.map((p) => el(pen(p, r, false, 0.5), 'none', hl, 1.4)).join('');

  switch (s.hair) {
    case 'long':
      back += el(pen([[-fw - 4, cy], [-fw - 7, cy + 30], [-fw - 5, 30], [-fw + 6, 34], [fw - 6, 34], [fw + 5, 30], [fw + 7, cy + 30], [fw + 4, cy], [0, cy - fh - 6]], r, true), hf);
      break;
    case 'bob':
      back += el(pen([[-fw - 5, cy - 4], [-fw - 7, cy + 24], [-fw + 2, cy + 38], [fw - 2, cy + 38], [fw + 7, cy + 24], [fw + 5, cy - 4], [0, cy - fh - 6]], r, true), hf);
      break;
    case 'pony':
      back += el(pen([[fw - 3, cy - 18], [fw + 14, cy - 12], [fw + 22, cy + 8], [fw + 14, cy + 30], [fw + 6, cy + 22], [fw + 9, cy + 6], [fw + 4, cy - 8]], r, true), hf) + circ(fw + 3, cy - 16, 3.2, PAPER, INK);
      break;
    case 'bun':
      back += el(pen([[-8, cy - fh - 4], [-10, cy - fh - 16], [0, cy - fh - 22], [10, cy - fh - 16], [8, cy - fh - 4]], r, true), hf);
      break;
    case 'afro':
      back += el(pen(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * (fw + 12 + (i % 2) * 2.5), cy - 6 + Math.sin(a) * (fh + 6 + (i % 2) * 2.5)] as P; }), r, true, 1.2), hf);
      break;
    case 'scarf':
      back += el(pen([[-fw - 7, cy - 6], [-fw - 10, cy + 26], [-fw - 18, 40], [-fw + 4, 48], [fw - 4, 48], [fw + 18, 40], [fw + 10, cy + 26], [fw + 7, cy - 6], [fw + 2, cy - fh - 6], [-fw - 2, cy - fh - 6]], r, true), hf === INK ? INK : PAPER);
      break;
  }
  const skin = `<ellipse cx="0" cy="${cy}" rx="${f(fw)}" ry="${fh}" fill="${PAPER}" stroke="${INK}" stroke-width="${SW}"/>`;
  const ears = s.hair === 'scarf' ? '' : el(pen([[-fw + 1, cy - 4], [-fw - 5, cy - 3], [-fw - 5, cy + 6], [-fw + 1, cy + 8]], r), PAPER) + el(pen([[fw - 1, cy - 4], [fw + 5, cy - 3], [fw + 5, cy + 6], [fw - 1, cy + 8]], r), PAPER);

  // ---- face
  const eyes = s.eyes ?? 'dot';
  const ex = 9.5 * (s.face ?? 1), ey = cy + 1;
  let face = '';
  const eye = (sx: number) => {
    const x = sx * ex;
    if (eyes === 'dot') return circ(x, ey, 2.3);
    if (eyes === 'oval') return `<ellipse cx="${f(x)}" cy="${ey}" rx="2.2" ry="3.1" fill="${INK}"/>`;
    if (eyes === 'happy') return el(`M${f(x - 4)} ${ey + 1.5}Q${f(x)} ${ey - 4.5} ${f(x + 4)} ${ey + 1.5}`, 'none', INK, 2);
    if (eyes === 'sleepy') return el(`M${f(x - 4)} ${ey}Q${f(x)} ${ey + 3.5} ${f(x + 4)} ${ey}`, 'none', INK, 2);
    return circ(x, ey, 2.2) + el(`M${f(x + sx * 2)} ${ey - 2}l${sx * 3.4} -2.4`, 'none', INK, 1.5);
  };
  face += eye(-1) + eye(1);
  const by = cy - 8;
  const brow = s.brow ?? 'arch';
  const bw = (sx: number) => {
    const x = sx * ex;
    if (brow === 'flat') return el(`M${f(x - 5)} ${by}L${f(x + 5)} ${by}`, 'none', INK, 2);
    if (brow === 'worry') return el(`M${f(x - sx * 5)} ${by - 3}L${f(x + sx * 5)} ${by + 1}`, 'none', INK, 2);
    if (brow === 'frown') return el(`M${f(x - sx * 5)} ${by + 1}L${f(x + sx * 5)} ${by - 3}`, 'none', INK, 2.2);
    if (brow === 'raise') return el(`M${f(x - 5)} ${by - 2}Q${f(x)} ${by - 7} ${f(x + 5)} ${by - 2}`, 'none', INK, 2);
    return el(`M${f(x - 5)} ${by}Q${f(x)} ${by - 4} ${f(x + 5)} ${by}`, 'none', INK, 2);
  };
  face += bw(-1) + bw(1);
  face += el(`M0 ${cy + 2}L${s.hair === 'bald' ? 2.6 : 2.2} ${cy + 9}L-1.4 ${cy + 10}`, 'none', INK, 1.8); // nose
  const my = cy + 16;
  const mo = s.mouth ?? 'smile';
  if (mo === 'smile') face += el(`M-6 ${my}Q0 ${my + 6} 6 ${my}`, 'none', INK, 2);
  else if (mo === 'grin') face += el(`M-7 ${my - 1}Q0 ${my + 8} 7 ${my - 1}Z`, PAPER, INK, 2) + el(`M-5.5 ${my + 1.6}L5.5 ${my + 1.6}`, 'none', INK, 1.1);
  else if (mo === 'flat') face += el(`M-5 ${my + 1}L5 ${my + 1}`, 'none', INK, 2);
  else if (mo === 'o') face += `<ellipse cx="0" cy="${my + 2}" rx="2.6" ry="3.2" fill="${INK}"/>`;
  else if (mo === 'smirk') face += el(`M-5 ${my + 2}Q2 ${my + 3} 6 ${my - 2}`, 'none', INK, 2);
  else face += el(`M-5 ${my + 4}Q0 ${my - 1} 5 ${my + 4}`, 'none', INK, 2);

  // ---- glasses
  if (s.glasses) {
    const g = s.glasses;
    const shape = (sx: number) => {
      const x = sx * ex;
      if (g === 'round') return `<circle cx="${f(x)}" cy="${ey}" r="7.6" fill="none" stroke="${INK}" stroke-width="2"/>`;
      if (g === 'cat') return el(pen([[x - 8, ey - 2], [x + 2, ey - 6], [x + 9, ey - 5], [x + 7, ey + 4], [x - 4, ey + 6]], r, true, 0.3), 'none', INK, 2);
      return `<rect x="${f(x - 8)}" y="${ey - 5.5}" width="16" height="11.5" rx="3" fill="none" stroke="${INK}" stroke-width="2"/>`;
    };
    face += shape(-1) + shape(1) + el(`M${f(-ex + 8)} ${ey - 1}Q0 ${ey - 4} ${f(ex - 8)} ${ey - 1}`, 'none', INK, 2) + el(`M${f(-ex - 8)} ${ey - 1}L${-fw - 2} ${ey - 3}M${f(ex + 8)} ${ey - 1}L${fw + 2} ${ey - 3}`, 'none', INK, 1.8);
  }
  // ---- facial hair
  if (s.beard === 'full') face += el(pen([[-fw + 1, cy + 2], [-fw + 2, cy + 20], [-10, cy + 33], [0, cy + 35], [10, cy + 33], [fw - 2, cy + 20], [fw - 1, cy + 2], [11, cy + 11], [0, cy + 9], [-11, cy + 11]], r, true, 0.5), INK) + el(`M-5.5 ${my + 1}Q0 ${my + 7} 5.5 ${my + 1}`, 'none', PAPER, 2);
  else if (s.beard === 'goatee') face += el(pen([[-9, cy + 20], [-7, cy + 31], [0, cy + 34], [7, cy + 31], [9, cy + 20], [0, cy + 23]], r, true, 0.4), INK) + el(`M-7 ${cy + 13}Q0 ${cy + 9} 7 ${cy + 13}`, 'none', INK, 3);
  else if (s.beard === 'moustache') face += el(pen([[-10, cy + 12], [-3, cy + 9], [0, cy + 11], [3, cy + 9], [10, cy + 12], [4, cy + 15], [0, cy + 13], [-4, cy + 15]], r, true, 0.3), INK);
  else if (s.beard === 'stubble') for (let i = 0; i < 26; i++) { const a = r() * Math.PI, x = Math.cos(a) * (fw - 4) * (0.5 + r() * 0.5), y = cy + 8 + Math.sin(a) * 22 * (0.55 + r() * 0.45); face += circ(x, y, 0.9); }

  // ---- hair in front of the face + headwear
  const cap = (pts: P[], fill = hf) => el(pen(pts, r, true, 0.5), fill);
  switch (s.hair) {
    case 'crop': front += cap([[-fw - 1, cy - 2], [-fw, cy - fh + 4], [-10, cy - fh - 4], [10, cy - fh - 4], [fw, cy - fh + 4], [fw + 1, cy - 2], [fw - 4, cy - 14], [0, cy - 20], [-fw + 4, cy - 14]]) + strands([[[-10, cy - fh - 1], [-4, cy - fh + 5]], [[6, cy - fh - 1], [10, cy - fh + 6]]]); break;
    case 'side': front += cap([[-fw - 1, cy], [-fw, cy - fh + 2], [-6, cy - fh - 6], [14, cy - fh - 2], [fw + 1, cy - fh + 10], [fw, cy - 4], [fw - 6, cy - 16], [2, cy - 22], [-fw + 4, cy - 12]]) + strands([[[-12, cy - fh], [2, cy - fh + 4], [14, cy - fh + 10]], [[-6, cy - fh - 2], [8, cy - fh + 2]]]); break;
    case 'wave': front += cap([[-fw - 3, cy + 2], [-fw - 4, cy - fh + 4], [-14, cy - fh - 8], [0, cy - fh - 10], [14, cy - fh - 8], [fw + 4, cy - fh + 4], [fw + 3, cy + 2], [fw - 5, cy - 14], [8, cy - 22], [-6, cy - 20], [-fw + 5, cy - 12]]) + strands([[[-16, cy - fh - 2], [-6, cy - fh + 4], [4, cy - fh + 1]], [[4, cy - fh - 6], [14, cy - fh + 2]], [[-2, cy - fh - 8], [-12, cy - fh - 2]]]); break;
    case 'curly': front += el(pen(Array.from({ length: 11 }, (_, i) => { const a = Math.PI + (i / 10) * Math.PI; const b = i % 2 ? 4.5 : 0; return [Math.cos(a) * (fw + 5 + b), cy - 6 + Math.sin(a) * (fh + 4 + b)] as P; }).concat([[fw - 2, cy - 12], [0, cy - 19], [-fw + 2, cy - 12]]), r, true, 0.9), hf) + strands([[[-12, cy - fh - 1], [-6, cy - fh + 3]], [[4, cy - fh - 3], [10, cy - fh + 2]]]); break;
    case 'afro': front += cap([[-fw + 2, cy - 14], [-8, cy - 22], [8, cy - 22], [fw - 2, cy - 14], [fw - 6, cy - 24], [0, cy - 30], [-fw + 6, cy - 24]]); break;
    case 'long': front += cap([[-fw - 1, cy + 4], [-fw, cy - fh + 4], [-6, cy - fh - 6], [fw, cy - fh + 4], [fw + 1, cy + 4], [fw - 4, cy - 10], [0, cy - 22], [-fw + 4, cy - 10]]) + strands([[[-fw - 2, cy - 6], [-fw - 4, cy + 20]], [[fw + 2, cy - 6], [fw + 4, cy + 20]]]); break;
    case 'pony': front += cap([[-fw - 1, cy - 2], [-fw, cy - fh + 4], [-8, cy - fh - 5], [10, cy - fh - 3], [fw + 1, cy - fh + 8], [fw - 1, cy - 8], [fw - 5, cy - 16], [0, cy - 20], [-fw + 4, cy - 14]]); break;
    case 'bun': front += cap([[-fw, cy - 2], [-fw + 1, cy - fh + 5], [0, cy - fh - 5], [fw - 1, cy - fh + 5], [fw, cy - 2], [fw - 5, cy - 14], [0, cy - 19], [-fw + 5, cy - 14]]); break;
    case 'bob': front += cap([[-fw - 2, cy + 8], [-fw - 1, cy - fh + 4], [-4, cy - fh - 6], [fw + 1, cy - fh + 4], [fw + 2, cy + 8], [fw - 3, cy - 10], [0, cy - 14], [-fw + 3, cy - 10]]) + strands([[[-fw - 3, cy - 8], [-fw - 3, cy + 18]], [[fw + 3, cy - 8], [fw + 3, cy + 18]]]); break;
    case 'scarf': front += el(pen([[-fw - 3, cy - 6], [-fw + 2, cy - fh + 2], [0, cy - fh - 5], [fw - 2, cy - fh + 2], [fw + 3, cy - 6], [fw - 4, cy - 14], [0, cy - 20], [-fw + 4, cy - 14]], r, true, 0.4), hf === INK ? INK : PAPER) + el(`M-${fw - 3} ${cy - 16}Q0 ${cy - 26} ${fw - 3} ${cy - 16}`, 'none', hf === INK ? PAPER : INK, 1.3); break;
    case 'cap': front += cap([[-fw, cy - 4], [-fw + 1, cy - fh + 5], [0, cy - fh - 6], [fw - 1, cy - fh + 5], [fw, cy - 4], [fw - 4, cy - 12], [0, cy - 16], [-fw + 4, cy - 12]]) + el(pen([[-fw - 1, cy - 14], [-fw + 2, cy - fh + 2], [0, cy - fh - 9], [fw - 2, cy - fh + 2], [fw + 1, cy - 14], [fw + 14, cy - 12], [fw + 2, cy - 18], [-fw + 2, cy - 20]], r, true, 0.4), s.fill === 'black' ? PAPER : INK); break;
    case 'beanie': front += el(pen([[-fw - 2, cy - 12], [-fw, cy - fh + 2], [-8, cy - fh - 10], [8, cy - fh - 10], [fw, cy - fh + 2], [fw + 2, cy - 12], [fw - 3, cy - 18], [-fw + 3, cy - 18]], r, true, 0.4), s.fill === 'black' ? PAPER : INK) + circ(0, cy - fh - 12, 4.2, s.fill === 'black' ? PAPER : INK, INK) + [-12, -4, 4, 12].map((x) => el(`M${x} ${cy - fh - 3}L${x * 1.08} ${cy - 20}`, 'none', s.fill === 'black' ? INK : PAPER, 1.3)).join(''); break;
    case 'bald': front += el(`M-9 ${cy - fh + 9}Q-3 ${cy - fh + 4} 3 ${cy - fh + 6}`, 'none', INK, 1.4); break;
  }
  const tilt = s.tilt ?? 0;
  return { back: `<g transform="rotate(${tilt})">${back}${skin}${ears}${face}${front}</g>`, front: '' };
}

function torso(s: Spec, r: Rng): { body: string; over: string } {
  const hw = 54 * (s.build ?? 1);
  const black = s.fill === 'black';
  const fill = black ? INK : PAPER;
  const dt = black ? '#f4f4f4' : INK; // detail colour on the garment
  const out: P[] = [[-hw, 300], [-hw, 120], [-hw, 52], [-hw + 1, 26], [-hw * 0.7, 12], [-24, 5], [-12, 0], [12, 0], [24, 5], [hw * 0.7, 12], [hw - 1, 26], [hw, 52], [hw, 120], [hw, 300]];
  let body = el(pen(out, r, true, 0.8), fill);
  const neck = el(`M-9 -4L-9 6M9 -4L9 6`, 'none', INK, SW);
  body = neck + body;
  const d = (path: string, w = 1.6, col = dt) => el(path, 'none', col, w);
  // sleeves: upper-arm seam on each side
  const pose = s.pose ?? 'down';
  if (pose !== 'wave') body += d(pen([[hw * 0.72, 22], [hw * 0.66, 56], [hw * 0.64, 100]], r, false, 0.6), 1.7);
  body += d(pen([[-hw * 0.72, 22], [-hw * 0.66, 56], [-hw * 0.64, 100]], r, false, 0.6), 1.7);
  switch (s.top) {
    case 'crew': body += d(`M-14 3Q0 18 14 3`, 2.2); break;
    case 'vneck': body += d(`M-15 3L0 22L15 3`, 2.2); break;
    case 'tank': body += d(`M-22 8Q0 34 22 8`, 2.2); break;
    case 'collar': body += el(pen([[-14, 2], [-3, 14], [-18, 20]], r, true, 0.3), black ? PAPER : PAPER) + el(pen([[14, 2], [3, 14], [18, 20]], r, true, 0.3), PAPER) + d(`M0 14L0 100`, 1.5) + [34, 56, 78].map((y) => circ(0, y, 1.6, dt)).join(''); break;
    case 'kurta': body += el(`M-9 0L-9 11L9 11L9 0`, 'none', dt, 1.8) + d(`M0 11L0 52`, 1.5) + [24, 40].map((y) => circ(0, y, 1.7, dt)).join('') + d(`M-${hw * 0.5} 86Q0 96 ${hw * 0.5} 86`, 1.2); break;
    case 'hoodie': body += el(pen([[-26, 3], [-32, 18], [-15, 28], [0, 30], [15, 28], [32, 18], [26, 3]], r, false, 0.5), 'none', dt, 2) + d(`M-8 30L-9 58M8 30L9 60`, 1.7) + circ(-9, 60, 2, dt) + circ(9, 62, 2, dt) + d(pen([[-hw * 0.5, 80], [-hw * 0.2, 96], [hw * 0.2, 96], [hw * 0.5, 80]], r, false, 0.4), 1.5); break;
    case 'jacket': body += el(`M-9 0L0 22L9 0`, black ? PAPER : PAPER, dt, 1.6) + d(pen([[-6, 12], [-17, 56], [-15, 106]], r, false, 0.5), 2) + d(pen([[6, 12], [17, 56], [15, 106]], r, false, 0.5), 2) + d(`M-18 40L-30 34M18 40L30 34`, 1.5); break;
    case 'sweater': body += d(`M-14 3Q0 18 14 3`, 2.2) + [34, 48, 62, 76, 90].map((y, i) => d(`M${-hw + 6} ${y}${Array.from({ length: 9 }, (_, k) => `L${-hw + 6 + (k + 1) * ((hw * 2 - 12) / 9)} ${y + (k % 2 ? 3 : -3)}`).join('')}`, 1.1)).join(''); break;
  }
  // folds
  body += d(pen([[-hw * 0.35, 66], [-hw * 0.2, 74], [-hw * 0.3, 88]], r, false, 0.5), 1.1) + d(pen([[hw * 0.38, 72], [hw * 0.24, 80]], r, false, 0.5), 1.1);

  // ---- accessories on the torso
  let over = '';
  switch (s.acc) {
    case 'backpack': over += el(pen([[-hw * 0.5, 8], [-hw * 0.58, 56], [-hw * 0.5, 104]], r, false, 0.5), 'none', INK, 3.2) + el(pen([[hw * 0.5, 8], [hw * 0.58, 56], [hw * 0.5, 104]], r, false, 0.5), 'none', INK, 3.2); break;
    case 'lanyard': over += el(`M-12 2L-3 52M12 2L3 52`, 'none', INK, 1.7) + `<rect x="-9" y="52" width="18" height="24" rx="2" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>` + el(`M-5 60L5 60M-5 66L3 66`, 'none', INK, 1.3); break;
    case 'headphones': over += el(`M-22 -2Q-26 22 -12 24Q0 28 12 24Q26 22 22 -2`, 'none', INK, 3.6) + `<rect x="-29" y="-8" width="10" height="18" rx="4" fill="${INK}"/><rect x="19" y="-8" width="10" height="18" rx="4" fill="${INK}"/>`; break;
    case 'scarfneck': over += el(pen([[-26, 4], [-22, 22], [0, 28], [22, 22], [26, 4], [14, 12], [0, 14], [-14, 12]], r, true, 0.5), PAPER) + d2(); break;
  }
  function d2() { return el(`M10 22L14 44L4 46`, PAPER); }
  return { body, over };
}

function arms(s: Spec, r: Rng): { under: string; over: string } {
  const hw = 54 * (s.build ?? 1);
  const black = s.fill === 'black';
  const fill = black ? INK : PAPER;
  const dt = black ? '#f4f4f4' : INK;
  const rib = (a: P, b: P, w: number, fl = fill) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
    return el(pen([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], r, true, 0.5), fl);
  };
  const hand = (x: number, y: number, rot = 0) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot})">${el(pen([[-5, -4], [4, -6], [8, 0], [5, 7], [-4, 6]], r, true, 0.4), PAPER)}${el('M-1 -5L2 6M3 -6L5 5', 'none', INK, 1)}</g>`;
  const pose = s.pose ?? 'down';
  let under = '', over = '';
  const prop = s.prop;
  if (pose === 'crossed') {
    over += rib([hw * 0.74, 78], [-hw * 0.3, 54], 16) + hand(-hw * 0.38, 50, -20) + rib([-hw * 0.74, 82], [hw * 0.3, 60], 16) + hand(hw * 0.36, 56, 20);
  } else if (pose === 'wave') {
    over += rib([hw - 6, 20], [hw + 14, -6], 16) + rib([hw + 14, -6], [hw + 6, -40], 15) + `<g transform="translate(${f(hw + 4)} -50)">${el(pen([[-6, 6], [-7, -4], [-4, -12], [0, -14], [4, -12], [7, -4], [6, 6]], r, true, 0.4), PAPER)}${el('M-3 -12L-3 -4M1 -14L1 -4M4 -11L4 -3', 'none', INK, 1.1)}</g>`;
  } else if (pose === 'chin') {
    over += rib([hw * 0.62, 84], [hw * 0.34, 36], 16) + rib([hw * 0.34, 36], [12, 6], 15) + `<g transform="translate(10 -2)">${el(pen([[-6, 2], [-5, -8], [3, -10], [8, -3], [6, 6], [-2, 7]], r, true, 0.4), PAPER)}${el('M0 -8L1 3M4 -7L5 2', 'none', INK, 1)}</g>`;
  } else if (pose === 'pocket') {
    over += el(pen([[-hw * 0.6, 84], [-hw * 0.28, 98]], r, false, 0.5), 'none', dt, 1.6) + el(pen([[hw * 0.6, 84], [hw * 0.28, 98]], r, false, 0.5), 'none', dt, 1.6);
  } else if (pose === 'hold') {
    const px = 0, py = 56;
    if (prop === 'book') over += `<g transform="translate(0 ${py}) rotate(-6)"><rect x="-24" y="-17" width="48" height="34" rx="2" fill="${PAPER}" stroke="${INK}" stroke-width="${SW}"/>${el('M0 -17L0 17', 'none', INK, 1.6)}${el('M-18 -8L-6 -8M-18 -2L-6 -2M6 -8L18 -8M6 -2L18 -2', 'none', INK, 1.1)}</g>`;
    else if (prop === 'laptop') over += `<g transform="translate(0 ${py})"><path d="M-26 14L-20 -18L20 -18L26 14Z" fill="${INK}" stroke="${INK}" stroke-width="${SW}"/><circle cx="0" cy="-2" r="4.5" fill="${PAPER}"/></g>`;
    else if (prop === 'ball') over += `<g transform="translate(0 ${py})"><circle r="19" fill="${PAPER}" stroke="${INK}" stroke-width="${SW}"/><path d="M0 -7L7 -2L4 6L-4 6L-7 -2Z" fill="${INK}"/>${el('M0 -7L0 -19M7 -2L18 -6M4 6L10 15M-4 6L-10 15M-7 -2L-18 -6', 'none', INK, 1.3)}</g>`;
    else if (prop === 'mug') over += `<g transform="translate(0 ${py})"><rect x="-11" y="-12" width="22" height="26" rx="3" fill="${PAPER}" stroke="${INK}" stroke-width="${SW}"/>${el('M11 -6Q22 -4 11 8', 'none', INK, 2.2)}${el('M-4 -16Q-8 -22 -3 -26M3 -16Q-1 -22 4 -26', 'none', INK, 1.3)}</g>`;
    else over += `<g transform="translate(6 ${py - 4}) rotate(10)"><rect x="-9" y="-16" width="18" height="32" rx="3.5" fill="${INK}"/><rect x="-6.5" y="-12" width="13" height="22" rx="1.5" fill="${PAPER}"/></g>`;
    over += rib([hw * 0.72, 84], [px + 24, py + 8], 15) + hand(px + 24, py + 6, 10) + rib([-hw * 0.72, 84], [px - 24, py + 8], 15) + hand(px - 24, py + 6, -10);
  }
  return { under, over };
}

export function person(s: Spec, seed: number): string {
  const r = rng(seed);
  const h = head(s, r), t = torso(s, r), a = arms(s, r);
  return `<g data-body>${t.body}${t.over}${a.over}</g><g data-head>${h.back}</g>`;
}

/* ------------------------------------------------------------------ the cast */
type Row = 'back' | 'front';
export type Member = { row: Row; x: number; spec: Spec; s?: number; walk?: number };

const S = (o: Spec): Spec => o;
// Each entry is a different person. Black fills are spent sparingly so the crowd keeps its paper-white rhythm.
const BACK: Spec[] = [
  S({ hair: 'long', eyes: 'happy', mouth: 'smile', top: 'kurta', pose: 'down', acc: 'earring' }),
  S({ hair: 'crop', brow: 'flat', mouth: 'flat', top: 'collar', glasses: 'rect', beard: 'moustache', pose: 'crossed' }),
  S({ hair: 'bun', eyes: 'lash', mouth: 'grin', top: 'sweater', fill: 'black', pose: 'down' }),
  S({ hair: 'bald', mouth: 'smile', top: 'jacket', glasses: 'round', beard: 'full', build: 1.12 }),
  S({ hair: 'scarf', eyes: 'oval', mouth: 'smile', top: 'crew', pose: 'down', hairFill: 'white' }),
  S({ hair: 'afro', eyes: 'happy', mouth: 'grin', top: 'hoodie', pose: 'wave' }),
  S({ hair: 'side', brow: 'raise', mouth: 'o', top: 'tank', glasses: 'cat' }),
  S({ hair: 'curly', mouth: 'smirk', top: 'collar', beard: 'goatee', fill: 'black' }),
  S({ hair: 'bob', eyes: 'lash', mouth: 'smile', top: 'vneck', acc: 'lanyard' }),
  S({ hair: 'cap', brow: 'frown', mouth: 'flat', top: 'hoodie', fill: 'black', beard: 'stubble' }),
  S({ hair: 'long', hairFill: 'white', mouth: 'smile', eyes: 'sleepy', top: 'sweater', glasses: 'round', build: 0.9 }),
  S({ hair: 'wave', mouth: 'grin', eyes: 'happy', top: 'jacket', beard: 'full', acc: 'backpack' }),
  S({ hair: 'pony', eyes: 'dot', mouth: 'smile', top: 'crew', pose: 'crossed' }),
  S({ hair: 'beanie', mouth: 'smirk', top: 'hoodie', glasses: 'rect', fill: 'black' }),
];
const MID: Spec[] = [
  S({ hair: 'scarf', eyes: 'lash', mouth: 'smile', top: 'kurta', pose: 'hold', prop: 'book', fill: 'black', build: 0.95 }),
  S({ hair: 'wave', eyes: 'happy', mouth: 'grin', top: 'crew', pose: 'wave', beard: 'stubble' }),
  S({ hair: 'bob', glasses: 'round', mouth: 'flat', brow: 'worry', top: 'sweater', pose: 'hold', prop: 'mug' }),
  S({ hair: 'bald', mouth: 'smile', top: 'collar', beard: 'moustache', glasses: 'rect', pose: 'crossed', build: 1.18, hairFill: 'white' }),
  S({ hair: 'afro', eyes: 'lash', mouth: 'smile', top: 'tank', acc: 'earring', build: 0.92 }),
  S({ hair: 'crop', mouth: 'smirk', top: 'hoodie', fill: 'black', acc: 'headphones', pose: 'pocket' }),
  S({ hair: 'long', eyes: 'sleepy', mouth: 'smile', top: 'jacket', glasses: 'cat', pose: 'hold', prop: 'laptop' }),
  S({ hair: 'curly', brow: 'raise', mouth: 'o', top: 'crew', pose: 'chin', beard: 'goatee' }),
  S({ hair: 'bun', mouth: 'grin', eyes: 'happy', top: 'vneck', pose: 'down', fill: 'black' }),
  S({ hair: 'cap', mouth: 'smile', top: 'crew', pose: 'hold', prop: 'ball', beard: 'stubble' }),
  S({ hair: 'side', hairFill: 'white', brow: 'worry', mouth: 'sad', top: 'sweater', glasses: 'round', pose: 'crossed', build: 0.92 }),
  S({ hair: 'pony', mouth: 'smile', top: 'hoodie', pose: 'hold', prop: 'phone' }),
  S({ hair: 'beanie', mouth: 'flat', top: 'jacket', beard: 'full', fill: 'black', build: 1.1 }),
  S({ hair: 'long', hairFill: 'white', mouth: 'smile', eyes: 'happy', top: 'kurta', glasses: 'rect', acc: 'scarfneck' }),
];
const FRONT: Spec[] = [
  S({ hair: 'curly', eyes: 'happy', mouth: 'grin', top: 'hoodie', pose: 'down', fill: 'black' }),
  S({ hair: 'bob', glasses: 'cat', mouth: 'smile', eyes: 'lash', top: 'collar', acc: 'lanyard' }),
  S({ hair: 'bald', beard: 'full', brow: 'flat', mouth: 'smirk', top: 'jacket', build: 1.15 }),
  S({ hair: 'scarf', eyes: 'oval', mouth: 'smile', top: 'sweater', hairFill: 'white', pose: 'chin' }),
  S({ hair: 'wave', mouth: 'grin', brow: 'raise', top: 'tank', acc: 'headphones' }),
  S({ hair: 'crop', glasses: 'round', mouth: 'smile', top: 'kurta', fill: 'black', pose: 'crossed', beard: 'moustache' }),
  S({ hair: 'long', eyes: 'lash', mouth: 'smile', top: 'crew', pose: 'hold', prop: 'book', acc: 'backpack' }),
  S({ hair: 'afro', mouth: 'smile', eyes: 'happy', top: 'vneck', glasses: 'rect' }),
  S({ hair: 'cap', mouth: 'o', brow: 'raise', top: 'hoodie', pose: 'wave' }),
  S({ hair: 'pony', mouth: 'smirk', glasses: 'round', top: 'jacket', fill: 'black' }),
  S({ hair: 'side', mouth: 'grin', top: 'collar', beard: 'stubble', pose: 'pocket' }),
  S({ hair: 'bun', hairFill: 'white', mouth: 'smile', eyes: 'sleepy', top: 'sweater', glasses: 'round', build: 0.92 }),
];

/** The central character: an original illustration, not a likeness. Voluminous dark wavy hair, rectangular glasses, short beard, black hoodie, laptop under one arm. */
export const CENTRE: Spec = { hair: 'wave', eyes: 'oval', brow: 'arch', mouth: 'smirk', glasses: 'rect', beard: 'full', top: 'hoodie', fill: 'black', pose: 'hold', prop: 'laptop', build: 1.04, face: 1.04, tilt: -3 };

export const SPAN = { w: 1700, left: -150 };

export function cast(): Member[] {
  const out: Member[] = [];
  const place = (list: Spec[], row: Row, start: number, step: number, wob: number, scale: number, skip?: (x: number) => boolean) => {
    const r = rng(row.length * 97 + 13);
    let i = 0, x = start;
    for (const spec of list) {
      let px = x + (r() - 0.5) * wob;
      while (skip && skip(px)) { x += step; px = x + (r() - 0.5) * wob; }
      out.push({ row, x: px, spec, s: scale * (0.98 + r() * 0.04), walk: i % 3 === 0 ? 8 + r() * 12 : 0 });
      x += step; i++;
    }
  };
  // two rows of the same size, staggered, so it reads as one crowd
  place(MID, 'back', SPAN.left + 50, 112, 14, 1.0);
  place(FRONT, 'front', SPAN.left + 110, 130, 14, 1.0);
  return out;
}
export const ROW_BASE: Record<Row, number> = { back: 446, front: 506 };
