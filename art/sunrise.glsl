// Sunrise ships: dawn seen from orbit, and a rocket whose exhaust opens out
// high up and catches the sun before the ground does.
//@use noise
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float puff(vec2 p) { return 0.6 * (1.0 - abs(2.0 * cloud_at(p / 8.0).x - 1.0)) + 0.4 * (1.0 - abs(2.0 * cloud_at(p / 4.0 + 0.31).y - 1.0)); }
float shown() { return ss(0.0, 0.4, time) * ss(8.35, 7.6, time); }
// The part of the window the chat fills, left to right, 0 to 1. The prompt box
// sits in its middle, so where the two ends do not add up, a panel is open
// beside the chat, solid, and the scene keeps clear of it.
vec2 pane() { float l = composer.x + composer.z - 1.0; return l < -0.02 ? vec2(composer.x - 0.01, composer.z + 0.01) : vec2(max(l, 0.0), 1.0); }
float across(float k, float A) { vec2 p = pane(); return mix(p.x, p.y, k) * A; }
// Where the scene's main thing stands: beside the words if there is room, else behind them.
float spotX(float A) { float r = composer.z, room = pane().y - r; return A < 0.9 ? 0.5 * A : r > 0.3 && room > 0.12 ? min((r + 1.0) * 0.5, 0.9) * A : across(0.76, A); }
float sunX(float A) { return spotX(A); }
vec2 path(float u, float A) { vec2 a = vec2(across(0.085, A), 0.93), b = vec2(across(0.13, A), 0.26), e = vec2(across(0.60, A), -0.30); return mix(mix(a, b, u), mix(b, e, u), u); }
float flown() { return pow(clamp((time - 1.5) / 5.0, 0.0, 1.0), 1.45) * 1.04; }
float dawnAt() { return ss(0.4, 4.2, time); }
float sunUp() { return mix(-0.10, 0.115, ss(0.6, 5.6, time)); }
vec3 tone(vec3 c) { return pow(1.0 - exp(-max(c, 0.0) * 1.22), vec3(0.92)); }
vec4 around(vec2 c, vec2 r) { float A = size.x / size.y; return vec4((c.x - r.x) / A, 1.0 - c.y - r.y, (c.x + r.x) / A, 1.0 - c.y + r.y); }

//@picture { fps: 60 }
vec4 draw(vec2 uv) {
  float A = size.x / size.y, dawn = dawnAt(), Rp = 2.7, ex = sunX(A), sh = sunUp(), peek = ss(-0.03, 0.03, sh);
  vec2 p = vec2(uv.x * A, 1.0 - uv.y), pc = vec2(A * 0.5, 0.665 + Rp), sdir = normalize(vec2(ex - pc.x, -Rp)), sun = pc + sdir * (Rp + sh);
  float hgt = length(p - pc) - Rp, sr = length(p - sun), near = exp(-abs(p.x - sun.x) * 1.25);
  vec3 c = vec3(0.012, 0.006, 0.018);
  if (hgt > 0.0) {
    for (int k = 0; k < 2; k++) {
      vec2 g = p * (k == 0 ? 36.0 : 74.0) + 9.0, i = floor(g), f = fract(g) - 0.5;
      vec4 h = grain_at((i + 0.5) / 256.0), o = grain_at((i + vec2(91.5, 57.5)) / 256.0);
      c += vec3(1.0, 0.9, 0.88) * ss(0.10, 0.0, length(f - (o.xy - 0.5) * 0.7)) * step(0.86, h.x) * (0.25 + 0.75 * h.y) * (1.0 - dawn * 0.75) * ss(0.0, 0.12, hgt);
    }
    // layers of air
    float a = dawn * (0.16 + 1.25 * near), blue = (hgt - 0.034) / 0.010, cir = fbm(vec2(p.x * 2.6 - time * 0.015, hgt * 26.0));
    c += vec3(0.138, 0.0575, 0.391) * exp(-hgt * 4.6) * a + vec3(0.76, 0.095, 0.285) * exp(-hgt * 11.0) * a + vec3(1.875, 0.525, 0.125) * exp(-hgt * 27.0) * a + vec3(2.55, 1.725, 0.825) * exp(-hgt * 95.0) * a;
    c += vec3(0.055, 0.154, 0.341) * exp(-blue * blue) * a + vec3(0.715, 0.198, 0.132) * ss(0.52, 0.82, cir) * exp(-hgt * 9.0) * near * dawn;
  } else {
    // sea, cloud and cities below
    float dp = -hgt, z = 1.0 / (dp + 0.17), n = 0.0;
    vec2 g = vec2((p.x - A * 0.5) * z * 1.05, z * 1.5 + time * 0.03);
    n = fbm(g * 1.25);
    float m = puff(g * 2.1 + n * 1.6), m2 = puff((g + vec2(-0.10 * sign(p.x - sun.x), 0.16)) * 2.1 + n * 1.6), fine = ss(0.0, 0.11, dp);
    float ed = mix(0.55, clamp((m - m2) * 2.4 + 0.35, 0.0, 1.5), fine), cl = mix(0.55, ss(0.50, 0.78, m * 0.62 + n * 0.52), fine), md = mix(0.5, m, fine);
    float sl = dawn * exp(-abs(p.x - sun.x) * 1.15 - dp * 3.6) * (0.35 + 0.65 * peek), gx = (p.x - sun.x) / (0.045 + dp * 0.42);
    vec3 sea = mix(vec3(0.018, 0.010, 0.032), vec3(0.10, 0.028, 0.075), dawn) + vec3(1.785, 0.651, 0.21) * exp(-gx * gx - dp * 4.2) * (0.4 + 1.1 * fbm(vec2(p.x * 46.0, dp * 150.0 - time * 0.7))) * peek;
    vec3 cld = mix(vec3(0.050, 0.028, 0.070), vec3(0.20, 0.085, 0.15), dawn) * (0.5 + md) + vec3(2.125, 0.625, 0.25) * ed * sl + vec3(0.308, 0.062, 0.09) * sl;
    c = mix(sea, cld, cl * 0.94);
    vec2 cg = g * 17.0 + 40.0, ci = floor(cg);
    float city = step(0.80, grain_at((ci + 0.5) / 256.0).x) * ss(0.46, 0.0, length(fract(cg) - 0.5)) * ss(0.52, 0.72, fbm(g * 2.7 + 9.0));
    c += vec3(1.84, 1.09, 0.414) * city * (1.0 - cl) * (1.0 - dawn * 0.82) * ss(0.0, 0.05, dp) + vec3(1.65, 0.495, 0.154) * exp(-dp * 60.0) * dawn * near;
  }
  // the sun and its glare
  float fl = (time - 2.9) / 0.42, flare = peek * (1.0 + 1.5 * exp(-fl * fl));
  vec2 gd = p - pc - sdir * (Rp + max(sh, 0.004));
  float gr = length(gd), an = atan2(gd.y, gd.x), ray = pow(0.5 + 0.5 * sin(an * 9.0 + 1.0), 9.0) + 0.6 * pow(0.5 + 0.5 * sin(an * 14.0 + 2.3), 15.0);
  c += vec3(3.2, 2.2, 1.1) * ss(0.050, 0.036, sr) * ss(-0.004, 0.006, hgt);
  c += vec3(1.7, 0.95, 0.42) * (0.0026 / (gr * gr + 0.0045)) * flare + vec3(0.4, 0.12, 0.064) * exp(-gr * 2.6) * flare + vec3(1.125, 0.465, 0.225) * exp(-abs(gd.y) * 170.0 - abs(gd.x) * 2.1) * flare + vec3(0.42, 0.225, 0.108) * ray * exp(-gr * 6.5) * flare;
  // where the rocket lights, far below
  float g0 = length((p - path(0.0, A)) * vec2(1.0, 1.5));
  c += vec3(2.4, 1.05, 0.35) * exp(-g0 * 12.0) * ss(1.4, 1.75, time) * exp(-max(0.0, time - 1.8) * 1.1);
  return vec4(clamp(tone(c) + (h2(uv * size + 0.5) - 0.5) * 0.010, 0.0, 1.0), 1.0) * shown();
}

float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 0.000001), 0.0, 1.0)); }
// The trail: one curve, drawn in one box.
//@boxes trail { instances: 1, cover: 0.5, blend: 'add' }
vec4 trailBox(float n) {
  float A = size.x / size.y;
  vec2 a = path(0.0, A), b = path(flown(), A);
  return time < 1.5 ? vec4(0.0) : vec4(a.x / A - 0.06, 1.0 - a.y - 0.04, b.x / A + 0.06, min(1.0 - b.y + 0.06, 1.0));
}
vec4 trailInk(vec2 uv, float n) {
  float A = size.x / size.y, U = flown(), bd = 9.0, bu = 0.0;
  vec2 p = vec2(uv.x * A, 1.0 - uv.y), a = path(0.0, A);
  for (int i = 1; i <= 12; i++) {
    vec2 b = path(U * float(i) / 12.0, A), e = b - a;
    float k = clamp(dot(p - a, e) / max(dot(e, e), 0.000001), 0.0, 1.0), d = length(p - a - e * k);
    if (d < bd) { bd = d; bu = U * (float(i) - 1.0 + k) / 12.0; }
    a = b;
  }
  float age = U - bu, x = bd / ((0.0022 + age * 0.030) * (0.6 + 0.9 * fbm(vec2(bu * 26.0, bd * 60.0) + time * 0.25)));
  vec3 tc = mix(vec3(1.5, 0.55, 0.18), mix(vec3(1.5, 0.48, 0.34), vec3(0.92, 0.86, 1.15), ss(0.15, 0.5, bu)), ss(0.0, 0.16, age));
  return vec4(tone(tc * exp(-x * x) * ss(0.0, 0.02, bu) * (1.25 * exp(-age * 3.2) + 0.22)) * ss(8.0, 6.2, time) * shown(), 0.0);
}
vec2 heading(float U, float A) { return normalize(path(U + 0.01, A) - path(U - 0.01, A)); }
float spread() { return ss(0.30, 0.62, flown()) * (0.10 + 0.62 * ss(3.4, 6.4, time)); }
// The exhaust, wide open where the air is thin.
//@boxes plume { instances: 1, cover: 0.4, blend: 'add' }
vec4 plumeBox(float n) {
  float A = size.x / size.y, U = flown(), s = spread();
  vec2 d = heading(U, A);
  return s < 0.01 ? vec4(0.0) : around(path(U, A) - d * 0.68 * s, abs(d) * 0.68 * s + abs(d.yx) * 0.66 * s);
}
vec4 plumeInk(vec2 uv, float n) {
  float A = size.x / size.y, U = flown(), s = spread(), lit = ss(0.30, 0.62, U);
  vec2 d = heading(U, A), v = vec2(uv.x * A, 1.0 - uv.y) - path(U, A);
  float bb = max(-dot(v, d) / max(s, 0.01), 0.0), l = abs(dot(v, vec2(-d.y, d.x))), x = l / max(0.62 * pow(bb, 0.55) * s * (1.0 - 0.12 * bb), 0.001), e1 = (x - 0.94) / 0.085, e2 = (x - 0.55) / 0.10;
  float shell = exp(-e1 * e1) + exp(-e2 * e2) * 0.42, fill = ss(1.02, 0.2, x) * 0.34, rip = 0.76 + 0.20 * sin(bb * 30.0 - time * 5.0), wis = 0.55 + 0.8 * fbm(vec2(x * 3.0, bb * 5.0 - time * 1.4));
  vec3 c = mix(vec3(0.75, 0.88, 1.45), vec3(1.5, 0.50, 0.42), ss(0.1, 0.95, bb)) * (shell * wis + fill * rip) * exp(-bb * 1.9) * ss(1.35, 0.6, bb) * lit * 1.05;
  return vec4(tone(c) * step(0.0, -dot(v, d)) * shown(), 0.0);
}
//@boxes spot { instances: 1, cover: 0.05, blend: 'add' }
vec4 spotBox(float n) { float A = size.x / size.y; return time < 1.35 ? vec4(0.0) : around(path(flown(), A), vec2(0.17)); }
vec4 spotInk(vec2 uv, float n) {
  float A = size.x / size.y, g = length(vec2(uv.x * A, 1.0 - uv.y) - path(flown(), A));
  return vec4(tone(vec3(2.3, 1.9, 1.5) * (0.00022 / (g * g + 0.00005)) + vec3(0.55, 0.275, 0.11) * exp(-g * 17.0)) * ss(1.35, 1.6, time) * ss(0.17, 0.08, g) * shown(), 0.0);
}
