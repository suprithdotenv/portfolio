/**
 * Astra Chronus: simulation schematic, drawn for this site (NOT a screenshot of the app).
 * The constants mirror the simulator's code so the picture tells the same story:
 *   tick 0.1 s · 50-frame tracking window · 100 predicted waypoints · aim points chosen where
 *   missile time-of-flight ≈ drone arrival time · interceptor 220 m/s · hit radius 35 m · 500 m protected zone.
 */
type V3 = [number, number, number];
const DT = 0.1, TRACK = 50, HORIZON = 100, MISSILE = 220, HIT = 35, ZONE = 500, SPAN = 560;

const P: V3[] = [[-520, -300, 360], [-250, 80, 330], [120, -240, 190], [60, -20, 40]]; // cubic Bézier control points (x, y, altitude)
const bez = (t: number): V3 => {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [0, 1, 2].map((k) => a * P[0][k] + b * P[1][k] + c * P[2][k] + d * P[3][k]) as V3;
};
// arc length → time so the drone flies at a steady ground speed
const samples: number[] = [0]; let prev = bez(0);
for (let i = 1; i <= 400; i++) { const q = bez(i / 400); samples.push(samples[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2])); prev = q; }
const LEN = samples[400], SPEED = 70; // m/s
const at = (tick: number): V3 => {
  const s = Math.min(LEN, tick * DT * SPEED); let lo = 0, hi = 400;
  while (lo < hi) { const m = (lo + hi) >> 1; if (samples[m] < s) lo = m + 1; else hi = m; }
  return bez(lo / 400);
};
const END = Math.floor(LEN / (DT * SPEED));
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// the "model": the true future plus a smooth error that grows with the horizon
const predict = (tick: number): V3[] =>
  Array.from({ length: HORIZON }, (_, i) => {
    const p = at(tick + i + 1), e = 1 + i * 0.16;
    return [p[0] + Math.sin(i * 0.11) * e, p[1] + Math.cos(i * 0.09) * e, p[2] + Math.sin(i * 0.07) * e * 0.5] as V3;
  });
// aim at the predicted points where the missile's flight time matches the drone's arrival time
const aimPoint = (path: V3[], origin: V3): V3 => {
  let best = 0, err = Infinity;
  path.forEach((p, i) => { const e = Math.abs(dist(p, origin) / MISSILE - (i + 1) * DT); if (e < err) { err = e; best = i; } });
  return path[best];
};

export function mountRadar(canvas: HTMLCanvasElement, reduce: boolean) {
  const ctx = canvas.getContext('2d')!;
  const origin: V3 = [0, 0, 5];
  let w = 0, h = 0, dpr = 1, raf = 0, visible = true, tick = 0, hold = 0;
  let pred: V3[] = [], aim: V3 | null = null, missile: V3 | null = null, missileT = 0, phase = 'TRACKING', hitFlash = 0;

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  };
  const proj = (p: V3): [number, number] => {
    const s = Math.min(w, h * 1.5) / (SPAN * 2.3);
    return [w * 0.5 + (p[0] + p[1] * 0.28) * s, h * 0.6 + (p[1] * 0.56 - p[2] * 0.55) * s];
  };
  const ring = (r: number, alpha: number, dash = false) => {
    ctx.beginPath(); ctx.setLineDash(dash ? [4, 6] : []);
    for (let a = 0; a <= 64; a++) { const t = (a / 64) * Math.PI * 2, [x, y] = proj([Math.cos(t) * r, Math.sin(t) * r, 0]); a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
  };
  const line = (pts: V3[], color: string, width: number, dash: number[] = []) => {
    if (pts.length < 2) return;
    ctx.beginPath(); ctx.setLineDash(dash);
    pts.forEach((p, i) => { const [x, y] = proj(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([]);
  };

  const reset = () => { tick = 0; pred = []; aim = null; missile = null; missileT = 0; phase = 'TRACKING'; hitFlash = 0; hold = 0; };
  const step = () => {
    if (hold > 0) { hold--; if (hold === 0) reset(); return; }
    tick += 0.9;
    const t = Math.floor(tick);
    if (t >= TRACK && !pred.length) { pred = predict(TRACK); aim = aimPoint(pred, origin); phase = 'PREDICTING'; }
    if (aim && t >= TRACK + 14 && !missile) { missile = [...origin]; missileT = 0; phase = 'INTERCEPT FIRED'; }
    if (missile && aim) {
      missileT += 0.9 * DT;
      const d = dist(origin, aim), f = Math.min(1, (missileT * MISSILE) / d);
      missile = [origin[0] + (aim[0] - origin[0]) * f, origin[1] + (aim[1] - origin[1]) * f, origin[2] + (aim[2] - origin[2]) * f];
      if (dist(missile, at(t)) < HIT) { phase = 'TARGET NEUTRALIZED'; hitFlash = 1; hold = 70; }
      else if (f >= 1 && t > TRACK + 80) { phase = 'MISSED'; hold = 60; }
    }
    if (t > END) { phase = 'DRONE REACHED ZONE'; hold = 50; }
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // ground plane
    ring(ZONE, 0.28); ring(ZONE * 0.66, 0.1, true); ring(ZONE * 0.33, 0.1, true);
    ctx.font = '500 10px "JetBrains Mono Variable", monospace'; ctx.fillStyle = 'rgba(255,255,255,.4)';
    const [zx, zy] = proj([ZONE * 0.72, ZONE * 0.72, 0]); ctx.fillText(w < 520 ? 'ZONE · 500 m' : 'PROTECTED ZONE · 500 m', Math.min(zx - 20, w - (w < 520 ? 90 : 160)), zy + 14);
    for (let g = -4; g <= 4; g++) {
      line([[g * 130, -520, 0], [g * 130, 520, 0]], 'rgba(255,255,255,.045)', 1);
      line([[-520, g * 130, 0], [520, g * 130, 0]], 'rgba(255,255,255,.045)', 1);
    }
    const t = Math.min(Math.floor(tick), END);
    const trail: V3[] = []; for (let i = Math.max(0, t - 120); i <= t; i += 2) trail.push(at(i));
    const drone = at(t);

    // predicted path (ghost) + aim point
    if (pred.length) {
      line(pred.filter((_, i) => i % 2 === 0), 'rgba(255,255,255,.6)', 1.5, [3, 5]);
      const [fx, fy] = proj(pred[pred.length - 1]);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillText('predicted · 100 waypoints', fx - 70, fy - 10);
    }
    if (aim) {
      const [ax, ay] = proj(aim);
      ctx.strokeStyle = '#ed3f03'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ax, ay, 9, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax - 14, ay); ctx.lineTo(ax + 14, ay); ctx.moveTo(ax, ay - 14); ctx.lineTo(ax, ay + 14); ctx.stroke();
    }
    // observed track
    line(trail, 'rgba(255,255,255,.9)', 2);
    trail.forEach((p, i) => { if (i % 4 === 0) { const [x, y] = proj(p); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); } });
    // interceptor
    if (missile) {
      const tail: V3[] = [origin, missile]; line(tail, '#ed3f03', 2);
      const [mx, my] = proj(missile); ctx.fillStyle = '#ed3f03'; ctx.beginPath(); ctx.arc(mx, my, 3.5, 0, 7); ctx.fill();
    }
    // launch site
    const [ox, oy] = proj(origin); ctx.fillStyle = '#fff'; ctx.fillRect(ox - 4, oy - 4, 8, 8);
    // drone (+ altitude drop line)
    if (hitFlash > 0 && phase === 'TARGET NEUTRALIZED') {
      const [hx, hy] = proj(drone); ctx.strokeStyle = `rgba(237,63,3,${hitFlash})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hx, hy, 14 + (1 - hitFlash) * 40, 0, 7); ctx.stroke(); hitFlash = Math.max(0, hitFlash - 0.02);
    } else if (phase !== 'TARGET NEUTRALIZED') {
      const [dx, dy] = proj(drone), [gx, gy] = proj([drone[0], drone[1], 0]);
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(dx, dy - 7); ctx.lineTo(dx + 6, dy + 5); ctx.lineTo(dx - 6, dy + 5); ctx.closePath(); ctx.fill();
    }

    // threat level: 4 segments that fill as the drone closes on the zone
    const d0 = Math.hypot(drone[0], drone[1]), threat = Math.max(0, Math.min(1, 1 - d0 / (ZONE * 1.5)));
    const level = phase === 'TARGET NEUTRALIZED' ? 0 : Math.ceil(threat * 4);
    const names = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], hudX = 16, hudY = h - 22;
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText('THREAT', hudX, hudY - 10);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i < level ? ['#8a8a8a', '#ffb199', '#ff6a33', '#ed3f03'][i] : 'rgba(255,255,255,.14)'; ctx.fillRect(hudX + i * 22, hudY - 4, 18, 5); }
    ctx.fillStyle = '#fff'; ctx.fillText(level ? names[level - 1] : 'NEUTRALISED', hudX + 94, hudY + 2);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText(`T+${(Math.min(tick, END) * DT).toFixed(1)}s`, w - 16, 24);
    ctx.fillStyle = '#fff'; ctx.font = '700 11px "JetBrains Mono Variable", monospace'; ctx.fillText(phase, w - 16, 42);
    ctx.textAlign = 'left';
  };

  const loop = () => { raf = 0; if (!visible) return; step(); draw(); raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf && !reduce) raf = requestAnimationFrame(loop); }, { threshold: 0.05 });
  const ro = new ResizeObserver(() => { resize(); draw(); });
  ro.observe(canvas); io.observe(canvas); resize();
  if (reduce) { tick = TRACK + 40; pred = predict(TRACK); aim = aimPoint(pred, origin); missile = [...origin]; phase = 'INTERCEPT FIRED'; const f = 0.55; missile = [aim[0] * f, aim[1] * f, 5 + (aim[2] - 5) * f]; draw(); }
  else raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
}
