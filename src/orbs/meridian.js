// Ported from neybarao/voice-orb ("Dots"). ~15k tiny dots laid along meridians, so the sphere
// reads as vertical strands; while thinking they fly into a rope-like ring. Two passes: a soft
// halo, then crisp dots. Dark: additive, the rim burns toward white. Light: drawn "over" the
// page with deeper colours, and the rim darkens instead (glow can't brighten white).
// Colours: Main = cool (bottom), Depth = warm (top), Light = rim highlight in dark.
import { NOISE_GLSL } from './glass.js';

const VERT = /* glsl */ `
#define aUV aP.xy
#define uTimeL uClock
#define uTimeT uClock
#define uRotL uRot
#define uSpinT uSpin
#define uFlowT uFlow
#define uFit orbFit()
const float uLoopP = 0.0;
// Dot size follows the orb's size on screen (the original used fixed pixels on a full window).
float dotScale(){ return min(uRes.x, uRes.y) * ORB_R * uScale / 372.0 * (0.5 + 1.25 * uDetail); }
#define uDpr dotScale()
float calmK(){ return uIdle * (1.0 - uThink) * 0.06 * (0.6 + 0.4 * sin(uClock * 0.9)); }
float lvLevel(){ return uLevel + calmK(); }
float lvBass(){ return uBass + 0.9 * calmK(); }
float lvMid(){ return uMid + 0.8 * calmK(); }
float lvHigh(){ return uHigh + 0.7 * calmK(); }
#define uLevel (lvLevel())
#define uBass (lvBass())
#define uMid (lvMid())
#define uHigh (lvHigh())
#define uGray uError
#define uIntroOn (uIntro < 0.999 ? 1.0 : 0.0)
#define uIntroT (uIntro * 1.4)
out vec3 vColor;
out float vAlpha;
${NOISE_GLSL}
vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); }
vec3 drift(vec3 v, float t, float P){
  if (P <= 0.0) return v * t;
  float a = 6.2831853 * t / P;
  vec3 e = normalize(cross(v, vec3(0.37, 0.81, 0.45))) * length(v);
  return (v * sin(a) + e * (1.0 - cos(a))) * (P / 6.2831853);
}
float wave(float f, float t, float ph, float P){
  if (P > 0.0) f = max(1.0, floor(f * P / 6.2831853 + 0.5)) * 6.2831853 / P;
  return sin(f * t + ph);
}
void main(){
  float theta = aUV.x * 6.2831853;
  float phi = aUV.y * 3.1415926;
  vec3 dir = vec3(sin(phi) * cos(theta), cos(phi), sin(phi) * sin(theta));
  float m = uMorph, listen = 1.0 - m;

  // ---- Listening: the sphere of meridian strands ----
  float topW = smoothstep(-0.2, 1.0, dir.y);
  float botW = smoothstep(0.2, -1.0, dir.y);
  float t = uTimeL;
  float c = cos(uRotL), s = sin(uRotL);
  vec3 nd = uLoopP > 0.0 ? vec3(c * dir.x + s * dir.z, dir.y, -s * dir.x + c * dir.z) : dir;
  float n1 = snoise(nd * 1.5 + drift(vec3(0.0, 0.22, 0.1), t, uLoopP));
  float n2 = snoise(nd * 4.2 + drift(vec3(0.5, 0.0, -0.35), t, uLoopP));
  float n3 = snoise(nd * 9.0 + drift(vec3(0.0, -0.9, 0.6), t, uLoopP));
  float amp = 0.035 + 0.16 * uLevel + 0.22 * uBass * botW + 0.10 * uMid;
  float fine = 0.012 + 0.10 * uHigh * (0.4 + topW);
  float r = 1.0 + amp * (0.65 * n1 + 0.35 * n2) + fine * n3 + 0.06 * uLevel;
  vec3 p = dir * r;
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  vec3 nrm = vec3(c * dir.x + s * dir.z, dir.y, -s * dir.x + c * dir.z);
  p = rotX(p, 0.28);
  nrm = rotX(nrm, 0.28);
  p += nrm * (uSpeak * 0.03 * uSpeakE);

  // ---- Thinking: the same dots wrap a ring facing the camera ----
  float tt = uTimeT;
  float al = 3.1415926 - 2.0 * phi + uFlowT;
  float th = theta + uSpinT * 0.3 + 0.16 * (phi - 1.5707963);
  float thw = uLoopP > 0.0 ? theta + uSpinT * 0.3 : theta;
  float rt = 0.22 * (1.0 + 0.14 * snoise(vec3(cos(thw) * 0.9, sin(thw) * 0.9, 0.0) + drift(vec3(0.0, 0.0, 0.25), tt, uLoopP)));
  vec3 tn = vec3(cos(al) * cos(th), cos(al) * sin(th), sin(al));
  vec3 tp = vec3(0.74 * cos(th), 0.74 * sin(th), 0.0) + rt * tn;
  float breath = (wave(1.7, tt, 0.0, uLoopP) + 0.6 * wave(2.93, tt, 1.3, uLoopP) + 0.35 * wave(0.71, tt, 2.1, uLoopP)) / 1.95;
  float wob = snoise(tp * 0.55 + drift(vec3(0.2, -0.15, 0.17), tt, uLoopP));
  tp *= 1.0 + 0.02 * breath + 0.04 * wob;
  tp = rotX(tp, 0.12);
  tn = rotX(tn, 0.12);

  // ---- Blend: dots fly from one layout to the other, scattering a little mid-way like a flock ----
  vec3 q = mix(p, tp, m);
  float sc = 0.22 * sin(3.1415926 * m);
  q += sc * vec3(snoise(dir * 1.7 + vec3(t * 0.3, 0.0, 0.0)),
                 snoise(dir * 1.7 + vec3(0.0, 17.0, t * 0.3)),
                 snoise(dir * 1.7 + vec3(31.0, t * 0.3, 0.0)));
  p = q;

  // ---- Opening: the orb starts small and spins up to its full size ----
  if (uIntroOn > 0.5) {
    float ik = clamp(uIntroT / 1.4, 0.0, 1.0);
    float ie = 1.0 - pow(1.0 - ik, 3.0);
    float turn = (1.0 - ie) * 7.0;
    float ic = cos(turn), is = sin(turn);
    p = vec3(ic * p.x + is * p.z, p.y, -is * p.x + ic * p.z) * mix(0.04, 1.0, ie);
  }

  float d = 3.6;
  gl_Position = shaken(vec4(p.x * uFit.x * d, p.y * uFit.y * d, 0.0, d - p.z));

  float rim = mix(1.0 - abs(nrm.z), 1.0 - abs(tn.z), m);
  rim *= 1.0 - 0.3 * sin(3.1415926 * m);
  float edge = pow(rim, 2.6);

  // Screen-fixed gradient: warm on top, cool at the bottom (deeper on a light page).
  vec3 warm = mix(uColorB, clamp(uColorB - vec3(0.11, 0.10, 0.06), 0.0, 1.0), uLight);
  vec3 cool = mix(uColorA, clamp(uColorA - vec3(0.14, 0.18, 0.12), 0.0, 1.0), uLight);
  vec3 col = mix(cool, warm, smoothstep(-0.85, 0.85, p.y + 0.75 * uHue));
  // Dark: the rim burns toward the light colour. Light: it deepens instead.
  vec3 hot = mix(uColorC, col * 0.62, uLight);
  col = mix(col, hot, pow(rim, 6.0) * (0.55 + 0.4 * uLevel));

  float a = (0.12 + 0.88 * edge + 0.2 * uLevel * edge) * mix(1.0, 0.7, m);
  a *= 1.0 + 0.35 * uSpeak * listen * uSpeakE;
  col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114)) * 1.15), uGray);
  vColor = col;
  vAlpha = uPass < 0.5 ? a : a * mix(0.07, 0.035, uLight) * (uGlow / 0.5);
  float ps = (uPass < 0.5 ? 2.3 : 8.0) * uDpr;
  gl_PointSize = max(ps, 1.0);
  vAlpha *= min(1.0, ps * ps); // sub-pixel dots: keep their coverage instead of growing them
}`;

const FRAG = /* glsl */ `
in vec3 vColor;
in float vAlpha;
out vec4 outColor;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = uPass < 0.5 ? smoothstep(1.0, 0.55, d) : pow(max(0.0, 1.0 - d), 2.0);
  float k = min(1.0, vAlpha * a);
  outColor = vec4(vColor * k, k); // premultiplied: additive in dark, "over" in light
}`;

export default {
  id: 'meridian',
  name: 'Dots',
  description: 'Sphere of tiny dots in meridian strands that fly into a rope-like ring while thinking. Glows in dark, inks in light.',
  category: 'particles',
  tags: ['particles', '3d', 'themed'],
  defaults: { colorA: '#4d8fff', colorB: '#ff5c33', colorC: '#fff0e6', glow: 0.5, detail: 0.4 },
  labels: { detail: 'Dot size' },
  fit: 1.2,
  geometry: {
    primitive: 'points',
    grids: [{ nu: 140, nv: 110, kind: 0, cells: true }],
    passes: [1, 0], // halo, then crisp dots
    blend: { dark: 'add', light: 'over' },
    vert: VERT,
    frag: FRAG,
  },
};
