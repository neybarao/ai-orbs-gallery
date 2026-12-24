// Ported from neybarao/voice-orb ("Glass"). A translucent shell plus three silk ribbons drawn as
// triangle meshes. Listening = glass sphere with silk bands inside; Thinking = glass ring of three
// braided tubes. Dark theme: additive float scene + bloom. Light theme: a clear soap bubble with a
// coloured glow (different palette and rim), so the same orb reads on a white page.
// Colours: Main = left/blue, Depth = the violet seam, Light = right/red (defaults = the original).

const LOOP_GLSL = /* glsl */ `
const float uLoopP = 0.0, uLoopFT = 0.0;
vec3 drift(vec3 v, float t, float P){
  if (P <= 0.0) return v * t;
  float a = 6.2831853 * t / P;
  vec3 e = normalize(cross(v, vec3(0.37, 0.81, 0.45))) * length(v);
  return (v * sin(a) + e * (1.0 - cos(a))) * (P / 6.2831853);
}
float wave(float f, float t, float ph, float P){
  if (P > 0.0) f = max(1.0, floor(f * P / 6.2831853 + 0.5)) * 6.2831853 / P;
  return sin(f * t + ph);
}`;

// Idle without live audio: a calm breath (as the original demo), on top of the gallery's levels.
const LEVELS_GLSL = /* glsl */ `
float calmK(){ return uIdle * (1.0 - uThink) * 0.06 * (0.6 + 0.4 * sin(uClock * 0.9)); }
float lvLevel(){ return uLevel + calmK(); }
float lvBass(){ return uBass + 0.9 * calmK(); }
float lvHigh(){ return uHigh + 0.7 * calmK(); }
#define uLevel (lvLevel())
#define uBass (lvBass())
#define uHigh (lvHigh())
#define uGray uError
#define uIntroOn (uIntro < 0.999 ? 1.0 : 0.0)
#define uIntroT (uIntro * 1.4)
`;

export const NOISE_GLSL = /* glsl */ `
// 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT).
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const VERT = /* glsl */ `
#define uTimeL uClock
#define uTimeT uClock
#define uSpinL uSpin
#define uSpinT uSpin
#define uFlowL uFlow
#define uFlowT uFlow
#define uFit orbFit()
const float uBreak = 1.0; // broken ribbon edges
${LEVELS_GLSL}
out vec3 vN;
out vec2 vS;
out float vW, vK, vVis, vZ, vGapA, vGapB, vGapT;
${NOISE_GLSL}
const float PI = 3.1415926, TAU = 6.2831853;
const float RM = 0.74, RT = 0.22; // glass torus: major / minor radius
vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); }
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
vec3 rotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x - s*p.y, s*p.x + c*p.y, p.z); }
${LOOP_GLSL}

vec3 shellAt(vec2 q){
  float th = q.x * TAU, ph = clamp(q.y, 0.002, 0.998) * PI;
  vec3 sp = vec3(sin(ph) * cos(th), sin(ph) * sin(th), cos(ph));
  float al = PI - 2.0 * ph;
  float rad = RM + RT * cos(al);
  vec3 to = vec3(rad * cos(th), rad * sin(th), RT * sin(al));
  float mm = mix(uMorph, pow(uMorph, 4.0), 1.0 - sin(ph));
  return mix(sp, to, mm);
}

vec3 ribbonAt(vec2 q, float i){
  float s = q.x * TAU, w = q.y;
  float amp = 0.09 * (1.0 + 1.2 * uLevel);
  float lat = amp * sin(2.0 * s + i * 2.1 + uFlowL * 0.6) + w * 0.26;
  vec3 sp = vec3(cos(lat) * cos(s), sin(lat), cos(lat) * sin(s)) * 0.975;
  sp = rotZ(sp, i < 0.5 ? -0.45 : (i < 1.5 ? 0.32 : 0.05));
  sp = rotX(sp, 0.42 + 0.12 * i);
  sp = rotY(sp, uSpinL * 0.5 + i * 1.4);
  float a = w * PI;
  float rr = (0.15 + 0.01 * i) * (1.0 + 0.1 * snoise(vec3(cos(s) * 0.9, sin(s) * 0.9, i * 2.7) + drift(vec3(0.0, 0.0, 0.28), uTimeT, uLoopP)));
  float ph = i * 2.094 + s + uFlowT;
  float th = s + uSpinT * 0.3;
  float braid = 0.05 * (1.0 + 0.4 * snoise(vec3(cos(s) * 0.8, sin(s) * 0.8, i * 1.9) + drift(vec3(0.0, 0.0, -0.22), uTimeT, uLoopP)));
  float R = 0.74 + braid * cos(ph);
  float z = braid * sin(ph);
  vec3 to = vec3((R + rr * cos(a)) * cos(th), (R + rr * cos(a)) * sin(th), z + rr * sin(a));
  return mix(sp, to, uMorph);
}

vec3 introShape(vec3 p){
  if (uIntroOn < 0.5) return p;
  float k = clamp(uIntroT / 1.4, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - k, 3.0);
  p = rotY(p, (1.0 - e) * 7.0) * mix(0.04, 1.0, e);
  return rotZ(p, (1.0 - e) * 0.6);
}

vec3 place(vec2 q, float k){
  vec3 p = k < -0.5 ? shellAt(q) : ribbonAt(q, k);
  float t = uTimeL, listen = 1.0 - uMorph;
  float blob = 0.012 * listen + 0.2 * sin(PI * uMorph) + (0.05 * uLevel + 0.05 * uBass) * listen;
  float n1 = snoise(p * 0.7 + drift(vec3(0.0, 0.3, 0.2), t, uLoopP));
  float n2 = snoise(p * 2.6 + drift(vec3(0.5, 0.0, -0.3), t, uLoopP));
  p *= 1.0 + blob * n1 + 0.01 * uHigh * n2 * listen + 0.04 * uLevel * listen;
  p *= 1.0 + uSpeak * listen * 0.025 * uSpeakE;
  t = uTimeT;
  float breath = (wave(1.7, t, 0.0, uLoopP) + 0.6 * wave(2.93, t, 1.3, uLoopP) + 0.35 * wave(0.71, t, 2.1, uLoopP)) / 1.95;
  float wob = snoise(p * 0.55 + drift(vec3(0.2, -0.15, 0.17), t, uLoopP));
  p *= 1.0 + (0.02 * breath + 0.04 * wob) * uMorph;
  p = introShape(p);
  return rotX(p, mix(0.0, 0.12, uMorph));
}

void main(){
  vec2 q = aP.xy; float k = aP.z;
  vec3 p = place(q, k);
  vec2 e = k < -0.5 ? vec2(1.0 / 160.0, 1.0 / 80.0) : vec2(1.0 / 320.0, 0.08);
  vec3 pu = place(q + vec2(e.x, 0.0), k);
  vec3 pv = place(q + vec2(0.0, q.y > 0.5 ? -e.y : e.y), k);
  vN = cross(pu - p, pv - p);
  if (k < -0.5) {
    float band = 1.0 - smoothstep(0.0, 0.16, min(q.y, 1.0 - q.y));
    float keep = 1.0 - smoothstep(0.55, 0.85, uMorph);
    vec3 nFD = normalize(vN + 1e-9);
    nFD *= sign(dot(nFD, p) + 1e-6);
    vN = mix(nFD, normalize(p), band * keep);
  }
  vS = p.xy;
  vW = q.y;
  vK = k;
  float vis = k > 1.5 ? uMorph : 1.0;
  vVis = vis * (1.0 - 0.9 * sin(PI * uMorph));
  vZ = p.z;
  float sa = q.x * TAU;
  vec3 cp = vec3(cos(sa), sin(sa), k * 3.7) * 0.8;
  float ga = smoothstep(-0.6, 0.15, snoise(cp + vec3(0.0, 0.0, uFlowL * 0.25)));
  float gb = smoothstep(-0.6, 0.15, snoise(cp + vec3(5.3, 1.7, uFlowL * 0.25)));
  vGapA = mix(1.0, ga, uBreak);
  vGapB = mix(1.0, gb, uBreak);
  float gt = smoothstep(-0.25, 0.35, snoise(cp * 1.4 + vec3(cos(q.y * PI) * 1.2, 2.1, 0.0) + drift(vec3(0.0, 0.0, 0.25), uFlowT, uLoopFT)));
  vGapT = mix(1.0, gt, uBreak);
  float d = 3.6;
  gl_Position = shaken(vec4(p.x * uFit.x * d, p.y * uFit.y * d, 0.0, d - p.z));
}`;

const FRAG = /* glsl */ `
${LEVELS_GLSL}
in vec3 vN;
in vec2 vS;
in float vW, vK, vVis, vZ, vGapA, vGapB, vGapT;
out vec4 outColor;
vec3 cl01(vec3 c){ return clamp(c, 0.0, 1.0); }
vec3 grad(vec2 s){
  // Left half blue (cyan up top), right half red, violet only in the seam, pink along the bottom.
  float g = clamp(0.5 + 0.6 * dot(s, vec2(0.96, -0.28)) + 0.3 * uHue, 0.0, 1.0);
  vec3 c0 = cl01(uColorA + vec3(0.14, 0.32, 0.0)), c1 = uColorA, c2 = uColorB;
  vec3 c3 = uColorC, c4 = cl01(uColorC + vec3(0.0, 0.08, 0.02));
  vec3 c = g < 0.38 ? mix(c0, c1, g / 0.38)
         : g < 0.54 ? mix(c1, c2, (g - 0.38) / 0.16)
         : g < 0.70 ? mix(c2, c3, (g - 0.54) / 0.16)
         : mix(c3, c4, (g - 0.70) / 0.30);
  return mix(c, cl01(uColorC + vec3(0.0, 0.10, 0.54)), smoothstep(-0.55, -1.0, s.y) * 0.45);
}
// Light theme only: the soap-bubble palette (blue left, violet top, coral-orange right, magenta along the bottom).
vec3 gradL(vec2 s){
  float g = clamp(0.5 + 0.6 * dot(s, vec2(0.96, -0.28)) + 0.3 * uHue, 0.0, 1.0);
  vec3 c0 = cl01(uColorA + vec3(0.08, 0.24, 0.0)), c1 = cl01(uColorA + vec3(0.02, 0.08, 0.0));
  vec3 c2 = cl01(uColorB + vec3(0.01, 0.14, 0.12));
  vec3 c3 = cl01(uColorC + vec3(0.0, 0.16, 0.50)), c4 = cl01(uColorC + vec3(0.0, 0.22, 0.0));
  vec3 c = g < 0.36 ? mix(c0, c1, g / 0.36)
         : g < 0.52 ? mix(c1, c2, (g - 0.36) / 0.16)
         : g < 0.68 ? mix(c2, c3, (g - 0.52) / 0.16)
         : mix(c3, c4, (g - 0.68) / 0.32);
  c = mix(c, cl01(uColorB + vec3(0.07, 0.14, 0.12)), smoothstep(0.55, 1.0, s.y) * 0.35);
  return mix(c, cl01(uColorC + vec3(0.0, 0.02, 0.74)), smoothstep(-0.45, -1.0, s.y) * 0.7);
}
void main(){
  vec3 n = normalize(vN + 1e-7);
  float f = 1.0 - abs(n.z);
  vec3 c = grad(vS);
  c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114)) * 1.3), uGray);
  float a, wh = 0.0;
  if (vK < -0.5) {
    a = 0.07 + 0.55 * pow(f, 2.0) + 0.5 * pow(f, 4.0) + 2.4 * pow(f, 12.0);
    c *= mix(0.45, 1.0, smoothstep(0.0, 0.8, f));
    vec3 nf = n * sign(n.z + 1e-6);
    a += 0.5 * pow(max(0.0, dot(nf, normalize(vec3(-0.5, 0.6, 0.62)))), 36.0);
    a *= mix(1.0, 0.8, uMorph);
    wh = 0.35 * pow(f, 16.0);
  } else {
    float e = abs(vW);
    float band = 1.0 - smoothstep(0.7, 1.0, e);
    float hem = smoothstep(0.72, 0.95, e) * (1.0 - smoothstep(0.95, 1.0, e));
    float gap = vW > 0.0 ? vGapA : vGapB;
    float silk = band * (0.04 + 0.6 * pow(f, 2.6)) + hem * gap * (vW > 0.0 ? 1.6 : 0.35);
    float tube = 0.05 + 0.3 * pow(f, 1.8) * mix(0.6, 1.0, vGapT) + 1.1 * pow(f, 8.0) * vGapT;
    a = mix(silk, tube, uMorph) * vVis;
    float edgeLine = smoothstep(0.82, 0.97, e) * (1.0 - smoothstep(0.97, 1.0, e));
    float silkWh = edgeLine * gap * (vW > 0.0 ? 1.0 : 0.3) * (0.9 + 3.0 * pow(f, 2.0));
    float tubeWh = 1.2 * pow(f, 10.0) * vGapT;
    wh = mix(silkWh, tubeWh, uMorph) * vVis;
    float depth = mix(0.3, 1.0, smoothstep(-0.7, 0.3, vZ));
    a *= depth;
    wh *= depth * depth;
  }
  a *= 0.9 + 0.4 * uLevel * (1.0 - uMorph);
  a *= 1.0 + 0.3 * uSpeak * uSpeakE * (1.0 - uMorph);
  if (uLight > 0.5) {
    vec3 cl = gradL(vS);
    cl = mix(cl, vec3(dot(cl, vec3(0.299, 0.587, 0.114)) * 0.45), uGray);
    float al, wl;
    if (vK < -0.5) {
      al = 0.018 + 0.07 * pow(f, 2.0) + 0.12 * pow(f, 6.0) + 0.2 * pow(f, 16.0) + 1.5 * pow(f, 70.0);
      al *= mix(1.0, 0.85, uMorph);
      vec3 nf = n * sign(n.z + 1e-6);
      float glint = pow(max(0.0, dot(nf, normalize(vec3(-0.5, 0.6, 0.62)))), 28.0);
      float arc = smoothstep(0.80, 0.9, f) * (1.0 - smoothstep(0.9, 0.96, f));
      vec2 dir = normalize(vS + 1e-6);
      float side = max(smoothstep(0.0, 0.9, dot(dir, vec2(-0.7, 0.7))), 0.6 * smoothstep(0.2, 0.9, -dir.y));
      wl = (0.9 * glint + arc * (0.05 + 0.25 * side)) * mix(1.0, 0.6, uMorph);
    } else {
      al = a * mix(0.36, 0.62, uMorph); // the ring needs more pigment to hold on a white page
      wl = wh * 0.5;
    }
    al *= 1.0 + 0.5 * uGray;
    al *= 1.0 + 0.25 * uSpeak * uSpeakE * (1.0 - uMorph);
    vec4 o4 = vec4(cl * al + vec3(wl), al + 0.6 * wl);
    outColor = any(isnan(o4)) || any(isinf(o4)) ? vec4(0.0) : max(o4, 0.0);
  } else {
    float gain = mix(1.0, 1.8, uMorph * uMorph);
    outColor = vec4((c * a + mix(c, vec3(1.0), 0.8) * wh * (1.0 + 0.5 * uLevel)) * gain, a);
  }
}`;

export default {
  id: 'glass',
  name: 'Glass',
  description: 'Glass sphere with silk bands that braids into a ring of tubes while thinking. Bloom in dark, soap bubble in light.',
  category: 'glass',
  tags: ['glass', '3d', 'themed'],
  defaults: { colorA: '#1442ff', colorB: '#8c29e0', colorC: '#ff241f', glow: 0.6, detail: 0.5 },
  labels: { detail: 'Saturation' },
  fit: 1.2,
  geometry: {
    primitive: 'triangles',
    grids: [
      { nu: 112, nv: 56, kind: -1 },
      { nu: 192, nv: 14, kind: 0, signed: true },
      { nu: 192, nv: 14, kind: 1, signed: true },
      { nu: 192, nv: 14, kind: 2, signed: true },
    ],
    post: { dark: 'bloom', light: 'bubble' },
    vert: VERT,
    frag: FRAG,
  },
};
