// Violet Ring: true 3D rings like a gyroscope. Each ring is a circle in space with its own
// spinning axis, seen in perspective; arcs behind the core dim and thin, arcs in front glow.
export default {
  id: 'violet',
  name: 'Violet Ring',
  description: 'Gyroscope of luminous rings tumbling in 3D around a dark core.',
  category: 'lines',
  tags: ['ring', 'glow', '3d'],
  defaults: { colorA: '#9b5cff', colorB: '#5a1fd1', colorC: '#f4ecff', glow: 0.7, detail: 0.5 },
  labels: { detail: 'Ring tilt' },
  fit: 1.1,
  ink: true, // light theme: the light is redrawn as ink
  frag: /* glsl */ `
mat3 violetEuler(float a, float b, float c){
  float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  mat3 ry = mat3(ca, 0.0, -sa, 0.0, 1.0, 0.0, sa, 0.0, ca);
  mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, cb, sb, 0.0, -sb, cb);
  mat3 rz = mat3(cc, sc, 0.0, -sc, cc, 0.0, 0.0, 0.0, 1.0);
  return rz * ry * rx;
}
// Glow of a 3D circle drawn as projected segments; max over segments keeps both the front and back
// arcs and their per-segment depth. The points come from a rotation recurrence (no trig per step).
// Returns (thin line, wide soft line).
vec2 violetTube(vec2 p, mat3 m, float R, float w, float wGlow, float glowK, float Rc){
  const int SEG = 36;
  const vec2 st = vec2(0.98480775, 0.17364818); // cos, sin of 2 PI / SEG
  vec2 best = vec2(0.0), cs = vec2(1.0, 0.0);
  vec3 X = m[0] * R, Y = m[1] * R, q = X;
  vec3 a = vec3(q.xy * 2.4 / (2.4 - q.z), q.z);
  float hid = smoothstep(Rc + 0.01, Rc - 0.01, length(p));
  for (int i = 0; i < SEG; i++) {
    cs = vec2(cs.x * st.x - cs.y * st.y, cs.x * st.y + cs.y * st.x);
    q = X * cs.x + Y * cs.y;
    vec3 b = vec3(q.xy * 2.4 / (2.4 - q.z), q.z);
    vec2 ab = b.xy - a.xy, pa = p - a.xy;
    float h = clamp(dot(pa, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    vec2 dv = pa - ab * h;
    float d2 = dot(dv, dv);
    if (d2 < 0.09) {
      float d = sqrt(d2), z = mix(a.z, b.z, h);
      float k = (2.4 - z) / 2.4;
      float vis = (0.3 + 0.7 * smoothstep(-R, R, z)) * (z < 0.0 ? 1.0 - 0.9 * hid : 1.0);
      best = max(best, vec2(exp(-d / w * k), exp(-d / wGlow * k)) * vis);
    }
    a = b;
  }
  return vec2(best.x + glowK * best.y, best.y);
}
vec4 orb(vec2 p){
  float t = uTime;
  float r = length(p);
  float Rc = 0.3 + 0.02 * uBass;           // dark core radius
  vec3 acc = vec3(0.0);
  float tiltK = 0.7 + 0.6 * uDetail + 0.3 * uLevel;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (i == 0) {
      float R = 0.42 + 0.025 * uBass;
      mat3 m = violetEuler(0.3 * sin(t * 0.5), 0.25 * sin(t * 0.37) + 0.15, 0.0);
      float w = 0.0045 + 0.006 * uLevel;
      vec2 v = violetTube(p, m, R, w, 0.035, 0.0, Rc);
      acc += uColorC * v.x * 1.25 + uColorA * v.y * 0.5;
    } else {
      float R = 0.45 + 0.035 * fi + 0.05 * uLevel * hash11(fi + 2.0);
      float roll = fi == 1.0 ? 0.5 : (fi == 2.0 ? -1.0 : 2.2);
      float tilt = (0.35 + 0.25 * fi) * tiltK;
      mat3 m = violetEuler(t * (0.55 + 0.2 * fi) + fi * 2.1, tilt + 0.2 * sin(t * 0.6 + fi), roll + 0.3 * sin(t * 0.21 + fi));
      vec3 c = mix(uColorA, uColorC, 0.15 + 0.15 * fi);
      float w = 0.012 + 0.012 * uLevel;
      acc += c * violetTube(p, m, R, w, 0.045, 0.25, Rc).x * (0.55 + 0.6 * uLevel);
    }
  }
  // dark core with a faint violet limb
  float core = smoothstep(Rc + PX, Rc - PX, r);
  float rr = min(r / Rc, 0.999);
  vec3 n = vec3(p / Rc, sqrt(1.0 - rr * rr));
  float swirl = 0.5 + 0.5 * sin(n.x * 3.0 + 2.0 * sin(n.y * 2.5 + t * 0.7) + t * 0.5);
  acc += mix(uColorB, uColorA, swirl) * core * (pow(rr, 4.0) * 0.7 + 0.14 * swirl + 0.5 * uLevel * (1.0 - rr));
  acc += uColorC * core * pow(max(dot(n, normalize(vec3(-0.45, 0.6, 0.66))), 0.0), 40.0) * 0.5;
  float aura = exp(-max(r - 0.42, 0.0) * (9.0 - 4.0 * uGlow)) * smoothstep(0.3, 0.45, r);
  acc += uColorB * aura * (0.12 + 0.2 * uGlow + 0.4 * uLevel);
  vec4 col = vec4(uColorB * 0.03 * core, core * 0.55);
  col = addLight(col, acc);
  col = addLight(col, uColorC * thinkArc(p, 0.42) * 1.3);
  col = addLight(col, uColorC * transRing(r, 0.42));
  return col;
}`,
};
