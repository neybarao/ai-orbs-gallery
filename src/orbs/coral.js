// Ref: dense ball of jagged green crystal ridges, like moss or coral, slowly rolling;
// the ridges sharpen and grow while it speaks (raymarched).
export default {
  id: 'coral',
  name: 'Coral',
  description: 'Rolling ball of jagged crystal ridges that bristle when it speaks.',
  category: 'solid',
  tags: ['raymarch', '3d'],
  defaults: { colorA: '#5fc93a', colorB: '#04322b', colorC: '#f3ffb0', glow: 0.3, detail: 0.5 },
  labels: { detail: 'Ridge sharpness' },
  fit: 1.15,
  frag: /* glsl */ `
float crH(vec3 dir){
  float t = uTime * 0.25;
  float s = 0.0, a = 0.55, f = 2.2;
  float sharp = mix(1.5, 3.0, uDetail);
  for (int i = 0; i < 3; i++) {
    float n = noise3(dir * f + vec3(t, -t * 0.7, float(i) * 3.7));
    s += a * pow(1.0 - abs(2.0 * n - 1.0), sharp);
    f *= 2.15; a *= 0.5;
  }
  return s;
}
mat2 crA, crB;
float crMap(vec3 q, out float h){
  q.xz = crA * q.xz; q.yz = crB * q.yz;
  h = crH(normalize(q));
  return (length(q) - 0.3 - 0.035 * uBass - h * (0.15 + 0.2 * uLevel + 0.06 * uBass)) * 0.45;
}
vec4 orb(vec2 p){
  float t = uTime;
  float r = length(p);
  crA = rot(t * 0.22); crB = rot(0.3 + 0.2 * sin(t * 0.17));
  vec3 ro = vec3(0.0, 0.0, 3.0);
  vec3 rd = normalize(vec3(p, -3.0));
  vec4 col = vec4(0.0);
  float b = dot(ro, rd);
  float disc = b * b - (dot(ro, ro) - 0.6 * 0.6);
  if (disc > 0.0) {
    float tt = -b - sqrt(disc);
    float h = 0.0;
    bool hit = false;
    float md = 1e3, tm = tt;
    for (int i = 0; i < 90; i++) {
      float d = crMap(ro + rd * tt, h);
      if (d < md) { md = d; tm = tt; }
      if (d < 0.0008) { hit = true; break; }
      tt += max(d, 0.0015);
      if (tt > 3.7) break;
    }
    float cov = hit ? 1.0 : smoothstep(PX * 0.7, 0.0, md);
    if (cov > 0.0) {
      vec3 pos = ro + rd * (hit ? tt : tm);
      crMap(pos, h);
      const vec2 e = vec2(0.002, -0.002);
      float hh;
      vec3 n = normalize(e.xyy * crMap(pos + e.xyy, hh) + e.yyx * crMap(pos + e.yyx, hh) + e.yxy * crMap(pos + e.yxy, hh) + e.xxx * crMap(pos + e.xxx, hh));
      vec3 L = normalize(vec3(-0.5, 0.7, 0.6));
      float dif = max(dot(n, L), 0.0);
      // deep valleys, translucent tips: the ridges let light through
      float ao = smoothstep(0.12, 0.85, h);
      float sky = 0.5 + 0.5 * n.y;
      vec3 alb = mix(uColorB, uColorA, smoothstep(0.1, 0.65, ao));
      alb = mix(alb, uColorC, smoothstep(0.72, 1.05, h) * 0.75);
      vec3 c = alb * (0.18 + 0.3 * sky + 0.8 * dif) * (0.35 + 0.65 * ao);
      c += mix(uColorA, uColorC, 0.4) * pow(ao, 3.0) * (0.12 + 0.45 * uLevel);
      c += uColorC * pow(max(dot(reflect(rd, n), L), 0.0), 22.0) * 0.4 * ao;
      c += uColorA * pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * (0.1 + 0.25 * uGlow);
      col = vec4(min(c, vec3(1.0)), 1.0) * cov;
    }
  }
  col = addLight(col, uColorA * halo(r, 0.47) * smoothstep(0.43, 0.52, r) * (0.03 + 0.15 * uGlow + 0.55 * uLevel));
  col = addLight(col, uColorC * thinkArc(p, 0.56) * 0.8);
  col = addLight(col, uColorA * transRing(r, 0.5) * 0.7);
  return col;
}`,
};
