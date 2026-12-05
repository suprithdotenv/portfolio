/**
 * Opening sequence.
 *
 * Scene 1 (DOM + GSAP): one horizontal stroke falls from above with gravity and slams down (squash, screen kick, ring,
 * a spray of slivers). It breaks into seven slabs; each flies to a letter slot and opens into a letter of SUPRITH from
 * a horizontal slit. A line is then drawn through the second row and SHETTY opens out of it. The name holds, then
 * dissolves, and `ready` resolves.
 *
 * Scene 2 (motion.ts + `travel` below): the dark cover wipes away to reveal the real hero (orange field, name, the
 * pale ENGINEER, navigation) with the portrait still invisible. Then raw WebGL2 particles, scattered over the whole
 * viewport (all four edges and corners), converge on the exact rectangle where the portrait sits in the hero. Each is
 * assigned one opaque cell of the real cutout and carries that cell's colour, so the photograph is built directly in its
 * final position. Paths are computed analytically in the vertex shader from one progress uniform. When they land, the
 * live portrait (the identical picture) takes over in place and the particles fade.
 *
 * Everything runs on GSAP timelines, so skipping is simply running them fast. No particle state is simulated.
 */
import gsap from 'gsap';

export type Handoff = { travel(tl: gsap.core.Timeline, at: number): number; gl: boolean };
export type Intro = { ready: Promise<Handoff>; skip(): void };

const VS = `#version 300 es
precision highp float;
in vec2 aStart; in vec2 aTarget; in vec4 aSeed; in vec3 aCol;
uniform vec2 uRes, uC;
uniform float uDpr, uT, uTime, uImp, uCell, uFade, uIn;
out vec4 vC; out float vA;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  float depth = aSeed.x, spd = aSeed.y, dl = aSeed.z, sw = aSeed.w;
  float dur = mix(0.62, 0.40, clamp(depth * 0.6 + spd * 0.4, 0.0, 1.0));   // near particles are faster
  float t = clamp((uT - dl * (1.0 - dur)) / dur, 0.0, 1.0);                  // every particle lands by uT = 1
  float e = mix(t * t * (3.0 - 2.0 * t), 1.0 - pow(1.0 - t, 3.0), 0.55);
  vec2 drift = vec2(sin(uTime * 0.35 + spd * 40.0), cos(uTime * 0.3 + dl * 37.0)) * (5.0 + 13.0 * depth);
  vec2 s = aStart + drift * (1.0 - e);
  vec2 rd = aStart - uRes * 0.5; float rl = length(rd) + 1.0;
  float band = exp(-pow((rl - uImp * 1700.0) / 240.0, 2.0));                   // impact shock ring through the dust
  s += rd / rl * band * 80.0 * (0.4 + depth) * step(0.0, uImp) * exp(-uImp * 1.5) * (1.0 - e);
  vec2 q = mix(s, aTarget, e) - uC;
  float ang = 4.0 * e * (1.0 - e) * (sw * 2.0 - 1.0) * 1.2;                  // spiral in, zero at both ends
  float cs = cos(ang), sn = sin(ang); q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
  float tb = e * (1.0 - e);
  q += vec2(sin(aStart.y * 0.011 + uTime * 1.3 + sw * 6.0), cos(aStart.x * 0.013 + uTime * 1.1 + spd * 6.0)) * tb * (46.0 + 70.0 * depth);
  vec2 p = uC + q;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  float arrive = smoothstep(0.35, 0.98, e);
  gl_PointSize = mix((0.8 + 1.5 * depth) * uDpr, uCell * uDpr * 1.6, smoothstep(0.55, 1.0, e));
  vec3 dust = mix(vec3(1.0), vec3(1.0, 0.42, 0.18), step(0.82, h1(spd * 91.7)));
  vec3 col = mix(dust, aCol, arrive);
  float a = mix(0.08 + 0.34 * depth, 1.0, arrive) * (1.0 + 2.2 * tb) * uFade * uIn;
  a = min(a, 1.0);
  vC = vec4(col * a, a); vA = arrive;
}`;
const FS = `#version 300 es
precision mediump float;
in vec4 vC; in float vA; out vec4 o;
void main(){
  vec2 d = gl_PointCoord - 0.5;
  float r = mix(length(d) * 2.0, max(abs(d.x), abs(d.y)) * 2.0, vA);
  float m = smoothstep(1.0, mix(0.35, 0.85, vA), r);
  o = vC * m;
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
  return s;
}

export function playIntro({ pre, figure, coarse }: { pre: HTMLElement; figure: HTMLElement; coarse: boolean }): Intro {
  const $ = <T extends Element = HTMLElement>(s: string) => pre.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(pre.querySelectorAll<T>(s));
  const live: gsap.core.Timeline[] = [];
  let skipped = false;
  const skip = () => { if (skipped) return; skipped = true; live.forEach((t) => t.timeScale(12)); };

  const ready = (async (): Promise<Handoff> => {
    const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
    const glc = $<HTMLCanvasElement>('[data-pre-gl]');
    const stage = $('[data-pre-stage]'), ring = $('[data-pre-ring]');
    const c1 = $$('[data-pre-c]'), c2 = $$('[data-pre-c2]');

    /* ---- the photograph: the hero cutout, and the rectangle it occupies in the hero (object-fit: contain, bottom) ---- */
    const src = figure.querySelector<HTMLCanvasElement>('canvas[data-portrait]')?.dataset.src || '';
    const img = new Image(); img.decoding = 'async'; img.src = src;
    try { await img.decode(); } catch { /* handled below */ }
    const haveImg = img.naturalWidth > 0;
    const him = figure.querySelector('img')!, hr = him.getBoundingClientRect();
    const nw = img.naturalWidth || him.naturalWidth || 1, nh = img.naturalHeight || him.naturalHeight || 1;
    const sc = Math.min(hr.width / nw, hr.height / nh), cw = nw * sc, ch = nh * sc;
    const R = { left: hr.left + (hr.width - cw) / 2, top: hr.bottom - ch, w: cw, h: ch };

    /* ---- WebGL particles ---- */
    let gl: WebGL2RenderingContext | null = null;
    const S = { t: 0, imp: -1, fade: 1, inA: 0 };
    let raf = 0, destroyed = false;
    if (haveImg) {
      try {
        gl = glc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
        if (gl) {
          glc.width = Math.round(W * dpr); glc.height = Math.round(H * dpr);
          const N0 = coarse ? 60000 : 220000;
          const cols = Math.round(Math.sqrt(N0 * (R.w / R.h) * 1.35)), rows = Math.round(cols * (R.h / R.w));
          const cv = document.createElement('canvas'); cv.width = cols; cv.height = rows;
          const cx = cv.getContext('2d', { willReadFrequently: true })!; cx.imageSmoothingQuality = 'high';
          cx.drawImage(img, 0, 0, cols, rows);
          const px = cx.getImageData(0, 0, cols, rows).data;
          const hero = getComputedStyle(document.documentElement).getPropertyValue('--hero-hi').trim() || '#cc4428';
          const hc = document.createElement('canvas').getContext('2d')!; hc.fillStyle = hero; hc.fillRect(0, 0, 1, 1);
          const hb2 = hc.getImageData(0, 0, 1, 1).data;
          // only cells where the cutout is opaque (and on screen) receive a particle: the particles are the portrait, not a rectangle
          const cells: number[] = [];
          for (let k = 0; k < cols * rows; k++) {
            if (px[k * 4 + 3] < 140) continue;
            const x = R.left + (((k % cols) + 0.5) / cols) * R.w, y = R.top + ((((k / cols) | 0) + 0.5) / rows) * R.h;
            if (x < -8 || x > W + 8 || y < -8 || y > H + 8) continue;
            cells.push(k);
          }
          const N = cells.length;
          const cell = Math.sqrt((R.w * R.h) / (cols * rows));
          const STRIDE = 11, data = new Float32Array(N * STRIDE);
          const order = new Uint32Array(N); for (let i = 0; i < N; i++) order[i] = i;
          for (let i = N - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
          const ccx = R.left + R.w / 2, ccy = R.top + R.h / 2, rmax = Math.hypot(R.w, R.h) / 2;
          for (let i = 0; i < N; i++) {
            const k = cells[order[i]], gx = k % cols, gy = (k / cols) | 0;
            const tx = R.left + ((gx + 0.5 + (Math.random() - 0.5) * 0.9) / cols) * R.w, ty = R.top + ((gy + 0.5 + (Math.random() - 0.5) * 0.9) / rows) * R.h;
            const o = i * STRIDE, m = k * 4;
            const depth = Math.pow(Math.random(), 1.6);
            const dist = Math.min(1, Math.hypot(tx - ccx, ty - ccy) / rmax);
            // start on a random edge band (left, right, top, bottom, corners included): thin band outside/at the viewport border
            const edge = (Math.random() * 4) | 0, along = Math.random(), depthIn = Math.pow(Math.random(), 2) * 0.12;
            let sx0 = 0, sy0 = 0;
            if (edge === 0) { sx0 = -0.05 * W + depthIn * W; sy0 = -0.05 * H + along * 1.1 * H; }
            else if (edge === 1) { sx0 = 1.05 * W - depthIn * W; sy0 = -0.05 * H + along * 1.1 * H; }
            else if (edge === 2) { sx0 = -0.05 * W + along * 1.1 * W; sy0 = -0.05 * H + depthIn * H; }
            else { sx0 = -0.05 * W + along * 1.1 * W; sy0 = 1.05 * H - depthIn * H; }
            data[o] = sx0; data[o + 1] = sy0;
            data[o + 2] = tx; data[o + 3] = ty;
            data[o + 4] = depth; data[o + 5] = Math.random(); data[o + 6] = Math.min(1, 0.62 * Math.random() + 0.38 * dist); data[o + 7] = Math.random();
            const a = px[m + 3] / 255;
            data[o + 8] = (px[m] * a + hb2[0] * (1 - a)) / 255; data[o + 9] = (px[m + 1] * a + hb2[1] * (1 - a)) / 255; data[o + 10] = (px[m + 2] * a + hb2[2] * (1 - a)) / 255;
          }
          const prog = gl.createProgram()!;
          gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
          gl.useProgram(prog);
          const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
          const attr = (n: string, size: number, off: number) => { const l = gl!.getAttribLocation(prog, n); gl!.enableVertexAttribArray(l); gl!.vertexAttribPointer(l, size, gl!.FLOAT, false, STRIDE * 4, off * 4); };
          attr('aStart', 2, 0); attr('aTarget', 2, 2); attr('aSeed', 4, 4); attr('aCol', 3, 8);
          const U = (n: string) => gl!.getUniformLocation(prog, n);
          const uRes = U('uRes'), uC = U('uC'), uDpr = U('uDpr'), uT = U('uT'), uTime = U('uTime'), uImp = U('uImp'), uCell = U('uCell'), uFade = U('uFade'), uIn = U('uIn');
          gl.viewport(0, 0, glc.width, glc.height);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform2f(uRes, W, H); gl.uniform2f(uC, ccx, ccy); gl.uniform1f(uDpr, dpr); gl.uniform1f(uCell, cell);
          const t0 = performance.now();
          const draw = () => {
            if (destroyed || !gl) return;
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform1f(uT, S.t); gl.uniform1f(uTime, (performance.now() - t0) / 1000); gl.uniform1f(uImp, S.imp);
            gl.uniform1f(uFade, S.fade); gl.uniform1f(uIn, S.inA);
            gl.drawArrays(gl.POINTS, 0, N);
            raf = requestAnimationFrame(draw);
          };
          raf = requestAnimationFrame(draw);
          glc.dataset.particles = String(N);
        }
      } catch { gl = null; }
    }
    pre.dataset.gl = gl ? '1' : '0';

    /* ---- Scene 1 geometry ---- */
    const sr = stage.getBoundingClientRect(), scx = sr.left + sr.width / 2, scy = sr.top + sr.height / 2;
    const centre = (c: HTMLElement) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2 - scx, y: r.top + r.height / 2 - scy }; };
    const hash = (n: number) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
    const stroke = $('[data-pre-stroke]'), slabs = $$('[data-pre-slab]'), sweep = $('[data-pre-sweep]'), sparks = $$('[data-pre-spark]');
    const S1 = parseFloat(getComputedStyle(c1[0].parentElement!).fontSize) || 120;
    const bw = Math.min(W * 0.3, 520), slw = bw / slabs.length, hb = Math.max(7, Math.min(18, W * 0.011));
    const p1 = c1.map(centre), p2 = c2.map(centre);
    const iy = scy + p1[0].y;                       // the stroke lands on the middle line of SUPRITH
    const FALL = coarse ? 0.62 : 0.7, T0 = 0.25, IMPACT = T0 + FALL;

    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    live.push(tl);
    // nothing is visible at time 0: the letters are zero-height slits, the dust is invisible, the stroke is above the frame
    gsap.set([...c1, ...c2], { opacity: 1, clipPath: 'inset(50% 0% 50% 0%)' });
    gsap.set(stroke, { top: iy, y: -(iy + 80), rotation: -7, transformOrigin: '50% 100%' });
    slabs.forEach((el, i) => gsap.set(el, { x: (i - (slabs.length - 1) / 2) * slw, xPercent: -50, yPercent: -50, width: slw - 1, height: hb }));
    gsap.set(sweep, { top: scy + p2[0].y, scaleX: 0, opacity: 1 });
    gsap.set(sparks, { opacity: 0 });

    // SCENE 1: one stroke falls with gravity (an accelerating curve), and levels out as it lands
    tl.to(stroke, { y: 0, duration: FALL, ease: 'power2.in' }, T0)
      .to(stroke, { rotation: 0, duration: FALL, ease: 'power3.in' }, T0);
    // impact: squash, screen kick, ring, a spray of horizontal slivers that arc up and fall away
    tl.to(stroke, { scaleX: 1.14, scaleY: 0.5, duration: 0.06, ease: 'power2.out' }, IMPACT)
      .to(stroke, { scaleX: 1, scaleY: 1, duration: 0.2, ease: 'back.out(3)' }, IMPACT + 0.06);
    if (!coarse) tl.fromTo([stage, stroke], { x: 0 }, { keyframes: [{ x: -9 }, { x: 7 }, { x: -4 }, { x: 2 }, { x: 0 }], duration: 0.4, ease: 'none' }, IMPACT);
    tl.fromTo(ring, { top: iy, scale: 0.2, opacity: 0.7 }, { scale: 6, opacity: 0, duration: 0.9, ease: 'expo.out' }, IMPACT);
    sparks.forEach((el, k) => {
      const dir = k % 2 ? 1 : -1, reachX = (60 + hash(k + 70) * Math.min(W * 0.42, 620)) * dir, up = 50 + hash(k + 80) * H * 0.3;
      gsap.set(el, { top: iy, x: (hash(k + 90) - 0.5) * bw * 0.8, y: 0, width: 14 + hash(k + 60) * 60, height: Math.max(2, hb * (0.2 + hash(k + 50) * 0.3)), rotation: 0, opacity: 0 });
      tl.set(el, { opacity: 0.95 }, IMPACT + 0.02)
        .to(el, { x: `+=${reachX}`, y: -up, rotation: (hash(k + 40) - 0.5) * 24, duration: 0.42, ease: 'expo.out' }, IMPACT + 0.02)
        .to(el, { y: `+=${up * 0.9 + 140}`, opacity: 0, duration: 0.7, ease: 'power2.in' }, IMPACT + 0.4);
    });

    // SCENE 2: the stroke breaks into slabs, each slab flies to its slot and opens into a letter of SUPRITH
    slabs.forEach((el, i) => {
      const xi = (i - (slabs.length - 1) / 2) * slw, tx = p1[i].x, ty = p1[i].y - p1[0].y;
      const lw = c1[i].getBoundingClientRect().width, land = IMPACT + 0.5 + i * 0.03, dur = 0.7;
      tl.to(el, { x: xi * 2.3 + (hash(i + 3) - 0.5) * 70, y: -(30 + hash(i + 8) * 120), rotation: (hash(i + 14) - 0.5) * 40, duration: 0.45, ease: 'expo.out' }, IMPACT + 0.07)
        .to(el, { x: tx, y: ty, rotation: 0, width: lw * 0.96, height: Math.max(5, S1 * 0.07), duration: dur, ease: 'expo.inOut' }, land)
        .to(c1[i], { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: 'expo.out' }, land + dur - 0.14)
        .to(el, { opacity: 0, duration: 0.22, ease: 'power1.out' }, land + dur - 0.02);
    });
    // SHETTY: a line is drawn through the middle of the second row and each letter opens out of it, from the centre
    const T_SH = IMPACT + 1.25;
    tl.to(sweep, { scaleX: 1, duration: 0.55, ease: 'expo.out' }, T_SH)
      .to(c2, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'expo.out', stagger: { each: 0.05, from: 'center' } }, T_SH + 0.25)
      .to(sweep, { opacity: 0, duration: 0.35 }, T_SH + 0.7);

    // SUPRITH SHETTY holds for a beat, then dissolves into the dust as the particles begin to travel
    const T_DIS = IMPACT + 2.5;
    tl.to([...c1, ...c2], { scale: 1.18, filter: 'blur(16px)', opacity: 0, duration: 0.7, ease: 'power2.in', stagger: { each: 0.018, from: 'center' } }, T_DIS);

    // the intro timeline ends once the name has all but dissolved; motion.ts then reveals the hero and calls travel()
    const end = T_DIS + 0.8;
    tl.to({}, { duration: 0.01 }, end);
    await new Promise<void>((res) => { tl.add(() => res(), end); });

    const D_CONV = coarse ? 2.2 : 2.5;
    return {
      gl: !!gl,
      travel(master, at) {
        const bg = pre.querySelector('[data-pre-bg]')!, skipBtn = pre.querySelector('[data-pre-skip]')!;
        // the dark cover lifts to reveal the hero; the overlay stops catching pointer events but keeps the skip button
        master.add(() => { pre.style.pointerEvents = 'none'; (skipBtn as HTMLElement).style.pointerEvents = 'auto'; }, at)
          .to(bg, { clipPath: 'inset(0 0 100% 0)', duration: 0.95, ease: 'expo.inOut' }, at)
          .to(pre.querySelector('.grid'), { opacity: 0, duration: 0.4 }, at);
        let done = at + 1.0;
        if (gl) {
          // the dust appears at the screen edges while the hero settles; then every particle travels inward
          // and the live portrait takes over, in place, only once they have all but landed
          const t1 = at + 0.8;
          done = t1 + D_CONV + 0.55;
          master.to(S, { inA: 1, duration: 0.6, ease: 'power1.out' }, at + 0.55)
            .to(S, { t: 1, duration: D_CONV, ease: 'none' }, t1)
            .to(figure, { opacity: 1, duration: 0.35, ease: 'none' }, t1 + D_CONV * 0.97)
            .to(S, { fade: 0, duration: 0.4, ease: 'power1.inOut' }, t1 + D_CONV * 0.97 + 0.3);
        } else {
          master.fromTo(figure, { opacity: 1, clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.4, ease: 'expo.out', clearProps: 'clipPath' }, at + 0.6);
          done = at + 2.1;
        }
        master.to(skipBtn, { opacity: 0, duration: 0.3 }, done - 0.2)
          .add(() => { destroyed = true; cancelAnimationFrame(raf); pre.remove(); }, done);
        return done;
      },
    };
  })();

  return { ready, skip };
}
