// Ref: rose glass sphere with luminous wisps curling inside around a warm core, sitting on
// a faint field of dots that ripples behind it.
export default {
  id: 'rose',
  name: 'Rose Glass',
  description: 'Rose glass sphere with wisps curling around a warm core, over rippling dots.',
  category: 'glass',
  tags: ['glass', 'wisps'],
  defaults: { colorA: '#ff3d8e', colorB: '#ff9a5a', colorC: '#f2f0ff', glow: 0.55, detail: 0.5 },
  labels: { detail: 'Wisp count' },
  fit: 1.3,
  frag: /* glsl */ `
// silk smoke: thin folded sheets, summed front to back through the sphere
vec3 rsSmoke(vec2 q, float zm, float jit){
  float t = uTime;
  vec3 s = vec3(0.0);
  mat2 m = rot(t * 0.16);
  float k = mix(2.2, 4.6, uDetail);
  for (int i = 0; i < 18; i++) {
    vec3 w = vec3(q, ((float(i) + 0.25 + 0.5 * jit) / 9.0 - 1.0) * zm);
    float in3 = 1.0 - dot(w, w);
    w.xz = m * w.xz;
    w *= 1.5;
    w += 0.75 * sin(w.yzx * 1.9 + vec3(t * 0.5, t * 0.37, -t * 0.43) + uLevel * 1.5);
    w += 0.4 * sin(w.zxy * 3.3 + vec3(-t * 0.3, t * 0.61, t * 0.27));
    float f = sin((w.x + 0.55 * w.y) * k + t * 0.2);
    float sheet = (exp(-abs(f) * 7.0) * 1.5 + 0.08);
    s += mix(uColorA, uColorB, exp(-dot(w, w) * 0.7)) * sheet * max(in3, 0.0);
  }
  return s * zm / 9.0;
}

vec4 orb(vec2 p){
  float t = uTime;
  float r = length(p);
  float R = 0.42 + 0.04 * uBass;
  // dot field rippling behind
  vec2 g = p * 26.0;
  float wave = 0.5 + 0.5 * sin(r * 16.0 - t * 1.6);
  float dr = 0.1 + 0.2 * wave * (0.6 + 0.8 * uLevel);
  float px = PX * 26.0;
  vec3 dots = uColorA * smoothstep(dr + px, dr - px, length(fract(g) - 0.5)) * (0.12 + 0.4 * wave) * smoothstep(R + 0.02, R + 0.08, r) * smoothstep(0.76, 0.45, r);
  float bod = smoothstep(R + PX, R - PX, r);
  vec3 c = vec3(0.0), hi = vec3(0.0);
  float rr = min(r / R, 0.999);
  if (bod > 0.0) {
    float z = sqrt(1.0 - rr * rr);
    vec3 n = vec3(p / R, z);
    vec2 q = n.xy * (0.75 + 0.25 * rr * rr);
    c = rsSmoke(q, z, hash31(vec3(gl_FragCoord.xy, 1.0))) * (1.35 + 1.6 * uLevel);
    float core = exp(-dot(q - vec2(0.0, -0.12), q - vec2(0.0, -0.12)) * 7.0);
    c += uColorB * core * (0.55 + 1.1 * uLevel + 0.12 * sin(t * 1.3));
    c += uColorA * (0.1 * z + pow(rr, 4.0) * 0.75);
    hi = uColorC * (pow(max(dot(n, normalize(vec3(-0.45, 0.6, 0.66))), 0.0), 50.0) * 0.8
       + smoothstep(0.85, 0.93, rr) * smoothstep(0.99, 0.94, rr) * pow(max(dot(normalize(p + 1e-5), normalize(vec2(0.55, -0.8))), 0.0), 4.0) * 0.45);
  }
  vec3 rim = uColorC * exp(-abs(r - R) * 190.0) * 0.45;
  vec4 col;
  if (uLight > 0.5) col = vec4(paleGlass(c * 0.8, uColorA) + hi, 1.0) * bod;
  else col = vec4(c + hi + rim, 1.0) * bod;
  col = addLight(col, dots);
  col = addLight(col, uColorA * halo(r, R) * smoothstep(R - PX, R + 0.004, r) * (0.12 + 0.4 * uGlow + 0.5 * uLevel));
  col = addLight(col, uColorC * thinkArc(p, R + 0.05));
  col = addLight(col, uColorA * transRing(r, R));
  return col;
}`,
};
