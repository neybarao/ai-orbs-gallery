/*
 * AI Orbs runtime
 * ----------------
 * Self-contained: this factory is also serialized with Function.prototype.toString()
 * by the exporter, so it MUST NOT reference anything outside its own body.
 *
 * Exposes:
 *   OrbRenderer      – one WebGL2 context, draws any orb definition (fullscreen triangle)
 *   OrbInstance      – per-orb state: config, state machine, time, audio features → uniforms
 *   AudioReactor     – mic / system audio / media element / stream → level, bass, mid, high
 *   simulateVoice    – deterministic fake voice envelope (used when no live audio)
 *   registerOrb / defineElement – <ai-orb> web component
 */
export function orbRuntimeFactory(root) {
  'use strict';

  const STATES = ['intro', 'idle', 'speaking', 'transition', 'thinking', 'auto'];

  const DEFAULT_CONFIG = {
    colorA: '#2fd4ff',
    colorB: '#0a6cff',
    colorC: '#bff4ff',
    speed: 1,
    react: 1,
    glow: 0.6,
    detail: 0.5,
    scale: 1,
    introDuration: 1.8,
    theme: 'auto', // 'auto' | 'dark' | 'light' → uLight (auto: host [data-theme], then prefers-color-scheme)
  };
  const MORPH_SECS = 1.4; // uMorph: sphere (0) → thinking shape (1)

  // ---------------------------------------------------------------- GLSL
  const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FRAG_HEAD = `#version 300 es
precision highp float;
uniform vec2  uRes;
uniform float uTime;
uniform float uLevel, uBass, uMid, uHigh;
uniform float uIntro, uIdle, uSpeak, uThink, uTrans;
uniform vec3  uColorA, uColorB, uColorC;
uniform float uGlow, uDetail, uScale;
uniform vec4  uBg;
uniform float uClock, uRot, uSpin, uFlow, uMorph, uSpeakE, uHue, uLight, uPass;
out vec4 fragColor;
float PX; // size of one pixel in orb space (set in main)

#define PI 3.14159265359
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash11(float n){ return fract(sin(n) * 43758.5453123); }
float hash31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
                 mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
                 mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm3(vec3 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++){ s += a * noise3(p); p = p * 2.02 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
float lum(vec3 c){ return max(max(c.r, c.g), c.b); }
// premultiplied helpers
vec4 glow(vec3 c){ return vec4(c, clamp(lum(c), 0.0, 1.0)); }
vec4 addLight(vec4 base, vec3 g){ base.rgb += g; base.a = max(base.a, clamp(lum(g), 0.0, 1.0)); return base; }
// shared state effects
float transRing(float r, float R){ float ph = fract(uTime * 0.45); return uTrans * (1.0 - ph) * exp(-abs(r - (R + ph * 0.55)) * 36.0); }
float thinkArc(vec2 p, float R){ float a = atan(p.y, p.x); return uThink * pow(max(cos(a - uTime * 2.2), 0.0), 8.0) * exp(-abs(length(p) - R) * 55.0); }
float halo(float r, float R){ return exp(-max(r - R, 0.0) * (14.0 - 8.0 * uGlow)); }
float easeOutBack(float x){ float c1 = 1.70158; float c3 = c1 + 1.0; return 1.0 + c3 * pow(x - 1.0, 3.0) + c1 * pow(x - 1.0, 2.0); }
`;

  const FRAG_TAIL = `
void main(){
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float edgeFade = 1.0 - smoothstep(0.8, 1.0, length(p));
  float ip = clamp(uIntro, 0.0, 1.0);
  float s = max(mix(0.02, 1.0, easeOutBack(ip)) * uScale, 1e-3);
  p /= s;
  PX = 2.0 / (min(uRes.x, uRes.y) * s);
  vec4 c = orb(p);
  c *= smoothstep(0.0, 0.55, ip);
  c = clamp(c * edgeFade, 0.0, 1.0);
  fragColor = c + uBg * (1.0 - c.a);
}`;

  // Optional particle pass: def.points = { count, vert } where vert defines
  //   void particle(int id, out vec3 pos, out float size, out vec4 color)
  // pos in orb units (sphere radius ~0.5, +z towards the viewer), size = diameter in orb units,
  // color premultiplied. Points are drawn additively on top of the fragment pass.
  const UNI_DECL = FRAG_HEAD.split('out vec4 fragColor;')[0].replace('#version 300 es', '');
  const POINTS_VERT_HEAD = `#version 300 es
${UNI_DECL}
out vec4 vColor;
#define PI 3.14159265359
float hash11(float n){ return fract(sin(n) * 43758.5453123); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float easeOutBack(float x){ float c1 = 1.70158; float c3 = c1 + 1.0; return 1.0 + c3 * pow(x - 1.0, 3.0) + c1 * pow(x - 1.0, 2.0); }
`;
  const POINTS_VERT_TAIL = `
void main(){
  vec3 pos; float size; vec4 col;
  particle(gl_VertexID, pos, size, col);
  float ip = clamp(uIntro, 0.0, 1.0);
  float s = max(mix(0.02, 1.0, easeOutBack(ip)) * uScale, 1e-3);
  float persp = 2.4 / max(2.4 - pos.z, 0.3);
  float m = min(uRes.x, uRes.y);
  vec2 sp = pos.xy * persp * s;
  gl_Position = vec4(sp * m / uRes, 0.0, 1.0);
  float px = size * persp * s * m * 0.5;
  gl_PointSize = clamp(px, 1.0, 64.0);
  vColor = col * smoothstep(0.0, 0.55, ip) * clamp(px / 1.5, 0.12, 1.0) * (1.0 - smoothstep(0.8, 1.0, length(sp)));
}`;
  const POINTS_FRAG = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  fragColor = vColor * (1.0 - r2) * (1.0 - r2);
}`;

  // Optional geometry pass: def.geometry = { primitive, grids, passes, vert, frag, blend, post }.
  // Replaces the fragment pass. Vertex attribute aP = (u, v, kind) from the grids; vert/frag are full
  // shaders minus the header below (all uniforms are declared here, so don't redeclare them).
  //   primitive: 'points' | 'triangles'
  //   grids: [{ nu, nv, kind, signed, cells }]  triangles: (nu+1)x(nv+1) vertices, u,v in 0..1 (signed: v in -1..1)
  //                                              points+cells: nu x nv points at u=i/nu, v=(j+.5)/nv
  //   passes: uPass values drawn in order (default [0])
  //   blend: { dark, light } 'add' | 'over'  (used when there is no post for that theme)
  //   post:  { dark, light } 'bloom' | 'bubble' | null
  //          bloom:  additive float scene + quarter-res bloom, tone mapped. uGlow = bloom, uDetail = saturation.
  //          bubble: additive float scene → coverage "bubble" + blurred coloured glow (uGlow) for light pages.
  // orbFit() = clip scale for a radius-1 shape (ORB_R * uScale, aspect corrected), for gl_Position = vec4(p.xy * fit * d, 0, d - p.z).
  const GEOM_VERT_HEAD = `#version 300 es
${UNI_DECL}
layout(location=0) in vec3 aP;
const float ORB_R = 0.45; // radius-1 shape → same on-screen size as the other orbs
vec2 orbFit(){ float s = ORB_R * uScale; return uRes.x > uRes.y ? vec2(s * uRes.y / uRes.x, s) : vec2(s, s * uRes.x / uRes.y); }
`;
  const GEOM_FRAG_HEAD = `#version 300 es
${UNI_DECL}
`;
  const POST_VERT = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  // keepAlpha: 0 = rgb only (bloom), 1 = rgba (bubble)
  const BLUR_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uDir; uniform float uKeepA;
in vec2 vUv; out vec4 o;
void main(){
  vec4 c = texture(uTex, vUv) * 0.227;
  c += (texture(uTex, vUv + uDir * 1.385) + texture(uTex, vUv - uDir * 1.385)) * 0.316;
  c += (texture(uTex, vUv + uDir * 3.231) + texture(uTex, vUv - uDir * 3.231)) * 0.070;
  o = uKeepA > 0.5 ? c : vec4(c.rgb, 1.0);
}`;
  const BLOOM_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uScene, uBloom; uniform vec4 uBg; uniform float uGlow, uSat;
in vec2 vUv; out vec4 o;
void main(){
  vec3 c = texture(uScene, vUv).rgb + texture(uBloom, vUv).rgb * uGlow;
  c = 1.0 - exp(-max(c, 0.0)); // soft shoulder: saturated colours roll toward white
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(lum), c, uSat), 0.0, 1.0);
  if (uBg.a > 0.5) { o = vec4(uBg.rgb + c * (1.0 - uBg.rgb), 1.0); return; }
  o = vec4(c, max(max(c.r, c.g), c.b)); // premultiplied light over a transparent canvas
}`;
  const BUBBLE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uScene, uBloom; uniform vec4 uBg; uniform float uGlow;
in vec2 vUv; out vec4 o;
void main(){
  vec4 S = texture(uScene, vUv), B = texture(uBloom, vUv);
  if (any(isnan(S))) S = vec4(0.0);
  if (any(isnan(B))) B = vec4(0.0);
  float k = 1.0 - exp(-S.a * 1.5);
  vec3 col = clamp(S.rgb / max(S.a, 1e-4), 0.0, 1.0);
  float gk = (1.0 - exp(-B.a * 2.2)) * 0.55 * (uGlow / 0.6);
  gk = clamp(gk, 0.0, 1.0);
  vec3 gc = clamp(B.rgb / max(B.a, 1e-4), 0.0, 1.0);
  float lum = dot(gc, vec3(0.2126, 0.7152, 0.0722));
  gc = clamp(mix(vec3(lum), gc, 1.5), 0.0, 1.0);
  vec3 pm = col * k + gc * gk * (1.0 - k);
  float pa = k + gk * (1.0 - k);
  o = uBg.a > 0.5 ? vec4(pm + uBg.rgb * (1.0 - pa), 1.0) : vec4(pm, pa);
}`;

  const UNIFORMS = ['uRes', 'uTime', 'uLevel', 'uBass', 'uMid', 'uHigh', 'uIntro', 'uIdle', 'uSpeak',
    'uThink', 'uTrans', 'uColorA', 'uColorB', 'uColorC', 'uGlow', 'uDetail', 'uScale', 'uBg',
    'uClock', 'uRot', 'uSpin', 'uFlow', 'uMorph', 'uSpeakE', 'uHue', 'uLight', 'uPass'];

  // ---------------------------------------------------------------- utils
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const colorCache = new Map();
  function hexToRgb(hex) {
    let c = colorCache.get(hex);
    if (c) return c;
    let h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h, 16) || 0;
    c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    colorCache.set(hex, c);
    return c;
  }
  function hash1(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /** Deterministic pseudo voice: syllables grouped in phrases with pauses. */
  function simulateVoice(t) {
    const s = t * 4.2;
    const i = Math.floor(s);
    const f = s - i;
    const ph = t / 3.1;
    const inPhrase = ph - Math.floor(ph) < 0.78 ? 1 : 0;
    const on = hash1(i) > 0.18 ? 1 : 0;
    const amp = (0.35 + 0.65 * hash1(i + 13.7)) * on * inPhrase;
    const level = amp * Math.pow(Math.sin(Math.PI * f), 0.8);
    return {
      active: true,
      level,
      bass: level * (0.6 + 0.4 * hash1(i + 3.1)),
      mid: level * (0.7 + 0.3 * hash1(i + 5.3)),
      high: level * (0.3 + 0.5 * hash1(i + 9.9)),
    };
  }

  // ---------------------------------------------------------------- renderer
  class OrbRenderer {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
        powerPreference: opts.powerPreference || 'default',
      });
      if (!gl) throw new Error('WebGL2 is not available in this browser.');
      this.gl = gl;
      this.floatOK = !!gl.getExtension('EXT_color_buffer_float');
      this.programs = new Map();
      this.vao = gl.createVertexArray();
      this.post = null;
      this.rt = null;
      this.lost = false;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => {
        this.lost = false;
        this.floatOK = !!gl.getExtension('EXT_color_buffer_float');
        this.programs = new Map();
        this.vao = gl.createVertexArray();
        this.post = null;
        this.rt = null;
      });
    }

    _compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        const log = gl.getShaderInfoLog(sh);
        const numbered = src.split('\n').map((l, i) => String(i + 1).padStart(4) + ' ' + l).join('\n');
        console.error(log + '\n' + numbered);
        throw new Error('Shader compile error: ' + log);
      }
      return sh;
    }

    _link(vs, fs, names = UNIFORMS) {
      const gl = this.gl;
      const prog = gl.createProgram();
      gl.attachShader(prog, this._compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, this._compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error('Program link error: ' + gl.getProgramInfoLog(prog));
      }
      const loc = {};
      for (const u of names) loc[u] = gl.getUniformLocation(prog, u);
      return { prog, loc };
    }

    program(def) {
      const g = def.geometry;
      const key = def.id + ':' + (def.frag ? def.frag.length : 0) + ':' + (def.points ? def.points.vert.length : 0) +
        ':' + (g ? g.vert.length + '/' + g.frag.length : 0);
      let p = this.programs.get(key);
      if (p) return p;
      p = {};
      if (def.frag) Object.assign(p, this._link(VERT, FRAG_HEAD + def.frag + FRAG_TAIL));
      if (def.points) p.points = this._link(POINTS_VERT_HEAD + def.points.vert + POINTS_VERT_TAIL, POINTS_FRAG);
      if (g) p.geom = this._buildGeometry(g);
      this.programs.set(key, p);
      return p;
    }

    _buildGeometry(g) {
      const gl = this.gl;
      const geo = this._link(GEOM_VERT_HEAD + g.vert, GEOM_FRAG_HEAD + g.frag);
      const verts = [], idx = [];
      const tri = g.primitive === 'triangles';
      for (const s of g.grids) {
        const vMap = (v) => (s.signed ? v * 2 - 1 : v);
        const base = verts.length / 3;
        if (!tri && s.cells) {
          for (let i = 0; i < s.nu; i++) for (let j = 0; j < s.nv; j++) verts.push(i / s.nu, vMap((j + 0.5) / s.nv), s.kind || 0);
          continue;
        }
        for (let j = 0; j <= s.nv; j++) for (let i = 0; i <= s.nu; i++) verts.push(i / s.nu, vMap(j / s.nv), s.kind || 0);
        if (tri) {
          for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) {
            const a = base + j * (s.nu + 1) + i, b = a + 1, c = a + s.nu + 1, d = c + 1;
            idx.push(a, b, c, b, d, c);
          }
        }
      }
      geo.vao = gl.createVertexArray();
      gl.bindVertexArray(geo.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      geo.count = verts.length / 3;
      if (tri) {
        const big = geo.count > 65535;
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(idx) : new Uint16Array(idx), gl.STATIC_DRAW);
        geo.indexType = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
        geo.count = idx.length;
      }
      gl.bindVertexArray(null);
      return geo;
    }

    _postPrograms() {
      if (this.post) return this.post;
      const names = ['uTex', 'uDir', 'uKeepA', 'uScene', 'uBloom', 'uBg', 'uGlow', 'uSat'];
      this.post = {
        blur: this._link(POST_VERT, BLUR_FRAG, names),
        bloom: this._link(POST_VERT, BLOOM_FRAG, names),
        bubble: this._link(POST_VERT, BUBBLE_FRAG, names),
      };
      return this.post;
    }

    _target(w, h) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const hdr = this.floatOK;
      gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, fbo, w, h };
    }

    _targets(w, h) {
      const rt = this.rt;
      if (rt && rt.scene.w === w && rt.scene.h === h) return rt;
      const gl = this.gl;
      if (rt) for (const t of [rt.scene, rt.a, rt.b]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
      const qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
      this.rt = { scene: this._target(w, h), a: this._target(qw, qh), b: this._target(qw, qh) };
      return this.rt;
    }

    _drawGeometry(def, geo, u, w, h) {
      const gl = this.gl;
      const g = def.geometry;
      const light = u.uLight > 0.5;
      const theme = light ? 'light' : 'dark';
      const post = g.post ? g.post[theme] : null;
      const passes = g.passes || [0];
      const bg = u.uBg || [0, 0, 0, 0];
      const drawScene = () => {
        gl.useProgram(geo.prog);
        this._uniforms(geo.loc, u, w, h);
        gl.bindVertexArray(geo.vao);
        for (const pass of passes) {
          gl.uniform1f(geo.loc.uPass, pass);
          if (g.primitive === 'triangles') gl.drawElements(gl.TRIANGLES, geo.count, geo.indexType, 0);
          else gl.drawArrays(gl.POINTS, 0, geo.count);
        }
      };
      gl.enable(gl.BLEND);
      if (!post) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(bg[0] * bg[3], bg[1] * bg[3], bg[2] * bg[3], bg[3]);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const mode = g.blend ? g.blend[theme] : 'add';
        if (mode === 'over') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        else gl.blendFunc(gl.ONE, gl.ONE);
        drawScene();
        gl.disable(gl.BLEND);
        return;
      }
      // scene → float target (additive), blur at quarter res, composite to the screen
      const rt = this._targets(w, h);
      const P = this._postPrograms();
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.scene.fbo);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE);
      drawScene();
      gl.disable(gl.BLEND);

      gl.useProgram(P.blur.prog);
      gl.bindVertexArray(this.vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(P.blur.loc.uTex, 0);
      gl.uniform1f(P.blur.loc.uKeepA, post === 'bubble' ? 1 : 0);
      const pass = (src, dst, dx, dy) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.w, dst.h);
        gl.bindTexture(gl.TEXTURE_2D, src.tex);
        gl.uniform2f(P.blur.loc.uDir, dx / src.w, dy / src.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      pass(rt.scene, rt.a, 0, 0);
      pass(rt.a, rt.b, 1, 0); pass(rt.b, rt.a, 0, 1);
      pass(rt.a, rt.b, 2.5, 0); pass(rt.b, rt.a, 0, 2.5);
      if (post === 'bubble') { pass(rt.a, rt.b, 4, 0); pass(rt.b, rt.a, 0, 4); }

      const C = post === 'bubble' ? P.bubble : P.bloom;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(C.prog);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt.scene.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rt.a.tex);
      gl.uniform1i(C.loc.uScene, 0); gl.uniform1i(C.loc.uBloom, 1);
      gl.uniform4fv(C.loc.uBg, bg);
      gl.uniform1f(C.loc.uGlow, u.uGlow);
      gl.uniform1f(C.loc.uSat, 1 + 0.9 * u.uDetail);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
    }

    _uniforms(loc, u, w, h) {
      const gl = this.gl;
      gl.uniform2f(loc.uRes, w, h);
      gl.uniform1f(loc.uTime, u.uTime);
      gl.uniform1f(loc.uLevel, u.uLevel);
      gl.uniform1f(loc.uBass, u.uBass);
      gl.uniform1f(loc.uMid, u.uMid);
      gl.uniform1f(loc.uHigh, u.uHigh);
      gl.uniform1f(loc.uIntro, u.uIntro);
      gl.uniform1f(loc.uIdle, u.uIdle);
      gl.uniform1f(loc.uSpeak, u.uSpeak);
      gl.uniform1f(loc.uThink, u.uThink);
      gl.uniform1f(loc.uTrans, u.uTrans);
      gl.uniform3fv(loc.uColorA, u.uColorA);
      gl.uniform3fv(loc.uColorB, u.uColorB);
      gl.uniform3fv(loc.uColorC, u.uColorC);
      gl.uniform1f(loc.uGlow, u.uGlow);
      gl.uniform1f(loc.uDetail, u.uDetail);
      gl.uniform1f(loc.uScale, u.uScale);
      gl.uniform4fv(loc.uBg, u.uBg || [0, 0, 0, 0]);
      gl.uniform1f(loc.uClock, u.uClock || 0);
      gl.uniform1f(loc.uRot, u.uRot || 0);
      gl.uniform1f(loc.uSpin, u.uSpin || 0);
      gl.uniform1f(loc.uFlow, u.uFlow || 0);
      gl.uniform1f(loc.uMorph, u.uMorph || 0);
      gl.uniform1f(loc.uSpeakE, u.uSpeakE || 0);
      gl.uniform1f(loc.uHue, u.uHue || 0);
      gl.uniform1f(loc.uLight, u.uLight || 0);
      gl.uniform1f(loc.uPass, 0);
    }

    draw(def, u, w, h) {
      if (this.lost) return false;
      const gl = this.gl;
      const c = this.canvas;
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      const P = this.program(def);
      if (P.geom) { this._drawGeometry(def, P.geom, u, w, h); return true; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(P.prog);
      this._uniforms(P.loc, u, w, h);
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (P.points) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(P.points.prog);
        this._uniforms(P.points.loc, u, w, h);
        gl.drawArrays(gl.POINTS, 0, def.points.count);
        gl.disable(gl.BLEND);
      }
      return true;
    }
    dispose() {
      const ext = this.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  }

  // ---------------------------------------------------------------- state machine
  class OrbStateMachine {
    constructor(state) {
      this.state = 'idle';
      this.effective = 'idle';
      this.w = { idle: 1, speak: 0, think: 0, trans: 0 };
      this.intro = 1;
      this.autoOn = false;
      this.autoHold = 0;
      this.set(state || 'idle');
    }
    set(s) {
      if (!STATES.includes(s)) s = 'idle';
      this.state = s;
      if (s === 'intro') this.intro = 0;
    }
    update(dt, level, introDuration) {
      let eff = this.state;
      if (eff === 'auto') {
        if (level > 0.08) { this.autoOn = true; this.autoHold = 0.35; }
        else { this.autoHold -= dt; if (this.autoHold <= 0) this.autoOn = false; }
        eff = this.autoOn ? 'speaking' : 'idle';
      }
      if (eff === 'intro') {
        this.intro = Math.min(1, this.intro + dt / Math.max(0.2, introDuration || 1.8));
        eff = 'idle';
      } else {
        this.intro = Math.min(1, this.intro + dt * 3);
      }
      this.effective = eff;
      const k = 1 - Math.exp(-dt * 5);
      const t = { idle: eff === 'idle', speak: eff === 'speaking', think: eff === 'thinking', trans: eff === 'transition' };
      for (const key in t) this.w[key] += ((t[key] ? 1 : 0) - this.w[key]) * k;
    }
  }

  // ---------------------------------------------------------------- instance
  class OrbInstance {
    constructor(def, config = {}, state = 'idle') {
      this.def = def;
      this.config = Object.assign({}, DEFAULT_CONFIG, def.defaults || {}, config);
      this.sm = new OrbStateMachine(state);
      this.time = 0;
      this.simT = 0;
      this.f = { level: 0, bass: 0, mid: 0, high: 0 };
      this.u = {};
      this.clock = 0; this.rot = 0; this.spin = 0; this.flow = 0;
      this.morphP = this.sm.state === 'thinking' ? 1 : 0;
      this.userTalk = 0;
      this.lightOverride = null; // true/false forces the theme (gallery stage), null = config.theme
    }
    _light() {
      if (this.lightOverride != null) return this.lightOverride ? 1 : 0;
      const th = this.config.theme;
      if (th === 'light') return 1;
      if (th === 'dark') return 0;
      const doc = root.document;
      const host = doc && doc.documentElement ? doc.documentElement.getAttribute('data-theme') : null;
      if (host === 'light') return 1;
      if (host === 'dark') return 0;
      if (!this._mq && root.matchMedia) this._mq = root.matchMedia('(prefers-color-scheme: light)');
      return this._mq && this._mq.matches ? 1 : 0;
    }
    setState(s) { this.sm.set(s); }
    get state() { return this.sm.state; }
    setConfig(partial) { Object.assign(this.config, partial); }
    reset() { this.time = 0; this.simT = 0; this.clock = this.rot = this.spin = this.flow = 0; }

    /** live: features from AudioReactor (or manual) – null/inactive → simulated voice */
    update(dt, live) {
      this.simT += dt;
      const hasLive = !!(live && live.active);
      const src = hasLive ? live : simulateVoice(this.simT);
      const k = 1 - Math.exp(-dt * 18);
      const f = this.f;
      f.level += (src.level - f.level) * k;
      f.bass += (src.bass - f.bass) * k;
      f.mid += (src.mid - f.mid) * k;
      f.high += (src.high - f.high) * k;

      const c = this.config;
      this.sm.update(dt, f.level, c.introDuration);
      const w = this.sm.w;
      this.time += dt * c.speed * (1 + 0.35 * w.speak + 1.4 * w.think + 0.7 * w.trans);
      const gate = (hasLive ? 0.18 : 0) * w.idle + w.speak + 0.15 * w.think + 0.4 * w.trans;
      const g = c.react * gate;

      const u = this.u;
      u.uTime = this.time;
      u.uLevel = clamp01(f.level * g);
      u.uBass = clamp01(f.bass * g);
      u.uMid = clamp01(f.mid * g);
      u.uHigh = clamp01(f.high * g);
      u.uIntro = this.sm.intro;
      u.uIdle = w.idle;
      u.uSpeak = w.speak;
      u.uThink = w.think;
      u.uTrans = w.trans;
      u.uColorA = hexToRgb(c.colorA);
      u.uColorB = hexToRgb(c.colorB);
      u.uColorC = hexToRgb(c.colorC);
      u.uGlow = c.glow;
      u.uDetail = c.detail;
      u.uScale = c.scale;
      u.uBg = c.background ? (() => { const b = hexToRgb(c.background); return [b[0], b[1], b[2], 1]; })() : [0, 0, 0, 0];

      // Plain clocks for shape-morphing orbs: uMorph eases sphere → thinking shape in 1.4 s
      // (transition holds the halfway blob); spin/flow speed up while thinking, rot follows the voice.
      const eff = this.sm.effective;
      const target = eff === 'thinking' ? 1 : eff === 'transition' ? 0.5 : 0;
      const step = dt / MORPH_SECS;
      this.morphP += Math.max(-step, Math.min(step, target - this.morphP));
      const m = this.morphP * this.morphP * (3 - 2 * this.morphP);
      const sp = c.speed;
      this.clock += dt * sp;
      const tt = this.clock;
      const pace = 1 + 0.35 * m * (Math.sin(tt * 0.53) * 0.6 + Math.sin(tt * 1.37 + 0.8) * 0.4);
      this.rot += dt * sp * (0.12 + u.uLevel * 0.25);
      this.spin += dt * sp * (0.18 + 0.3 * u.uLevel) * (1 + 1.6 * m) * pace;
      this.flow += dt * sp * (0.35 + 0.9 * m) * (2 - pace);
      this.userTalk += ((hasLive ? Math.min(1, f.level * 2.5) : 0) - this.userTalk) * Math.min(1, dt * 5);
      u.uClock = this.clock;
      u.uRot = this.rot;
      u.uSpin = this.spin;
      u.uFlow = this.flow;
      u.uMorph = m;
      u.uSpeakE = clamp01(f.level * 1.6);
      // who is talking: the AI (speaking) pulls toward -1, the user's live voice in idle toward +1
      u.uHue = (1 - w.speak) * w.idle * this.userTalk - w.speak;
      u.uLight = this._light();
      return u;
    }
  }

  // ---------------------------------------------------------------- audio
  const mediaSources = new WeakMap();
  class AudioReactor {
    constructor() {
      this.ctx = null;
      this.analyser = null;
      this.node = null;
      this.stream = null;
      this.mode = 'none';
      this.active = false;
      this.floor = 0.06;
      this.gain = 2.6;
      this.features = { active: false, level: 0, bass: 0, mid: 0, high: 0 };
      this.noise = null; // adaptive noise floor per band (live inputs only)
      this.onended = null; // called when a live input stops on its own (mic unplugged, permission revoked)
    }
    async _ensure() {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) throw new Error('Web Audio is not available.');
        this.ctx = new AC();
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 1024;
        this.analyser.smoothingTimeConstant = 0.55;
        this.freq = new Uint8Array(this.analyser.frequencyBinCount);
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
    }
    disconnect() {
      if (this.node) { try { this.node.disconnect(); } catch (e) { /* noop */ } }
      if (this.stream && this._ownsStream) this.stream.getTracks().forEach((t) => t.stop());
      if (this.mediaEl && this._ownsMedia) { this.mediaEl.pause(); }
      this.node = null; this.stream = null; this.mediaEl = null; this.noise = null;
      this.active = false; this.mode = 'none'; this.features.active = false;
    }
    async connectStream(stream, own = false, mode = 'stream') {
      await this._ensure();
      this.disconnect();
      if (!stream.getAudioTracks().length) throw new Error('This stream has no audio track.');
      this.stream = stream; this._ownsStream = own;
      this.node = this.ctx.createMediaStreamSource(stream);
      this.node.connect(this.analyser);
      this.active = true; this.mode = mode;
      this.noise = { level: this.floor, bass: this.floor, mid: this.floor, high: this.floor, warm: 0 };
      stream.getAudioTracks().forEach((t) => t.addEventListener('ended', () => {
        if (this.stream !== stream) return;
        this.disconnect();
        if (this.onended) this.onended(mode);
      }));
    }
    async useMicrophone() {
      if (!root.isSecureContext) throw new Error('The microphone needs HTTPS (or localhost).');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Microphone capture is not supported in this browser.');
      // create/resume the AudioContext inside the user gesture (iOS Safari keeps it muted otherwise)
      await this._ensure();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await this.connectStream(stream, true, 'mic');
    }
    /** Desktop Chromium: share a tab/screen with "share audio" ticked. */
    async useSystemAudio() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error('System audio capture is not supported here.');
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      stream.getVideoTracks().forEach((t) => t.stop());
      if (!stream.getAudioTracks().length) throw new Error('No audio shared. Tick "Share audio" in the dialog.');
      await this.connectStream(stream, true, 'system');
    }
    /** Hook a playing <audio>/<video> (e.g. your TTS output). Keeps it audible. */
    async connectMediaElement(el, own = false) {
      await this._ensure();
      this.disconnect();
      let src = mediaSources.get(el);
      if (!src) { src = this.ctx.createMediaElementSource(el); mediaSources.set(el, src); }
      this.node = src;
      src.connect(this.analyser);
      src.connect(this.ctx.destination);
      this.mediaEl = el; this._ownsMedia = own;
      this.active = true; this.mode = 'media';
    }
    async useFile(file) {
      const el = new Audio();
      el.src = URL.createObjectURL(file);
      el.loop = true;
      el.crossOrigin = 'anonymous';
      await this.connectMediaElement(el, true);
      this.mode = 'file';
      await el.play();
    }
    update(dt) {
      const f = this.features;
      if (!this.active || !this.analyser) {
        f.active = false; f.level = f.bass = f.mid = f.high = 0;
        return f;
      }
      this.analyser.getByteFrequencyData(this.freq);
      const binHz = this.ctx.sampleRate / this.analyser.fftSize;
      const n = this.freq.length;
      const band = (lo, hi) => {
        const a = Math.max(1, Math.floor(lo / binHz));
        const b = Math.min(n - 1, Math.ceil(hi / binHz));
        let s = 0;
        for (let i = a; i <= b; i++) s += this.freq[i];
        return s / ((b - a + 1) * 255);
      };
      // Live inputs (mic, system, stream) learn the room's noise floor: it drops fast to quiet
      // moments and rises slowly, so steady background hum is ignored and only the voice moves the orb.
      // Media files keep the fixed floor (music would otherwise teach the floor to ignore itself).
      const nz = this.noise;
      if (nz) nz.warm += dt || 0.016;
      const rise = nz && nz.warm < 1.2 ? 2.5 : 0.08;
      const norm = (key, v) => {
        let fl = this.floor;
        if (nz) {
          const r = Math.min(1, (dt || 0.016) * (v < nz[key] ? 4 : rise));
          nz[key] += (v - nz[key]) * r;
          fl = Math.max(0.02, nz[key]) + 0.025;
        }
        return clamp01((v - fl) * this.gain);
      };
      const k = (cur, next) => cur + (next - cur) * (next > cur ? 0.6 : 0.15);
      f.active = true;
      f.level = k(f.level, norm('level', band(85, 3500)));
      f.bass = k(f.bass, norm('bass', band(30, 250)));
      f.mid = k(f.mid, norm('mid', band(250, 2000)));
      f.high = k(f.high, norm('high', band(2000, 8000)));
      return f;
    }
  }

  // ---------------------------------------------------------------- registry + element
  const registry = root.__AI_ORBS__ || (root.__AI_ORBS__ = { defs: {}, configs: {}, last: null });

  function registerOrb(def, config) {
    registry.defs[def.id] = def;
    registry.configs[def.id] = config || {};
    registry.last = def.id;
    return def;
  }

  function defineElement(tag = 'ai-orb') {
    if (!root.customElements || root.customElements.get(tag)) return;
    class AiOrbElement extends HTMLElement {
      static get observedAttributes() { return ['state', 'orb', 'theme']; }
      constructor() {
        super();
        const shadow = this.attachShadow({ mode: 'open' });
        shadow.innerHTML = '<style>:host{display:block;position:relative;width:240px;height:240px;contain:strict}canvas{width:100%;height:100%;display:block}</style><canvas part="canvas"></canvas>';
        this.canvas = shadow.querySelector('canvas');
        this._manual = null;
        this.audio = null;
        this._visible = true;
        this._loop = this._loop.bind(this);
      }
      _setup() {
        const id = this.getAttribute('orb') || registry.last;
        const def = registry.defs[id];
        if (!def) { if (!this._warned) console.warn('[ai-orb] unknown orb (waiting for it to register)', id); this._warned = true; return; }
        const prevCfg = this.inst ? this.inst.config : null;
        this.inst = new OrbInstance(def, Object.assign({}, registry.configs[id], this._cfg || {}), this.getAttribute('state') || 'intro');
        if (prevCfg && this._cfg) this.inst.setConfig(this._cfg);
        if (this.hasAttribute('theme')) this.inst.setConfig({ theme: this.getAttribute('theme') });
      }
      connectedCallback() {
        if (!this.renderer) this.renderer = new OrbRenderer(this.canvas);
        if (!this.inst) this._setup();
        this._ro = new ResizeObserver(() => this._resize());
        this._ro.observe(this);
        this._io = new IntersectionObserver((e) => { this._visible = e[0].isIntersecting; });
        this._io.observe(this);
        this._resize();
        this._last = 0;
        this._raf = requestAnimationFrame(this._loop);
      }
      disconnectedCallback() {
        cancelAnimationFrame(this._raf);
        if (this._ro) this._ro.disconnect();
        if (this._io) this._io.disconnect();
      }
      attributeChangedCallback(name, _o, v) {
        if (name === 'state' && this.inst) this.inst.setState(v);
        if (name === 'orb' && this.inst) this._setup();
        if (name === 'theme' && this.inst) this.inst.setConfig({ theme: v || 'auto' });
      }
      _resize() {
        const dpr = Math.min(root.devicePixelRatio || 1, 2);
        const r = this.getBoundingClientRect();
        this._w = Math.max(1, Math.round(r.width * dpr));
        this._h = Math.max(1, Math.round(r.height * dpr));
      }
      _loop(now) {
        this._raf = requestAnimationFrame(this._loop);
        if (!this.inst && registry.defs[this.getAttribute('orb') || registry.last]) this._setup(); // orb file loaded later
        if (!this._visible || !this.inst) { this._last = now; return; }
        const dt = Math.min(0.1, this._last ? (now - this._last) / 1000 : 0.016);
        this._last = now;
        const live = this._manual || (this.audio && this.audio.active ? this.audio.update(dt) : null);
        this.inst.update(dt, live);
        this.renderer.draw(this.inst.def, this.inst.u, this._w, this._h);
      }
      get state() { return this.inst ? this.inst.state : this.getAttribute('state'); }
      set state(v) { this.setAttribute('state', v); }
      get config() { return this.inst ? Object.assign({}, this.inst.config) : this._cfg; }
      set config(v) { this._cfg = Object.assign({}, this._cfg || {}, v); if (this.inst) this.inst.setConfig(v); }
      replayIntro() { if (this.inst) this.inst.setState('intro'); }
      _audio() { if (!this.audio) this.audio = new AudioReactor(); this._manual = null; return this.audio; }
      useMicrophone() { return this._audio().useMicrophone(); }
      useSystemAudio() { return this._audio().useSystemAudio(); }
      connectStream(stream) { return this._audio().connectStream(stream); }
      connectAudioElement(el) { return this._audio().connectMediaElement(el); }
      /** Share one AudioReactor between several orbs. */
      useAudioReactor(reactor) { this.audio = reactor; this._manual = null; }
      /** Drive manually: number 0..1 or {level,bass,mid,high}; null to release. */
      setLevel(v) {
        if (v == null) { this._manual = null; return; }
        const o = typeof v === 'number' ? { level: v, bass: v, mid: v, high: v } : v;
        this._manual = Object.assign({ active: true, level: 0, bass: 0, mid: 0, high: 0 }, o);
      }
      stopAudio() { if (this.audio) this.audio.disconnect(); }
    }
    root.customElements.define(tag, AiOrbElement);
  }

  return {
    STATES, DEFAULT_CONFIG,
    OrbRenderer, OrbInstance, OrbStateMachine, AudioReactor,
    simulateVoice, hexToRgb, registerOrb, defineElement, registry,
  };
}

export const Runtime = orbRuntimeFactory(globalThis);
