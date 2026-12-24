// Ref: blue glass sphere with a bright rim; inside, translucent ribbons of smoke fold and
// drift, their edges catching cyan and violet light.
export default {
  id: 'aqua',
  name: 'Aqua',
  description: 'Blue glass sphere with sheets of silk smoke folding inside.',
  category: 'glass',
  tags: ['glass', 'wisps'],
  defaults: { colorA: '#59d2ff', colorB: '#8a6cff', colorC: '#dff6ff', glow: 0.55, detail: 0.5 },
  labels: { detail: 'Ribbon count' },
  fit: 1.25,
  frag: /* glsl */ `
// silk smoke: thin folded sheets, summed front to back through the sphere
vec3 aqSmoke(vec2 q, float zm, float jit){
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
    s += mix(uColorA, uColorB, 0.5 + 0.5 * sin(w.z * 2.2 + w.y + t * 0.3)) * sheet * max(in3, 0.0);
  }
  return s * zm / 9.0;
}

vec4 orb(vec2 p){
  float r = length(p);
  float R = 0.44 + 0.04 * uBass;
  vec3 acc = vec3(0.0), hi = vec3(0.0);
  float bod = smoothstep(R + PX, R - PX, r);
  float rr = min(r / R, 0.999);
  if (bod > 0.0) {
    float z = sqrt(1.0 - rr * rr);
    vec3 n = vec3(p / R, z);
    // look through curved glass: the inside is magnified in the middle
    vec2 q = n.xy * (0.72 + 0.28 * rr * rr);
    float jit = hash31(vec3(gl_FragCoord.xy, 1.0));
    vec3 c = aqSmoke(q, z, jit) * (1.5 + 1.8 * uLevel);
    c += uColorB * 0.05 * z + uColorA * exp(-dot(q - vec2(0.1, -0.35), q - vec2(0.1, -0.35)) * 4.0) * 0.14;
    float fres = pow(rr, 6.0);
    c += uColorA * fres * (0.55 + 0.5 * uLevel);
    hi = uColorC * (pow(max(dot(n, normalize(vec3(-0.45, 0.62, 0.64))), 0.0), 60.0) * 0.75
       + smoothstep(0.86, 0.93, rr) * smoothstep(0.99, 0.94, rr) * pow(max(dot(normalize(p + 1e-5), normalize(vec2(0.5, -0.8))), 0.0), 4.0) * 0.5);
    acc = c * bod;
  }
  float d = abs(r - R);
  vec3 rim = uColorC * smoothstep(0.003 + PX, 0.0, d) * 0.8 + uColorA * exp(-d * (70.0 - 25.0 * uGlow)) * (0.4 + 0.7 * uLevel);
  vec4 col;
  if (uLight > 0.5) col = vec4(paleGlass(acc * 0.85 + rim * 0.5, uColorA) + hi * bod, 1.0) * bod;
  else { acc += rim + hi * bod; col = vec4(acc, max(bod * 0.8, clamp(lum(acc), 0.0, 1.0))); }
  col = addLight(col, uColorA * halo(r, R) * smoothstep(R - PX, R + 0.004, r) * (0.08 + 0.3 * uGlow + 0.5 * uLevel));
  col = addLight(col, uColorC * thinkArc(p, R + 0.04));
  col = addLight(col, uColorA * transRing(r, R));
  return col;
}`,
};
