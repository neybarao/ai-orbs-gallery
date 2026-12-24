// Ref: galaxy-like whirl of thin wiggly strands spiralling into a bright point; the arms
// turn slowly and fray at the edges.
export default {
  id: 'vortex',
  name: 'Vortex',
  description: 'Whirl of wiggly strands spiralling into a bright point.',
  category: 'lines',
  tags: ['lines', 'spiral'],
  defaults: { colorA: '#ececec', colorB: '#4d4d4d', colorC: '#ffffff', glow: 0.35, detail: 0.5 },
  labels: { detail: 'Strand count' },
  fit: 1.2,
  ink: true, // light theme: the light is redrawn as ink
  frag: /* glsl */ `
vec4 orb(vec2 p){
  float t = uTime;
  float r = length(p);
  float a = atan(p.y, p.x) / 6.2831853;
  float R = 0.56 + 0.04 * uBass + 0.03 * uLevel;
  float lr = log(r + 0.02);
  float N0 = floor(mix(7.0, 15.0, uDetail));
  vec3 acc = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    float N = N0 + fl * 4.0;
    float tw = 1.35 + 0.22 * fl;
    float w = noise3(vec3(p * (3.0 + 2.0 * fl), t * 0.35 + fl * 7.0)) - 0.5;
    float v = N * (a + lr * tw / 6.2831853) - t * (0.55 + 0.2 * fl) + w * (0.9 + 2.0 * uLevel);
    // analytic pixel footprint: no seam where the angle wraps, no shimmer near the eye
    float px = PX * (N / 6.2831853 * sqrt(1.0 + tw * tw) / max(r, 0.02) + 4.0);
    float id = mod(floor(v), N) + fl * 31.0;
    float wd = mix(0.04, 0.12, hash11(id * 1.7)) * smoothstep(R * 1.05, R * 0.35, r) * (1.0 + 0.5 * uLevel);
    float x = abs(fract(v) - 0.5);
    float line = smoothstep(wd + px, wd - px, x) * min(1.0, wd / px + 0.15);
    float soft = exp(-x * 9.0) * 0.12;
    // light pulses run down each strand towards the eye
    float run = 0.5 + 0.5 * sin(lr * 5.0 + id * 2.4 + t * 1.8);
    float b = mix(0.45, 1.15, run * run) * mix(0.55, 1.0, hash11(id + 1.7)) * (1.0 - 0.15 * fl);
    acc += mix(uColorB, mix(uColorA, uColorC, run * run * run), b) * (line + soft) * b;
  }
  acc *= smoothstep(R, R * 0.6, r) * smoothstep(0.015, 0.09, r) * (0.95 + 0.7 * uLevel);
  // the eye
  acc += uColorC * exp(-r * r * 1400.0) * (1.0 + 0.6 * uLevel) + uColorA * exp(-r * 16.0) * (0.12 + 0.25 * uGlow + 0.3 * uLevel);
  vec4 col = glow(acc);
  col = addLight(col, uColorC * thinkArc(p, R * 0.95));
  col = addLight(col, uColorC * transRing(r, R * 0.85) * 0.8);
  return col;
}`,
};
