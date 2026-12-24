// Compact knot of glossy blobs squeezed together, separated by deep thin creases. They slide over
// each other while the knot tumbles, their skin mirroring a small coloured studio.
export default {
  id: 'cluster',
  name: 'Cluster',
  description: 'Tight knot of glossy blobs sliding over each other, mirroring studio lights.',
  category: 'solid',
  tags: ['raymarch', 'dark'],
  defaults: { colorA: '#2fe0cf', colorB: '#ff5f8f', colorC: '#eeeeee', glow: 0.3, detail: 0.5 },
  labels: { detail: 'Blob count' },
  fit: 1.1,
  frag: /* glsl */ `
float clK;
mat2 clRa, clRb;
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
vec4 clB[16]; // blob direction + size, set up once per pixel instead of at every step
float clRad[16];
int clN;
void clSetup(){
  float t = uTime;
  clN = int(mix(9.0, 14.0, uDetail));
  for (int i = 0; i < 16; i++) {
    if (i >= clN) break;
    float fi = float(i);
    // fibonacci directions, each drifting slowly on its own axis
    float u = 1.0 - (fi + 0.5) / float(clN) * 2.0;
    float ph = fi * 2.39996;
    float rr = sqrt(1.0 - u * u);
    vec3 dir = vec3(rr * cos(ph), u, rr * sin(ph));
    dir.xz = rot(0.5 * sin(t * (0.35 + 0.2 * hash11(fi)) + fi)) * dir.xz;
    dir.xy = rot(0.4 * sin(t * (0.3 + 0.2 * hash11(fi + 3.0)) + fi * 1.7)) * dir.xy;
    clRad[i] = 0.21 + 0.03 * sin(t * 0.9 + fi * 2.3) + 0.11 * uLevel * hash11(fi + 9.0);
    clB[i] = vec4(dir, mix(0.18, 0.23, hash11(fi * 5.1)) * (1.0 + 0.22 * uBass));
  }
}
float clMap(vec3 q){
  float d = length(q * vec3(1.0, 1.08, 1.0)) - 0.27;
  for (int i = 0; i < 16; i++) {
    if (i >= clN) break;
    vec3 dir = clB[i].xyz;
    vec3 o = q - dir * clRad[i];
    // squashed along the radial axis so blobs press into each other
    d = smin(d, length(o - dir * dot(o, dir) * 0.25) - clB[i].w, clK);
  }
  return d;
}
// studio around the knot: dark floor, a coloured horizon and two soft boxes overhead
vec3 clEnv(vec3 rd){
  float y = rd.y;
  float az = atan(rd.x, rd.z);
  vec3 sky = uColorA * mix(0.03, 0.42, smoothstep(-0.7, 0.9, y));
  sky += mix(uColorB, uColorA, 0.5 + 0.5 * sin(az * 1.5 + 0.8)) * exp(-pow((y + 0.12) * 4.2, 2.0)) * 0.7;
  float box = smoothstep(0.35, 0.5, y) * smoothstep(0.93, 0.8, y);
  sky += uColorC * box * (0.25 + 0.75 * smoothstep(-0.25, 0.35, sin(az * 2.0 - 0.6))) * 1.1;
  return sky;
}
vec4 orb(vec2 p){
  float t = uTime;
  float r = length(p);
  clK = 0.018 + 0.015 * uLevel;
  clRa = rot(t * 0.35);
  clRb = rot(t * 0.22 + 0.5);
  vec3 ro = vec3(0.0, 0.0, 3.0);
  vec3 rd = normalize(vec3(p, -3.0));
  vec4 col = vec4(0.0);
  float b = dot(ro, rd);
  float disc = b * b - (dot(ro, ro) - 0.62 * 0.62);
  if (disc > 0.0) {
    clSetup();
    float tt = -b - sqrt(disc);
    bool hit = false;
    float md = 1e3, tm = tt;
    vec3 q;
    for (int i = 0; i < 48; i++) {
      q = ro + rd * tt;
      q.xz = clRa * q.xz; q.yz = clRb * q.yz;
      float d = clMap(q);
      if (d < md) { md = d; tm = tt; }
      if (d < 0.0008) { hit = true; break; }
      tt += d * 0.85;
      if (tt > 3.7) break;
    }
    float cov = hit ? 1.0 : smoothstep(PX * 1.4, 0.0, md); // soft silhouette
    if (cov > 0.0) {
      if (!hit) { q = ro + rd * tm; q.xz = clRa * q.xz; q.yz = clRb * q.yz; }
      const vec2 e = vec2(0.0012, -0.0012);
      vec3 nq = normalize(e.xyy * clMap(q + e.xyy) + e.yyx * clMap(q + e.yyx) + e.yxy * clMap(q + e.yxy) + e.xxx * clMap(q + e.xxx));
      vec3 n = nq;
      n.yz = transpose(clRb) * n.yz; n.xz = transpose(clRa) * n.xz;
      vec3 rf = reflect(rd, n);
      float fres = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
      // deep creases
      float ao = clamp(clMap(q + nq * 0.03) / 0.03, 0.0, 1.0);
      ao *= clamp(clMap(q + nq * 0.08) / 0.08, 0.0, 1.0) * 0.5 + 0.5;
      float dif = 0.5 + 0.5 * dot(n, normalize(vec3(-0.35, 0.75, 0.55)));
      vec3 c = uColorA * 0.22 * dif * dif + clEnv(rf) * mix(0.62, 1.15, fres);
      // thin-film sheen where the skin turns away
      float g = pow(1.0 - max(dot(n, -rd), 0.0), 2.0);
      c += mix(uColorB, uColorC, 0.5 + 0.5 * cos(6.2831 * (g * 1.4 + n.x * 0.3))) * g * 0.45;
      c *= 0.18 + 0.82 * ao;
      c += uColorC * pow(max(dot(rf, normalize(vec3(-0.3, 0.85, 0.4))), 0.0), 80.0) * 0.8 * ao;
      col = vec4(min(c, vec3(1.0)), 1.0) * cov;
    }
  }
  col = addLight(col, uColorC * halo(r, 0.44) * smoothstep(0.4, 0.52, r) * (0.02 + 0.08 * uGlow + 0.35 * uLevel));
  col = addLight(col, uColorA * thinkArc(p, 0.54) * 0.9);
  col = addLight(col, uColorC * transRing(r, 0.48) * 0.6);
  return col;
}`,
};
