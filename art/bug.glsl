// A bug: something blows up where the work was. A planet (0, Career Atlas), a
// star (1, Ultraviolet) or a strike on the horizon (2, Sunrise). It is see
// through, so the background of the skin stays under it.
//@use noise
//@values { kind: [0, 2], x: [0, 1000], y: [0, 586], wide: [1, 100] }
float ss(float a, float b, float v) { return smoothstep(a, b, v); }
float puff(vec2 p) { return 0.6 * (1.0 - abs(2.0 * cloud_at(p / 8.0).x - 1.0)) + 0.4 * (1.0 - abs(2.0 * cloud_at(p / 4.0 + 0.31).y - 1.0)); }
vec3 burn(float h) {
  float v = clamp(h, 0.0, 1.6);
  vec3 c = mix(vec3(0.10, 0.008, 0.004), vec3(0.85, 0.13, 0.02), ss(0.0, 0.38, v));
  c = mix(c, vec3(1.5, 0.55, 0.09), ss(0.3, 0.68, v));
  c = mix(c, vec3(1.9, 1.25, 0.5), ss(0.62, 0.95, v));
  return mix(c, vec3(2.3, 2.2, 2.1), ss(0.95, 1.35, v));
}
// The background picture is 1000 by 586 and covers the window from the bottom
// middle; the map slides to stay in view (FIT in hooks/scene.ts: keep the two the same).
float unit() { return max(size.x / 1000.0, size.y / 586.0) / size.y; }
vec2 place() {
  float A = size.x / size.y, a = clamp(floor(A * 20.0) / 20.0, 0.4, 2.8), side = max(0.0, 500.0 - 293.0 * a), top = kind > 1.5 ? 0.0 : 0.5 * max(0.0, 586.0 - 1000.0 / a);
  return vec2(A * 0.5 + (x - 500.0 + side) * unit(), 1.0 + (y + top - 586.0) * unit());
}
float since() { return time - (kind > 1.5 ? 0.5 : 0.0); }

//@picture { fps: 60 }
vec4 draw(vec2 uv) {
  float t = since(), R = wide * unit();
  vec2 p = vec2(uv.x * size.x / size.y, 1.0 - uv.y), b = place(), q = p - b;
  vec3 c = vec3(0.0);
  float al = 0.0;
  if (t < 0.0) {
    // on its way down
    vec2 k = vec2(0.34, -1.05), a = b + k * (-t / 0.5), d = p - a;
    float u = clamp(dot(d, k) / dot(k, k) / 0.55, 0.0, 1.0), sd = length(d - k * 0.55 * u), g = length(d), f = 1.0 - clamp(g / 0.6, 0.0, 1.0);
    c = vec3(2.34, 1.1, 0.39) * exp(-sd * 150.0 / (0.4 + f * 0.6)) * f + vec3(2.2, 1.9, 1.4) * (0.00035 / (g * g + 0.0001)) + vec3(0.7, 0.245, 0.07) * exp(-g * 9.0) + vec3(0.35, 0.14, 0.042) * exp(-sd * 26.0) * f;
    c = c * step(p.y, b.y + 0.02);
  } else {
    float r = length(q) / R, an = atan2(q.y, q.x), gr = 1.0 - exp(-t * 6.0), rad = 3.1 * gr + 0.5 * t;
    if (r < rad * 1.9 + 0.5) {
      float n = puff(q / R * 1.15 / (0.45 + gr) + vec2(20.0, 20.0 + t * 0.5)), m = fbm(q / R * 2.6 / (0.5 + gr) - t * 0.7 + n + 30.0);
      float body = ss(1.0, 0.35, r / rad + (0.62 - n) * 1.05) * ss(1.5, 0.55, t), heat = 1.5 * exp(-t * 1.9) * (1.25 - r / rad * 0.75) + (m - 0.5) * 0.9 * exp(-t);
      c = mix(vec3(0.10, 0.085, 0.10) * (0.6 + n), burn(heat), ss(0.12, 0.5, heat)) * body;
      al = body;
    }
    c += vec3(2.4, 2.0, 1.5) * exp(-r * r * 0.35 - t * 9.0) * ss(0.0, 0.05, t) + vec3(0.7, 0.252, 0.084) * exp(-r * 0.42 - t * 3.0);
    vec2 e = kind > 1.5 ? q * vec2(1.0, 13.0) : vec2(0.94 * q.x - 0.34 * q.y, (0.34 * q.x + 0.94 * q.y) * 4.2);
    float er = length(e) / R, rr = 13.0 * (1.0 - exp(-t * 2.1)), w = 0.16 + t * 0.5, z = (er - rr) / w;
    float ring = (exp(-z * z) + 0.45 * exp(-max(0.0, rr - er) * 1.1) * step(er, rr)) * (0.55 + 0.75 * fbm(vec2(an * 5.0 + 40.0, er * 0.8 - t + 20.0))) * exp(-t * 2.1) * ss(0.0, 0.05, t);
    c += mix(vec3(1.75, 0.625, 0.2), vec3(1.875, 1.625, 1.25), exp(-z * z * 2.56)) * ring;
    if (kind > 0.5 && kind < 1.5) { c = c.bgr * vec3(0.95, 0.75, 1.1) + vec3(0.28, 0.02, 0.30) * c.r + vec3(0.495, 0.855, 0.045) * ring; }
    if (kind > 1.5) { float gd = ss(0.012, -0.012, p.y - b.y - 0.008); c *= mix(0.28, 1.0, gd); al *= gd; }
  }
  c = 1.0 - exp(-max(c, 0.0) * 1.35);
  return vec4(c, clamp(max(al, max(c.r, max(c.g, c.b))), 0.0, 1.0)) * ss(2.6, 1.9, t);
}
// Pieces thrown out, each in its own box: where it is, and which way it goes.
vec4 bit(float n) {
  float t = max(since(), 0.0), a = h1(n + 0.3) * 6.283, v = 3.0 + 9.0 * h1(n + 9.0), d = v * (1.0 - exp(-t * 2.6));
  return vec4(cos(a), sin(a), d, (0.25 + v * 0.16) * exp(-t * 2.2) + 0.03);
}
//@boxes bits { instances: 44, cover: 0.12, blend: 'add' }
vec4 bitBox(float n) {
  vec4 k = bit(n);
  float t = since(), R = wide * unit(), A = size.x / size.y;
  vec2 c = place() + (k.xy * (k.z - k.w * 0.5) + vec2(0.0, t * t * 0.9)) * R, r = (abs(k.xy) * k.w * 0.5 + 0.12) * R;
  return t < 0.0 || t > 1.4 ? vec4(0.0) : vec4((c.x - r.x) / A, 1.0 - c.y - r.y, (c.x + r.x) / A, 1.0 - c.y + r.y);
}
vec4 bitInk(vec2 uv, float n) {
  vec4 k = bit(n);
  float t = since(), R = wide * unit();
  vec2 b = place(), p = vec2(uv.x * size.x / size.y, 1.0 - uv.y), z = (p - b) / R - vec2(0.0, t * t * 0.9);
  float along = dot(z, k.xy), off = abs(dot(z, vec2(-k.y, k.x))), s = ss(0.075, 0.0, off) * ss(k.z - k.w, k.z, along) * step(along, k.z) * ss(1.35, 0.3, t) * (1.0 - 0.5 * h1(n + 4.0)) * (kind > 1.5 ? step(p.y, b.y + 0.012) : 1.0);
  vec3 c = kind > 0.5 && kind < 1.5 ? vec3(1.1, 1.3, 1.9) : vec3(1.9, 0.95, 0.35);
  return vec4(1.0 - exp(-c * s * 1.35), 0.0);
}
