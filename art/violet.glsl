// Ultraviolet ships: a ship whips round a black hole and is flung out as it fires.
// Light bends round the hole, and that never changes, so the bending is worked
// out once. Each frame only colors what each bent ray hits.
//@use noise
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float shown() { return ss(0.0, 0.5, time) * ss(8.35, 7.6, time); }
// The part of the window the chat fills, left to right, 0 to 1. The prompt box
// sits in its middle, so where the two ends do not add up, a panel is open
// beside the chat, solid, and the scene keeps clear of it.
vec2 pane() { float l = composer.x + composer.z - 1.0; return l < -0.02 ? vec2(composer.x - 0.01, composer.z + 0.01) : vec2(max(l, 0.0), 1.0); }
float across(float k, float A) { vec2 p = pane(); return mix(p.x, p.y, k) * A; }
// Where the scene's main thing stands: beside the words if there is room, else behind them.
float spotX(float A) { float r = composer.z, room = pane().y - r; return A < 0.9 ? 0.5 * A : r > 0.3 && room > 0.12 ? min((r + 1.0) * 0.5, 0.9) * A : across(0.76, A); }
vec2 hole() { return vec2(spotX(size.x / size.y), 0.40); }
vec2 lean(vec2 q) { return vec2(0.965 * q.x - 0.26 * q.y, 0.26 * q.x + 0.965 * q.y); }
// Follows one ray past the hole. Keeps where it first (or next) meets the disk,
// how it leaves, and whether it falls in.
vec4 bend(vec2 uv, float which) {
  float A = size.x / size.y;
  vec2 k = lean(vec2(uv.x * A, 1.0 - uv.y) - hole()) * 2.05;
  vec3 x = vec3(0.0, 2.05, -11.8), v = normalize(vec3(k.x, -0.17116 - k.y * 0.98524, 0.98524 - k.y * 0.17116));
  vec3 L = vec3(x.y * v.z - x.z * v.y, x.z * v.x - x.x * v.z, x.x * v.y - x.y * v.x);
  float hh = dot(L, L), hits = 0.0, fell = 0.0, out1 = 0.0;
  vec2 hit = vec2(0.0), other = vec2(0.0);
  for (int i = 0; i < 64; i++) {
    float r2 = dot(x, x), r = sqrt(r2);
    if (r < 1.02) { fell = 1.0; }
    if (r > 15.0 && dot(x, v) > 0.0) { out1 = 1.0; }
    if (fell < 0.5 && out1 < 0.5) {
      float dt1 = clamp((r - 0.55) * 0.24, 0.09, 2.2);
      v -= 1.5 * hh * x / (r2 * r2 * r) * dt1;
      vec3 n = x + v * dt1;
      if (n.y * x.y < 0.0) {
        vec3 h = mix(x, n, x.y / (x.y - n.y));
        float d = length(h.xz);
        if (d > 2.6 && d < 14.0) { hits += 1.0; if (hits < 1.5) { hit = h.xz; } else if (hits < 2.5) { other = h.xz; } }
      }
      x = n;
    }
  }
  v = normalize(v);
  float ahead = dot(v, vec3(0.0, -0.17116, 0.98524));
  vec2 away = ahead > 0.04 ? vec2(v.x, v.y * 0.98524 + v.z * 0.17116) / ahead : v.xz * 3.0 + 20.0;
  return which < 0.5 ? vec4(hit, other) : vec4(away, fell, 1.0);
}
//@buffer disk { float: 16, once: true, filter: 'nearest' }
vec4 fillDisk(vec2 uv) { return bend(uv, 0.0); }
//@buffer rays { float: 16, once: true, filter: 'nearest' }
vec4 fillRays(vec2 uv) { return bend(uv, 1.0); }

// The glowing disk where a ray meets it: color, and how solid.
vec4 glow(vec2 h) {
  float d = length(h);
  if (d < 2.7) { return vec4(0.0); }
  float turn1 = atan2(h.y, h.x) + time * 5.2 / (d * sqrt(d)) + 2.0;
  vec2 u = vec2(cos(turn1), sin(turn1));
  float n = 0.62 * fbm(u * d * 0.62 + d * 1.1 + 24.0) + 0.38 * fbm(vec2(d * 2.2 + 8.0, 8.0 + 2.5 * u.x)) + 0.10 * u.y * (ns(u * d * 3.0 + 60.0) - 0.5);
  float hot = pow(3.2 / d, 1.55), dop = 1.0 - 0.62 * (h.x / d) * sqrt(3.0 / d), den = ss(2.7, 3.3, d) * ss(13.5, 5.0, d) * ss(0.28, 0.80, n);
  vec3 c = mix(vec3(0.30, 0.045, 0.85), vec3(0.95, 0.38, 1.35), ss(0.12, 0.45, hot));
  c = mix(c, vec3(1.5, 1.35, 1.75), ss(0.45, 0.95, hot));
  c = mix(c, vec3(0.55, 1.5, 0.18), 0.30 * ss(0.62, 0.80, n) * ss(0.75, 0.30, hot));
  return vec4(c * (0.35 + 2.7 * hot) * dop * dop * 1.35, den);
}
vec2 ship(float a) {
  float u = clamp((a - 1.2) / 2.7, 0.0, 1.0), th = 3.35 + u * u * 11.4, r = mix(1.75, 0.235, pow(u, 0.62));
  vec2 q = vec2(cos(th), sin(th) * 0.36) * r;
  q = vec2(0.965 * q.x + 0.26 * q.y, -0.26 * q.x + 0.965 * q.y);
  float v = max(a - 3.9, 0.0);
  return q + vec2(-1.25, -0.42) * (v * 0.35 + v * v * 2.4);
}
float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 0.000001), 0.0, 1.0)); }
vec3 tone(vec3 c) { return pow(1.0 - exp(-max(c, 0.0) * 1.3), vec3(0.9)); }

//@picture { fps: 60 }
vec4 draw(vec2 uv) {
  float A = size.x / size.y, on = ss(0.35, 1.9, time) * ss(7.6, 6.4, time), since = time - 3.92;
  vec2 q = vec2(uv.x * A, 1.0 - uv.y) - hole();
  float r0 = length(q);
  vec4 hits = disk_at(uv), ray = rays_at(uv), a = glow(hits.xy), b = glow(hits.zw);
  // what is behind: stars and a violet haze, seen along the bent ray
  vec3 c = vec3(0.0);
  if (ray.z < 0.5) {
    vec2 u = ray.xy;
    for (int k = 0; k < 2; k++) {
      vec2 g = u * (k == 0 ? 17.0 : 35.0) + 100.0, i = floor(g), f = fract(g) - 0.5;
      vec4 h = grain_at((i + 0.5) / 256.0), o = grain_at((i + vec2(91.5, 57.5)) / 256.0);
      c += mix(vec3(0.75, 0.7, 1.0), vec3(1.0, 0.95, 0.9), h.y) * ss(0.11, 0.0, length(f - (o.xy - 0.5) * 0.7)) * step(0.84, h.x) * (0.3 + 0.9 * o.x);
    }
    float n = fbm(u * vec2(0.62, 0.70) + 11.0), m = fbm(u * 1.4 + n * 2.0 + 30.0);
    c += mix(vec3(0.030, 0.012, 0.075), vec3(0.22, 0.05, 0.36), ss(0.35, 0.80, n)) * (0.35 + m) * 0.75 + vec3(0.02, 0.05, 0.22) * ss(0.5, 0.8, m) * 0.5;
  }
  float bs = b.a * on, as = a.a * on;
  c = c * (1.0 - bs * 0.72) + b.rgb * bs;
  c = c * (1.0 - as * 0.72) + a.rgb * as;
  c += vec3(0.42, 0.14, 0.85) * on * 0.16 * exp(-r0 * 3.0);
  // the wave it sends out as the ship leaves
  if (since > 0.0) {
    float z = r0 - since * 1.15;
    c += vec3(0.75, 0.6, 1.4) * exp(-z * z * 2600.0) * exp(-since * 2.0) * 0.9 + vec3(0.5, 0.9, 0.2) * exp(min(z, 0.0) * 16.0) * step(z, 0.0) * exp(-since * 2.4) * 0.28;
  }
  return vec4(tone(c), 1.0) * shown();
}
vec4 around(vec2 c, vec2 r) { float A = size.x / size.y; return vec4((c.x - r.x) / A, 1.0 - c.y - r.y, (c.x + r.x) / A, 1.0 - c.y + r.y); }
//@boxes beams { instances: 1, cover: 0.5, blend: 'add' }
vec4 beamBox(float n) { return time < 3.8 || time > 6.2 ? vec4(0.0) : around(hole(), vec2(0.40, 1.1)); }
vec4 beamInk(vec2 uv, float n) {
  vec2 q = lean(vec2(uv.x * size.x / size.y, 1.0 - uv.y) - hole());
  float jet = ss(3.86, 4.02, time) * ss(6.1, 4.6, time), ja = abs(q.y), jx = abs(q.x), reach = ss(3.86, 4.25, time) * 2.4, w = 0.007 + ja * 0.035, n1 = fbm(vec2(jx / w * 0.6 + 9.0, 40.0 + ja * 5.0 - time * 5.0));
  float tip = ss(reach, reach - 0.3, ja) * ss(0.045, 0.10, ja), x = jx / w;
  vec3 c = vec3(1.0, 1.75, 0.45) * exp(-x * sqrt(x)) * (0.9 + 0.5 * n1) * tip * jet * 1.5 * exp(-ja) + vec3(2.0) * exp(-x * x * 8.6) * jet * tip * exp(-ja * 0.9);
  c += vec3(0.45, 0.75, 0.18) * jet * exp(-jx * 13.0 - ja * 2.2) * 0.45 * ss(0.36, 0.2, jx);
  return vec4(tone(c) * shown(), 0.0);
}
//@boxes trail { instances: 20, cover: 0.6, blend: 'add' }
vec4 trailBox(float n) {
  vec2 a = ship(max(1.2, time - (n - 1.0) / 32.0 - 0.01)), b = ship(max(1.2, time - n / 32.0 - 0.01));
  return time < 1.25 || time > 5.4 ? vec4(0.0) : around(hole() + (n < 0.5 ? ship(time) : (a + b) * 0.5), n < 0.5 ? vec2(0.16) : abs(a - b) * 0.5 + 0.022);
}
vec4 trailInk(vec2 uv, float n) {
  vec2 p = vec2(uv.x * size.x / size.y, 1.0 - uv.y) - hole(), s = ship(time);
  float al = ss(1.2, 1.5, time) * ss(5.4, 5.0, time), u = clamp((time - 1.2) / 2.7, 0.0, 1.0), far = step(sin(3.35 + u * u * 11.4), 0.0) * step(length(s), 0.30) * step(time, 3.9);
  vec3 c = vec3(0.0);
  if (n < 0.5) {
    float g = length(p - s);
    c = (vec3(1.7, 2.1, 1.1) * (0.00022 / (g * g + 0.00006)) + vec3(0.5, 1.0, 0.2) * exp(-g * 22.0) * 0.5) * (1.0 - far * 0.8) * ss(0.16, 0.06, g);
  } else {
    float d = line(p, ship(max(1.2, time - (n - 1.0) / 32.0 - 0.01)), ship(max(1.2, time - n / 32.0 - 0.01))), f = 1.0 - n / 20.0;
    c = vec3(0.75, 1.6, 0.22) * (ss(0.0042 * f + 0.0010, 0.0, d) * 0.8 + 0.05 * ss(0.022, 0.0, d)) * f * (1.0 - far * 0.85);
  }
  return vec4(tone(c) * al * shown(), 0.0);
}
