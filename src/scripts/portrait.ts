/**
 * Portrait: GPU particle dissolve / reassembly.
 *
 * The photograph is the resting state. Near the pointer it erodes along a noisy, ember-lit edge into ~120,000
 * particles, each one a pixel of the real photograph (it reads its colour from the texture at its home position).
 * The particles live in three depth layers and are driven by a curl-noise flow field, a per-layer vortex around
 * the pointer and the pointer's own motion; a damped spring (with per-particle stiffness) brings each one home.
 *
 * Pipeline (raw WebGL2, no libraries):
 *   1. SIMULATE  transform feedback integrates pos/vel per particle (no fragment pass, no readback).
 *   2. MASK      points at their home positions write "how displaced am I" into a texture (MAX blend).
 *   3. TRAIL     displaced particles are drawn into a half-resolution buffer that fades every frame (streaks + glow).
 *   4. PHOTO     the real photograph; where the mask crosses a noise field it dissolves, with a thin warm rim.
 *   5. PARTICLES the trail buffer, then the crisp particles on top.
 *
 * Exactness: a particle is drawn only while it is displaced from home, and the photograph's dissolve is a function
 * of the same displacement, so the two cross-fade. Particles snap to home when settled and the last frame is the
 * untouched photograph (`uRest`), after which the loop stops entirely.
 *
 * Adaptive quality: particles are shuffled, so drawing a prefix is a uniform thinning. If frames run long the
 * drawn count drops (the simulation still runs on all of them).
 *
 * The real <img> stays beneath for LCP, no-JS, reduced motion and no-WebGL2.
 */

export type Portrait = { assemble(): Promise<void>; destroy(): void };

const NOISE = `
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }`;

const UPDATE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aVel; layout(location=2) in vec2 aHome; layout(location=3) in float aSeed;
out vec3 vPos; out vec3 vVel;
uniform vec2 uPtr, uPtrV; uniform vec3 uPulse;
uniform float uAct, uR, uPress, uTime, uDt, uK, uAsm, uSnap, uPulseAmp;
${NOISE}
float pot(vec2 p, float t){ return vn(p + vec2(t*0.7, -t*0.5)) + 0.5 * vn(p*2.3 - vec2(t*0.4, t*0.6) + 9.1); }
vec2 curl(vec2 p, float t){ float e = 0.3;
  return vec2(pot(p+vec2(0,e), t) - pot(p-vec2(0,e), t), -(pot(p+vec2(e,0), t) - pot(p-vec2(e,0), t))) / (2.0*e); }
void main(){
  vec3 p = aPos, v = aVel;
  vec2 home = aHome;
  float lay = floor(aSeed * 3.0);                       // 0 far, 1 middle, 2 near
  float kv = mix(0.65, 1.35, h1(aSeed + 3.7));          // every particle has its own stiffness: the return is a wave, not a snap
  vec2 d = p.xy - uPtr;
  float dist = length(d) + 1e-3;
  vec2 dir = d / dist, perp = vec2(-dir.y, dir.x);
  float f = exp(-(dist*dist) / (uR*uR));
  // stochastic release: the rim of the field lets go grain by grain, the centre all at once
  float gate = step(h1(aSeed * 7.3 + 1.1) * 0.9 + 0.04, f * uAct * (0.55 + 0.7 * uPress));
  float sw = lay < 0.5 ? 0.55 : (lay < 1.5 ? 1.0 : -0.75);   // the layers circulate in opposite directions
  float sp = min(length(uPtrV), 20.0);
  vec2 fl = curl(p.xy * 0.011, uTime) * 0.9;
  vec2 F = dir * (0.16 + 0.4 * uPress) + perp * sw * (0.42 + 0.03 * sp) + uPtrV * 0.07 + fl * 0.7;
  v.xy += F * gate * uDt * (0.6 + f);
  v.z  += (lay - 1.0) * 1.3 * gate * uDt * (0.5 + f);   // layers separate in depth while released
  // while away from home, drift on a slow flow so the cloud keeps moving like a fluid
  float off = length(p.xy - home) + abs(p.z);
  v.xy += curl(p.xy * 0.006, uTime * 0.7) * 0.05 * smoothstep(2.0, 30.0, off) * f * uDt;
  // click shockwave: a ring expanding from the click
  vec2 dc = p.xy - uPulse.xy; float rc = length(dc) + 1e-3;
  float wv = (rc - uPulse.z) / 70.0;
  v.xy += dc / rc * uPulseAmp * exp(-wv*wv) * uDt * (0.4 + h1(aSeed * 5.1));
  // damped spring home (staggered during the load-in assemble)
  float k = uK * kv * mix(1.7, 0.85, f * uAct) * step(aSeed * 0.55, uAsm);   // stiff outside the field, soft inside it: the disturbance stays local
  v += (vec3(home, 0.0) - p) * k * uDt;
  v *= pow(0.87, uDt);
  float spd = length(v);
  if (spd > 16.0) v *= 16.0 / spd;
  p += v * uDt;
  if (uSnap > 0.5 && length(p.xy - home) < 2.5 && abs(p.z) < 2.5 && spd < 0.5) { p = vec3(home, 0.0); v = vec3(0.0); }
  if (length(p.xy - home) < 0.12 && abs(p.z) < 0.12 && spd < 0.02) { p = vec3(home, 0.0); v = vec3(0.0); }
  vPos = p; vVel = v;
}`;
const UPDATE_FS = `#version 300 es
precision mediump float; void main(){}`;

const PARTICLE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aVel; layout(location=2) in vec2 aHome; layout(location=3) in float aSeed;
uniform vec2 uRes, uPar; uniform float uPx, uSz, uAl, uFlip; uniform sampler2D uT;
out vec3 vCol; out float vA; out float vGlow;
${NOISE}
void main(){
  float off = length(aPos.xy - aHome) + abs(aPos.z);
  float r = smoothstep(0.35, 2.5, off);
  float lay = floor(aSeed * 3.0);
  float s = 1.0 / (1.0 - aPos.z * 0.0011);
  vec2 c = uRes * 0.5, q = c + (aPos.xy - c) * s + uPar * aPos.z * 0.06;      // parallax: depth moves with the pointer
  float y = q.y / uRes.y * 2.0;
  gl_Position = vec4(q.x / uRes.x * 2.0 - 1.0, mix(1.0 - y, y - 1.0, uFlip), 0.0, 1.0);
  float sz = mix(0.55, 1.7, pow(h1(aSeed * 91.7), 2.2));                       // varied sizes, mostly small
  float depthBlur = lay < 0.5 ? 1.35 : (lay < 1.5 ? 1.0 : 0.85);              // far layer is larger and fainter
  gl_PointSize = max(1.3, uPx * uSz * sz * depthBlur * s * (1.0 + 0.2 * r));
  vec4 t = texture(uT, aHome / uRes);
  float speed = length(aVel);
  vec3 col = t.rgb / max(t.a, 0.25) * clamp(1.0 + aPos.z * 0.0014, 0.62, 1.12);
  vCol = mix(col, vec3(1.0, 0.55, 0.28), clamp(speed * 0.04, 0.0, 0.15));       // fast grains pick up a little warm light
  vA = r * uAl * (lay < 0.5 ? 0.55 : (lay < 1.5 ? 0.9 : 1.0));
  vGlow = clamp(speed * 0.12, 0.0, 1.0);
}`;
const PARTICLE_FS = `#version 300 es
precision mediump float;
in vec3 vCol; in float vA; in float vGlow; out vec4 o;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = vA * (smoothstep(0.5, 0.26, d) + 0.25 * vGlow * smoothstep(0.5, 0.0, d));
  o = vec4(vCol * a, a * 0.8);
}`;

const MASK_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=2) in vec2 aHome;
uniform vec2 uRes; uniform float uPx, uW;
out float vR;
void main(){
  float off = length(aPos.xy - aHome) + abs(aPos.z);
  vR = smoothstep(0.35, 2.5, off) * uW;
  gl_Position = vec4(aHome.x / uRes.x * 2.0 - 1.0, aHome.y / uRes.y * 2.0 - 1.0, 0.0, 1.0);   // stored in photo-uv orientation
  gl_PointSize = uPx;
}`;
const MASK_FS = `#version 300 es
precision mediump float; in float vR; out vec4 o; void main(){ o = vec4(vR); }`;

const QUAD_VS = `#version 300 es
layout(location=0) in vec2 aQ; out vec2 vUv;
void main(){ vUv = vec2(aQ.x * 0.5 + 0.5, 0.5 - aQ.y * 0.5); gl_Position = vec4(aQ, 0.0, 1.0); }`;

const FADE_FS = `#version 300 es
precision mediump float; in vec2 vUv; out vec4 o; uniform float uFade; void main(){ o = vec4(0.0, 0.0, 0.0, uFade); }`;
const BLIT_FS = `#version 300 es
precision mediump float; in vec2 vUv; out vec4 o; uniform sampler2D uTr; uniform float uGain;
void main(){ o = texture(uTr, vUv) * uGain; }`;

const PHOTO_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uT, uM;
uniform vec2 uPtrUv, uPtrV, uImg;
uniform float uE, uR, uTime, uAsp, uRest;
${NOISE}
float fbm(vec2 p){ return 0.6 * vn(p) + 0.4 * vn(p * 2.7 + 3.1); }
void main(){
  vec4 base = texture(uT, vUv);
  if (uRest > 0.5) { o = base; return; }                       // at rest: exactly the photograph
  float dist = length((vUv - uPtrUv) * vec2(uAsp, 1.0));
  float field = smoothstep(uR, 0.0, dist) * uE;
  vec2 sp = normalize(uPtrV + vec2(1e-4)) * 0.004 * field;     // faint RGB separation along the pointer's motion
  float a = base.a;
  vec3 col = vec3(texture(uT, vUv + sp).r, base.g, texture(uT, vUv - sp).b) / max(a, 0.001);
  float m = texture(uM, vUv).r;
  float n = fbm(vUv * uImg / 12.0 + vec2(0.0, uTime * 0.12));
  float t = m * 1.25 - n * 0.75;                               // the displacement crosses a noise field: an eroding edge
  float gone = smoothstep(0.06, 0.34, t);
  float rim = exp(-pow((t - 0.15) / 0.045, 2.0)) * smoothstep(0.03, 0.12, m);
  float a0 = a;
  a *= 1.0 - 0.8 * gone;                                       // a faint ghost stays so the face never vanishes
  o = vec4(col * a + vec3(1.0, 0.46, 0.16) * rim * 0.3 * a0, max(a, rim * 0.25 * a0));
}`;

export async function initPortrait(figure: HTMLElement, coarse = false): Promise<Portrait | null> {
  const canvas = figure.querySelector<HTMLCanvasElement>('canvas[data-portrait]');
  const src = canvas?.dataset.src;
  if (!canvas || !src) return null;
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  try { await img.decode(); } catch { return null; }
  const W = img.naturalWidth, H = img.naturalHeight;

  /* ---- sample the photograph: where is the person? ---- */
  const mw = Math.ceil(W / 4), mh = Math.ceil(H / 4);
  const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
  const mx = mc.getContext('2d', { willReadFrequently: true })!;
  mx.drawImage(img, 0, 0, mw, mh);
  const alpha = mx.getImageData(0, 0, mw, mh).data;
  const solid = (x: number, y: number) =>
    alpha[(Math.min(mh - 1, Math.max(0, (y / 4) | 0)) * mw + Math.min(mw - 1, Math.max(0, (x / 4) | 0))) * 4 + 3] > 24;
  let opaque = 0;
  for (let i = 3; i < alpha.length; i += 4) if (alpha[i] > 24) opaque++;
  const area = opaque * 16;

  /* ---- particles: jittered grid over the opaque area, then shuffled (so any prefix is a uniform thinning) ---- */
  const target = coarse ? 50000 : 120000;
  const pitch = Math.sqrt(area / target);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stat: number[] = [];
  for (let y = pitch * 0.5; y < H; y += pitch) for (let x = pitch * 0.5; x < W; x += pitch) {
    const hx = x + (rnd() - 0.5) * pitch * 0.8, hy = y + (rnd() - 0.5) * pitch * 0.8;
    if (!solid(hx, hy)) continue;
    stat.push(hx, hy, rnd() * 0.9999);
  }
  const N = stat.length / 3;
  const order = Uint32Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
  const home = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const o = order[i] * 3; home[i * 3] = stat[o]; home[i * 3 + 1] = stat[o + 1]; home[i * 3 + 2] = stat[o + 2]; }
  const state = new Float32Array(N * 6);
  const resetState = (scatter: boolean) => {
    for (let i = 0; i < N; i++) {
      const hx = home[i * 3], hy = home[i * 3 + 1], s = home[i * 3 + 2];
      let x = hx, y = hy, z = 0;
      if (scatter) {
        // a diffuse, slowly turning cloud around the figure: far layer widest, near layer tightest
        const lay = Math.floor(s * 3);
        const a = rnd() * Math.PI * 2, r = W * (0.04 + (0.62 - lay * 0.14) * Math.pow(rnd(), 1.4));
        x = hx + Math.cos(a) * r; y = hy + Math.sin(a) * r * 0.8; z = (lay - 1) * 240 + (rnd() - 0.5) * 120;
      }
      state.set([x, y, z, 0, 0, 0], i * 6);
    }
  };
  resetState(false);

  /* ---- programs ---- */
  const prog = (vs: string, fs: string, varyings?: string[]) => {
    const p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(sh)); return null; }
      gl.attachShader(p, sh);
    }
    if (varyings) gl.transformFeedbackVaryings(p, varyings, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
    return p;
  };
  const pUpdate = prog(UPDATE_VS, UPDATE_FS, ['vPos', 'vVel']);
  const pPart = prog(PARTICLE_VS, PARTICLE_FS);
  const pMask = prog(MASK_VS, MASK_FS);
  const pPhoto = prog(QUAD_VS, PHOTO_FS);
  const pFade = prog(QUAD_VS, FADE_FS);
  const pBlit = prog(QUAD_VS, BLIT_FS);
  if (!pUpdate || !pPart || !pMask || !pPhoto || !pFade || !pBlit) return null;
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);

  /* ---- buffers: two state buffers (ping-pong) + one static buffer ---- */
  const mk = (data: ArrayBufferView, usage: number) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); gl.bindBuffer(gl.ARRAY_BUFFER, null); return b; };
  const bufS = [mk(state, gl.DYNAMIC_COPY), mk(state, gl.DYNAMIC_COPY)];
  const bufH = mk(home, gl.STATIC_DRAW); // x, y, seed
  // ONE vertex array, re-pointed at the current state buffer before each pass. (Chrome rejects transform
  // feedback whose output buffer is bound anywhere else, including in an inactive VAO, so no ping-pong VAOs.)
  const va = gl.createVertexArray()!; gl.bindVertexArray(va);
  for (const l of [0, 1, 2, 3]) gl.enableVertexAttribArray(l);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufH);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 12, 0); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 12, 8);
  const pointAt = (i: number) => {
    gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, bufS[i]);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  };
  gl.bindVertexArray(null);
  const tf = gl.createTransformFeedback()!;
  const quadVao = gl.createVertexArray()!; gl.bindVertexArray(quadVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, mk(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW));
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  /* ---- textures: photograph (premultiplied), displacement mask, trail buffer ---- */
  const setup = (unit: number, tx: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tx);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  const tex = gl.createTexture()!; setup(0, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  const MW = 256, MH = Math.round((256 * H) / W);
  const maskTex = gl.createTexture()!; setup(1, maskTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MW, MH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, maskTex, 0);
  const trTex = gl.createTexture()!; setup(2, trTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fboT = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fboT);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, trTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.activeTexture(gl.TEXTURE0);
  let TW = 2, TH = 2;

  /* ---- state ---- */
  let cur = 0;
  let px = W * 0.5, py = H * 0.4, tx = px, ty = py, vx = 0, vy = 0;
  let act = 0, actT = 0, press = 0, pressT = 0, speed = 0, par = [0, 0];
  let last = 0, lastActive = 0, awake = false, raf = 0, destroyed = false, visible = true, rest = true;
  let asmStart = 0, asmUntil = 0, time = 0, snapNext = false;
  let pulseX = 0, pulseY = 0, pulseR = -1e4, pulseAmp = 0;
  let quality = 1, ema = 16.7, slow = 0;
  let resolveAssemble: (() => void) | null = null;
  const radius = () => W * (coarse ? 0.14 : 0.105) * (1 + press * 0.35);

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(figure.clientWidth * dpr), h = Math.round(figure.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const tw = Math.max(2, w >> 1), th = Math.max(2, h >> 1);
    if (tw !== TW || th !== TH) {
      TW = tw; TH = th;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, trTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TW, TH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.activeTexture(gl.TEXTURE0);
    }
  };
  const clearTrail = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, fboT); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };

  const drawParticles = (nDraw: number, cs: number, flip: number, sz: number, al: number) => {
    gl.useProgram(pPart);
    gl.uniform2f(U(pPart, 'uRes'), W, H); gl.uniform1f(U(pPart, 'uPx'), Math.max(1.2, pitch * cs * 0.9)); gl.uniform1i(U(pPart, 'uT'), 0);
    gl.uniform2f(U(pPart, 'uPar'), par[0], par[1]); gl.uniform1f(U(pPart, 'uFlip'), flip); gl.uniform1f(U(pPart, 'uSz'), sz); gl.uniform1f(U(pPart, 'uAl'), al);
    pointAt(cur); gl.drawArrays(gl.POINTS, 0, nDraw);
  };

  const draw = (dt: number, simulate: boolean) => {
    const now = performance.now();
    const asm = asmStart ? Math.min(1.3, (now - asmStart) / 1100) : 1;
    const assembling = asmStart && now < asmUntil;
    const k = assembling ? 0.022 : 0.03;
    const R = radius();
    const nDraw = Math.max(1000, Math.floor(N * quality));
    if (simulate) {
      gl.useProgram(pUpdate);
      gl.uniform2f(U(pUpdate, 'uPtr'), px, py); gl.uniform2f(U(pUpdate, 'uPtrV'), vx, vy);
      gl.uniform3f(U(pUpdate, 'uPulse'), pulseX, pulseY, pulseR); gl.uniform1f(U(pUpdate, 'uPulseAmp'), pulseAmp);
      gl.uniform1f(U(pUpdate, 'uAct'), act); gl.uniform1f(U(pUpdate, 'uR'), R); gl.uniform1f(U(pUpdate, 'uPress'), press);
      gl.uniform1f(U(pUpdate, 'uTime'), time); gl.uniform1f(U(pUpdate, 'uDt'), dt); gl.uniform1f(U(pUpdate, 'uK'), k);
      gl.uniform1f(U(pUpdate, 'uAsm'), asm); gl.uniform1f(U(pUpdate, 'uSnap'), snapNext ? 1 : 0);
      pointAt(cur);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, bufS[1 - cur]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, N); gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); // release while tf is still bound, or the buffer stays "in use"
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      cur = 1 - cur;
    }
    const cs = canvas.width / W; // canvas px per texture px
    gl.enable(gl.BLEND);
    if (!rest) {
      // mask pass
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, MW, MH);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE); // additive: the mask is the local fraction of displaced particles
      const footprint = 3; // mask texels per point
      const perFoot = Math.pow((footprint * W) / MW, 2) / (pitch * pitch);
      gl.useProgram(pMask); gl.uniform2f(U(pMask, 'uRes'), W, H); gl.uniform1f(U(pMask, 'uPx'), footprint); gl.uniform1f(U(pMask, 'uW'), Math.min(1, 1.6 / (perFoot * quality)));
      pointAt(cur); gl.drawArrays(gl.POINTS, 0, nDraw);
      // trail pass: fade what is there, add this frame's displaced particles
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboT); gl.viewport(0, 0, TW, TH);
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pFade); gl.uniform1f(U(pFade, 'uFade'), 1 - Math.pow(0.84, dt));
      gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      drawParticles(nDraw, cs * 0.5, 1, 1.25, 0.3);
    }
    // photograph
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pPhoto);
    gl.uniform1i(U(pPhoto, 'uT'), 0); gl.uniform1i(U(pPhoto, 'uM'), 1);
    gl.uniform2f(U(pPhoto, 'uPtrUv'), px / W, py / H); gl.uniform2f(U(pPhoto, 'uPtrV'), vx, vy); gl.uniform2f(U(pPhoto, 'uImg'), W, H);
    gl.uniform1f(U(pPhoto, 'uE'), act); gl.uniform1f(U(pPhoto, 'uR'), R / W); gl.uniform1f(U(pPhoto, 'uTime'), time);
    gl.uniform1f(U(pPhoto, 'uAsp'), W / H); gl.uniform1f(U(pPhoto, 'uRest'), rest ? 1 : 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!rest) {
      // trail + glow, then the crisp particles
      gl.useProgram(pBlit); gl.uniform1i(U(pBlit, 'uTr'), 2); gl.uniform1f(U(pBlit, 'uGain'), 0.7);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, trTex); gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      drawParticles(nDraw, cs, 0, 1, 1);
    }
    gl.bindVertexArray(null);
  };

  const frame = (t: number) => {
    raf = 0;
    if (destroyed || !visible) { awake = false; return; }
    const dtMs = last ? t - last : 16.7;
    const dt = Math.min(2.5, dtMs / 16.667); last = t; time += dt / 60;
    // adaptive quality: if frames keep running long, draw fewer particles (never raised again within a session)
    ema += (Math.min(dtMs, 80) - ema) * 0.08;
    if (ema > 26 && quality > 0.4) { if (++slow > 24) { quality = Math.max(0.4, quality - 0.1); slow = 0; } } else slow = 0;
    px += (tx - px) * Math.min(1, 0.4 * dt); py += (ty - py) * Math.min(1, 0.4 * dt);
    act += (actT - act) * Math.min(1, (actT > act ? 0.2 : 0.05) * dt);
    press += (pressT - press) * Math.min(1, 0.12 * dt);
    vx *= Math.pow(0.8, dt); vy *= Math.pow(0.8, dt);
    speed += (Math.hypot(vx, vy) - speed) * 0.2;
    par[0] += ((px / W - 0.5) * 2 * act - par[0]) * 0.08; par[1] += ((py / H - 0.5) * 2 * act - par[1]) * 0.08;
    if (pulseR > -1e3) { pulseR += 24 * dt; pulseAmp = 4.5 * Math.max(0, 1 - pulseR / (0.85 * W)); if (pulseAmp <= 0.02) { pulseR = -1e4; pulseAmp = 0; } }
    if (actT > 0 || pulseR > -1e3) lastActive = t;
    const idle = t - lastActive > 3800 && !(asmStart && t < asmUntil);
    if (idle && !snapNext) { snapNext = true; } // one settling pass with the snap enabled
    draw(dt, true);
    if (idle && t - lastActive > 4700) {
      // everything has come home: one last exact frame (the untouched photograph), then stop the loop entirely
      resetState(false); gl.bindBuffer(gl.ARRAY_BUFFER, bufS[cur]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, state); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      act = 0; speed = 0; par = [0, 0]; rest = true; clearTrail(); draw(1, false); snapNext = false; awake = false; figure.dataset.pstate = 'rest';
      if (resolveAssemble) { resolveAssemble(); resolveAssemble = null; }
      return;
    }
    if (resolveAssemble && asmStart && t > asmUntil) { resolveAssemble(); resolveAssemble = null; }
    raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!awake && visible && !destroyed) { awake = true; rest = false; figure.dataset.pstate = 'active'; last = 0; snapNext = false; raf = requestAnimationFrame(frame); } };

  /* ---- pointer ---- */
  const toTex = (e: PointerEvent) => {
    const r = figure.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H] as const;
  };
  const onPerson = (x: number, y: number) => x >= 0 && y >= 0 && x <= W && y <= H && solid(x, y);
  const move = (e: PointerEvent) => {
    const [x, y] = toTex(e);
    vx += (x - tx) * 0.25; vy += (y - ty) * 0.25; tx = x; ty = y;
    if (e.pointerType === 'mouse') actT = onPerson(x, y) ? 1 : 0.0;
    wake();
  };
  const down = (e: PointerEvent) => {
    const [x, y] = toTex(e); tx = px = x; ty = py = y;
    actT = 1; pressT = e.pointerType === 'mouse' ? 0.45 : 0.7;
    pulseX = x; pulseY = y; pulseR = 0; pulseAmp = 4.5;
    if (e.pointerType !== 'mouse') { try { figure.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } }
    wake();
  };
  const up = () => { pressT = 0; actT = 0; wake(); };
  const leave = () => { actT = 0; pressT = 0; wake(); };
  figure.addEventListener('pointermove', move);
  figure.addEventListener('pointerdown', down);
  figure.addEventListener('pointerup', up);
  figure.addEventListener('pointercancel', up);
  figure.addEventListener('pointerleave', leave);

  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { if (act > 0 || asmStart || !rest) wake(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; awake = false; } }, { threshold: 0 });
  io.observe(figure);
  const ro = new ResizeObserver(() => { size(); if (!awake) draw(1, false); });
  ro.observe(figure);
  const lost = (e: Event) => { e.preventDefault(); figure.classList.remove('gl-ready'); };
  canvas.addEventListener('webglcontextlost', lost);

  gl.enable(gl.BLEND);
  size(); draw(1, false);
  figure.dataset.pstate = 'rest'; figure.dataset.particles = String(N);
  figure.classList.add('gl-ready'); // canvas now draws the identical photograph; the <img> is hidden beneath

  return {
    assemble() {
      resetState(true);
      for (const b of bufS) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, state); }
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      asmStart = performance.now(); asmUntil = asmStart + 2600; lastActive = asmStart; snapNext = false; rest = false;
      draw(1, false); wake();
      return new Promise<void>((res) => { resolveAssemble = res; });
    },
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      for (const [n, f] of [['pointermove', move], ['pointerdown', down], ['pointerup', up], ['pointercancel', up], ['pointerleave', leave]] as const) figure.removeEventListener(n, f as EventListener);
      canvas.removeEventListener('webglcontextlost', lost);
    },
  };
}
