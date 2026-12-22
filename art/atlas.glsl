// Career Atlas ships: a rocket leaves the pad at night, climbs through the
// clouds, then turns over in one long arc and becomes the last star of the map.
//@use noise
float h3(vec3 c) { return h2(c.xy + vec2(c.z * 37.0 + 0.5, c.z * 17.0 + 0.5)); }
float cube(vec3 p, float k) {
  vec3 q = p * k, c = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  vec3 a = mod(c, k), b = mod(c + 1.0, k);
  float lo = mix(mix(h3(a), h3(vec3(b.x, a.y, a.z)), f.x), mix(h3(vec3(a.x, b.y, a.z)), h3(vec3(b.x, b.y, a.z)), f.x), f.y);
  float hi = mix(mix(h3(vec3(a.x, a.y, b.z)), h3(vec3(b.x, a.y, b.z)), f.x), mix(h3(vec3(a.x, b.y, b.z)), h3(b), f.x), f.y);
  return mix(lo, hi, f.z);
}
// A block of 3D noise as 64 slices, each beside the one above it.
//@buffer block { size: [256, 256], once: true }
vec4 fillBlock(vec2 uv) {
  vec2 g = uv * 8.0, c = floor(g), f = fract((fract(g) * 32.0 - 1.0) / 30.0 + 1.0);
  float z = (c.y * 8.0 + c.x) / 64.0;
  vec3 a = vec3(f, z), b = vec3(f, fract(z + 0.015625));
  return vec4(0.62 * cube(a, 8.0) + 0.38 * cube(a, 16.0), 0.62 * cube(b, 8.0) + 0.38 * cube(b, 16.0), 0.0, 1.0);
}
float soft(vec3 q) {
  vec3 u = fract(q / 8.0);
  float z = u.z * 64.0, s = min(floor(z), 63.0), row = floor(s / 8.0);
  vec4 v = block_at((vec2(s - row * 8.0, row) * 32.0 + 1.0 + u.xy * 30.0) / 256.0);
  return mix(v.x, v.y, z - s);
}
float n3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec4 g = grain_at((i.xy + vec2(37.0, 239.0) * i.z + f.xy + 0.5) / 256.0);
  return mix(g.y, g.x, f.z);
}

// ---------- the clock: lit at 1 s, off the pad at 1.95, turning from 3.9 ----------
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float climb() { return 0.93 * pow(max(time - 1.95, 0.0), 2.4); }
float baseY() { return 0.775 - 0.095 * ss(2.25, 3.7, time); }
float camera() { return time < 3.9 ? climb() + baseY() - 0.775 : 4.524 + 1.056 * (1.0 - exp((3.9 - time) * 5.38)); }
float thrust() { return ss(1.0, 1.14, time) * (0.8 + 0.2 * ss(1.75, 2.05, time)); }
float light() { return thrust() * (1.0 - 0.3 * ss(5.0, 6.5, time)) * ss(7.1, 6.5, time); }
float aurora() { return ss(4.0, 5.5, time); }
float spread() { return time < 1.0 ? 0.0 : 1.0 - exp((1.0 - time) * 1.05); }
// Beside the conversation where there is room, else to the right.
// The part of the window the chat fills, left to right, 0 to 1. The prompt box
// sits in its middle, so where the two ends do not add up, a panel is open
// beside the chat, solid, and the scene keeps clear of it.
vec2 pane() { float l = composer.x + composer.z - 1.0; return l < -0.02 ? vec2(composer.x - 0.01, composer.z + 0.01) : vec2(max(l, 0.0), 1.0); }
float across(float k, float A) { vec2 p = pane(); return mix(p.x, p.y, k) * A; }
// Where the scene's main thing stands: beside the words if there is room, else behind them.
float spotX(float A) { float r = composer.z, room = pane().y - r; return A < 0.9 ? 0.5 * A : r > 0.3 && room > 0.12 ? min((r + 1.0) * 0.5, 0.9) * A : across(0.76, A); }
float padX(float A) { return spotX(A); }

// ---------- the way it flies: one arc, up and over ----------
vec2 arc(float u, float A, float ex) {
  float v = 1.0 - u;
  return v * v * v * vec2(ex, 0.68) + 3.0 * v * v * u * vec2(ex, 0.02) + 3.0 * v * u * u * vec2(across(0.62, A), 0.0) + u * u * u * vec2(across(0.13, A), 0.15);
}
vec2 along(float u, float A, float ex) {
  float v = 1.0 - u;
  return v * v * vec2(0.0, -0.66) + 2.0 * v * u * vec2(across(0.62, A) - ex, -0.02) + u * u * vec2(across(0.13, A) - across(0.62, A), 0.15);
}
float flown() { float s = clamp((time - 3.9) / 3.1, 0.0, 1.0); return s * s * (3.0 - 2.0 * s); }
vec3 burn(float h) {
  float x = clamp(h, 0.0, 1.6);
  vec3 c = mix(vec3(0.10, 0.008, 0.004), vec3(0.85, 0.13, 0.02), ss(0.0, 0.38, x));
  c = mix(c, vec3(1.5, 0.55, 0.09), ss(0.3, 0.68, x));
  c = mix(c, vec3(1.9, 1.25, 0.5), ss(0.62, 0.95, x));
  return mix(c, vec3(2.3, 2.2, 2.1), ss(0.95, 1.35, x));
}
// The six pay colors, 0 to 1.
vec3 pay(float x0) {
  float x = clamp(x0, 0.0, 1.0) * 5.0;
  vec3 c = mix(vec3(0.10, 0.27, 0.95), vec3(0.03, 0.58, 0.90), ss(0.0, 1.0, x));
  c = mix(c, vec3(0.04, 0.88, 0.58), ss(1.0, 2.0, x));
  c = mix(c, vec3(0.52, 0.95, 0.10), ss(2.0, 3.0, x));
  c = mix(c, vec3(1.15, 0.72, 0.08), ss(3.0, 4.0, x));
  return mix(c, vec3(1.2, 0.30, 0.08), ss(4.0, 5.0, x));
}

vec3 tone(vec3 c) { return pow(1.0 - exp(-max(c, 0.0) * 1.28), vec3(0.88)); }
float shown() { return ss(0.0, 0.35, time) * ss(8.35, 7.6, time); }
float shrink(float u) { return 0.86 / (1.0 + 11.0 * pow(u, 1.6)); }
vec2 place(float A, float ex) { return time < 3.9 ? vec2(ex, baseY()) : arc(flown(), A, ex); }

// ---------- smoke on the pad, then the clouds ----------
// Each walks one half: in front of the rocket (0) or behind it (1).
vec4 padSmoke(vec3 eye, vec3 rd, float j, float behind, float A, float ex) {
  float cam = camera(), lit = light(), grow = spread(), alt = climb(), mid = 2.4 / rd.z, from = behind > 0.5 ? mid : 1.15, len = (behind > 0.5 ? 4.3 : mid) - from;
  float k = 2.5 / (0.50 + 0.62 * grow), Rf = 0.12 + 2.7 * grow, gap = 15.0 * thrust() * ss(2.2, 0.6, alt), a0 = len / 14.0 * 17.0, T = 1.0, fire = 0.155 + alt - 0.12;
  vec3 sum = vec3(0.0), S = vec3(0.0, max(fire, 0.07), 0.0);
  for (int i = 0; i < 14; i++) {
    vec3 w = eye + rd * (from + len * (float(i) + j) / 14.0);
    float hx = w.x + (A * 0.5 - ex) * min(w.z, 0.0) / 2.4, r = length(w.xz * vec2(0.8, 1.0));
    float top = (0.10 + 0.17 * grow + 0.46 * exp(-r * 1.9) * grow) * clamp((Rf - r) * 1.7, 0.0, 1.0);
    float base = (top - w.y) / 0.15 - (1.0 - grow) * 1.2 - 4.0 * clamp((r - Rf) * 1.8 + 1.0, 0.0, 1.0) - gap * exp(-hx * hx * 34.0) * clamp((0.22 - w.z) * 4.2, 0.0, 1.0);
    if (base > -1.9 && T > 0.02 && w.y > 0.0) {
      vec3 q = w * k - vec3(0.0, time * 0.32, 0.0);
      float n = soft(q), n2 = n * 0.76 + 0.16 * n3(q * 4.3) + 0.08 * n3(q * 8.9 + 5.0), d = clamp((base + (n2 - 0.47) * 6.2) * 0.8, 0.0, 1.0);
      if (d > 0.01) {
        vec3 L = S - w;
        float l = length(L), deep = clamp(0.5 + (n2 - 0.36) * 3.4, 0.45, 1.5);
        // How much thinner it gets toward the fire, and toward the sky: the lit sides.
        float s1 = clamp((n - soft(q + L * (0.085 * k / max(l, 0.05)))) * 3.8 + 0.36, 0.0, 1.35) * deep, s2 = clamp((n - soft(q + vec3(-0.042, 0.066, -0.031) * k)) * 3.4 + 0.42, 0.0, 1.3) * deep;
        float fl = min(lit / (0.10 + l * l * 2.9), 7.0), a = 1.0 - exp(-d * a0);
        vec3 c = vec3(0.020, 0.032, 0.050) * deep + vec3(0.136, 0.192, 0.256) * s2 + burn(1.25 - l * 2.3 + (n2 - 0.5) * 1.6) * clamp(1.2 - l * 1.9, 0.0, 1.0) * lit * 2.4;
        c += mix(vec3(1.5, 0.36, 0.07), vec3(1.7, 1.0, 0.48), clamp(fl * 0.2 * s1, 0.0, 1.0)) * fl * (0.16 + 0.95 * s1) * 0.80;
        sum += T * c * a;
        T *= 1.0 - a;
      }
    }
  }
  return vec4(sum, T);
}
vec4 deckSmoke(vec3 eye, vec3 rd, float j, float behind, float px, vec2 at, float A, float ex) {
  float cam = camera(), lit = light(), aur = aurora(), mid = 2.4 / rd.z, ya = (6.25 - eye.y) / rd.y, yb = (4.7 - eye.y) / rd.y, from = max(min(ya, yb), 0.25), to = min(max(ya, yb), 12.0), big = shrink(flown());
  from = behind > 0.5 ? max(from, mid) : from;
  float len = max((behind > 0.5 ? to : min(to, mid)) - from, 0.0), gap = 2.8 * ss(3.85, 4.15, time) * (1.0 - 0.6 * ss(4.6, 6.5, time)), T = 1.0, last = from;
  vec3 sum = vec3(0.0), S = vec3(at.x - ex, cam + 0.93 - at.y - 0.12 * big, 0.0), haze = vec3(0.030, 0.055, 0.085) + pay(px / A) * aur * 0.045, own = pay(px / A) * aur * 0.17;
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + j) / 14.0, s = from + len * f * mix(1.0, 0.35 + 0.65 * f, behind), step1 = s - last;
    last = s;
    vec3 w = eye + rd * s;
    float base = min((5.52 - w.y) / 0.26, (w.y - 4.72) / 0.22) - gap * exp(-dot(w.xz, w.xz) * 5.0);
    if (base > -1.9 && T > 0.02 && len > 0.0) {
      vec3 q = w * vec3(1.25, 1.9, 1.25) + vec3(time * 0.10, 0.0, time * 0.05);
      float n = soft(q), n2 = n * 0.76 + 0.16 * n3(q * 4.3 + 40.0) + 0.08 * n3(q * 8.9 + 60.0), d = clamp((base + (n2 - 0.47) * 6.4) * 0.6, 0.0, 1.0);
      if (d > 0.01) {
        vec3 L = S - w;
        float l = length(L), deep = clamp(0.5 + (n2 - 0.36) * 3.4, 0.45, 1.5), near = exp(-l * 1.25);
        float s1 = clamp((n - soft(q + L * vec3(0.19, 0.285, 0.19) / max(l, 0.05))) * 4.0 + 0.36, 0.0, 1.35) * deep, s2 = clamp((n - soft(q + vec3(-0.094, 0.222, -0.068))) * 3.5 + 0.42, 0.0, 1.3) * deep;
        float fl = min(lit / (0.10 + l * l * 2.4) * mix(1.0, 0.35 * big, aur), 7.0), a = 1.0 - exp(-d * max(step1, 0.004) * 8.0);
        vec3 c = vec3(0.020, 0.032, 0.050) * deep + vec3(0.105, 0.149, 0.198) * s2 + own * s2 + vec3(1.5, 0.62, 0.24) * near * lit * (1.0 - aur) * (0.52 + 1.35 * s1);
        c += mix(vec3(1.5, 0.36, 0.07), vec3(1.7, 1.0, 0.48), clamp(fl * 0.2 * s1, 0.0, 1.0)) * fl * (0.16 + 0.95 * s1) * 0.38;
        sum += T * mix(c, haze, 1.0 - exp(-max(0.0, s - 2.0) * 0.16)) * a;
        T *= 1.0 - a;
      }
    }
  }
  return vec4(sum, T);
}
vec4 smoke(vec2 uv, float behind) {
  float A = size.x / size.y, cam = camera(), ex = padX(A);
  vec2 p = vec2(uv.x * A, 1.0 - uv.y);
  float wy = cam + 0.93 - p.y, j = fract(52.9829189 * fract(dot(floor(uv * size * 0.125), vec2(0.06711056, 0.00583715))));
  vec3 eye = vec3(A * 0.5 - ex, cam + 0.10 + 0.24 * ss(2.4, 3.9, time), -2.4), rd = normalize(vec3(p.x - ex, wy, 0.0) - eye);
  vec4 s = vec4(0.0, 0.0, 0.0, 1.0);
  if (cam > 2.6) { s = deckSmoke(eye, rd, j, behind, p.x, place(A, ex), A, ex); }
  else if (time > 1.0 && cam < 2.3 && wy < 1.3) { s = padSmoke(eye, rd, j, behind, A, ex); }
  float a = 1.0 - s.a;
  return vec4(tone(s.rgb / max(a, 0.001)) * a, a);
}
//@buffer front { scale: 0.125 }
vec4 fillFront(vec2 uv) { return smoke(uv, 0.0); }
//@buffer back { scale: 0.125 }
vec4 fillBack(vec2 uv) { return smoke(uv, 1.0); }
// The smoke is an eighth of the size: nine reads round it off again.
vec4 behind(vec2 uv) {
  vec2 e = 8.0 / size;
  vec4 s = 0.25 * back_at(uv);
  s += 0.125 * (back_at(uv + vec2(e.x, 0.0)) + back_at(uv - vec2(e.x, 0.0)) + back_at(uv + vec2(0.0, e.y)) + back_at(uv - vec2(0.0, e.y)));
  return s + 0.0625 * (back_at(uv + e) + back_at(uv - e) + back_at(uv + vec2(e.x, -e.y)) + back_at(uv + vec2(-e.x, e.y)));
}
vec4 before(vec2 uv) {
  vec2 e = 8.0 / size;
  vec4 s = 0.25 * front_at(uv);
  s += 0.125 * (front_at(uv + vec2(e.x, 0.0)) + front_at(uv - vec2(e.x, 0.0)) + front_at(uv + vec2(0.0, e.y)) + front_at(uv - vec2(0.0, e.y)));
  return s + 0.0625 * (front_at(uv + e) + front_at(uv - e) + front_at(uv + vec2(e.x, -e.y)) + front_at(uv + vec2(-e.x, e.y)));
}

// ---------- the rocket ----------
vec3 tank(float nx, float y, vec3 base, float gloss, float th) {
  float z = sqrt(max(0.0, 1.0 - nx * nx)), k = max(nx * -0.767 + z * 0.634, 0.0), b = max(nx * 0.965 + z * 0.262, 0.0);
  vec3 c = base * (0.045 + 0.82 * k * vec3(0.86, 0.94, 1.05) + 0.20 * b * vec3(0.6, 0.8, 1.1)) + gloss * pow(k, 26.0) * vec3(0.9, 0.95, 1.0);
  return c + base * vec3(1.6, 0.62, 0.20) * th * (exp(-y * 5.0) * 1.15 + 0.045) * (0.45 + 0.75 * (1.0 - z));
}
// q: across, and up from the engines. gone: seconds since the side tanks let go.
vec4 rocket(vec2 q, float e1, float th, float gone) {
  vec3 c = vec3(0.0);
  float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float sd = i == 0 ? -1.0 : i == 1 ? 1.0 : 0.0, core = 1.0 - abs(sd);
    float cx = sd * (0.0655 + gone * 0.13 + gone * gone * 0.10), x = q.x - cx, y = q.y + abs(sd) * gone * gone * 0.95;
    x += sd * gone * 0.55 * (y - 0.2);
    float R0 = mix(0.0275, 0.0365, core), top = mix(0.415, 0.565, core), tip = mix(0.515, 0.765, core), r = R0;
    if (core > 0.5) {
      r = mix(r, 0.0445, ss(0.535, 0.565, y));
      if (y > 0.655) { float u = (y - 0.655) / 0.11; r = 0.0445 * sqrt(max(0.0, 1.0 - u * u * u)) * (1.0 - 0.12 * u); }
    } else if (y > top) { float u = (y - top) / 0.10; r = R0 * sqrt(max(0.0, 1.0 - pow(u, 1.7))); }
    float e = ss(r + e1, r - e1, abs(x)) * step(0.0, y) * step(y, tip);
    if (e > 0.0) {
      float nx = clamp(x / max(r, 0.001), -1.0, 1.0), ang = atan2(nx, sqrt(max(0.0001, 1.0 - nx * nx)));
      vec3 base = vec3(0.90, 0.91, 0.93) * mix(0.42, 1.0, ss(-0.02, 0.17, y + 0.03 * ns(vec2(ang * 4.0, y * 20.0))));
      base *= (0.93 + 0.10 * ns(vec2(ang * 3.0 + sd * 7.0 + 9.0, y * 34.0))) * (1.0 - 0.42 * ss(0.0016 + e1 * 0.5, 0.0004, abs(mod(y + 0.013, 0.071) - 0.0355)));
      if (core > 0.5) {
        base = mix(base, vec3(0.045, 0.05, 0.065), ss(0.392 - e1, 0.392 + e1, y) * ss(0.436 + e1, 0.436 - e1, y));
        float bi = (y - 0.452) / 0.0125;
        if (bi > 0.0 && bi < 6.0) { base = mix(base, pay(floor(bi) / 5.0) * 0.95, ss(0.0, 0.12, fract(bi)) * ss(1.0, 0.88, fract(bi))); }
        vec2 m = abs(vec2(ang * 0.0445, y - 0.625));
        float star = max(ss(0.0035 + e1 * 0.4, 0.001, m.x + pow(m.y, 0.62) * 0.055 - 0.004), ss(0.0035 + e1 * 0.4, 0.001, m.y + pow(m.x, 0.62) * 0.055 - 0.004));
        base = mix(base, vec3(0.95, 0.62, 0.14), star * step(length(m), 0.025));
        base = mix(base, vec3(0.05, 0.055, 0.07), step(ang, -0.05) * step(y, 0.205) * step(0.075, y) * 0.94);
      } else {
        base = mix(base, sd < 0.0 ? pay(0.36) : pay(0.80), ss(0.362 - e1, 0.362 + e1, y) * ss(0.392 + e1, 0.392 - e1, y));
        base = mix(base, vec3(0.05, 0.055, 0.07), ss(0.055 + e1, 0.055 - e1, y));
        base *= 1.0 - 0.6 * ss(0.0045, 0.003, abs(ang * R0 + 0.004 * sd)) * step(0.07, y) * step(y, 0.34);
      }
      c = mix(c, tank(nx, y, base, 0.28, th), e);
      a = max(a, e);
    }
    // three bells under each tank
    float yy = -y / 0.026;
    if (yy > 0.0 && yy < 1.0) {
      float bx = clamp(floor(x / (R0 * 0.62) + 0.5), -1.0, 1.0) * R0 * 0.62, br = mix(0.0048, 0.0105, sqrt(yy)), be = ss(br + e1, br - e1, abs(x - bx));
      c = mix(c, tank(clamp((x - bx) / br, -1.0, 1.0), 0.0, vec3(0.34, 0.36, 0.42), 0.5, th) + vec3(1.4, 0.5, 0.14) * th * yy * yy, be);
      a = max(a, be);
    }
  }
  float fx = abs(q.x) - 0.092 - gone * 0.2, fn = ss(e1, -e1, fx - 0.040 * ss(0.105, 0.0, q.y)) * ss(-e1, e1, fx) * step(-0.012, q.y) * step(q.y, 0.105) * step(gone, 0.0);
  c = mix(c, vec3(0.55, 0.10, 0.05) * (q.x < 0.0 ? 0.95 : 0.40) + vec3(1.5, 0.55, 0.18) * th * 0.38, fn);
  return vec4(c, max(a, fn));
}
// The fire: x across, d down from the bells. side: how much the outer two still burn.
vec4 fire(float x, float d, float len, float side) {
  float w = mix(0.040, 0.080, side) + 0.050 * ss(0.0, 0.5, d) + 0.05 * d;
  float a = fbm(vec2(x / w * 1.5 + 9.0, d * 5.0 - time * 5.5)), b = fbm(vec2(x / w * 2.6 + 3.0, d * 8.0 - time * 8.0) + a * 1.7);
  float e = abs(x) / (w * (0.74 + 0.62 * (b - 0.36) * ss(0.02, 0.40, d) + 0.10)), fall = ss(len, len * 0.25, d);
  float I = exp(-pow(e, 3.4) * 1.3) * fall * ss(-0.004, 0.006, d), jets = 0.0, dia = 0.0;
  for (int i = 0; i < 3; i++) {
    float on = i == 1 ? 1.0 : side, jw = (i == 1 ? 0.026 : 0.020) * (1.0 + d * 1.5);
    float jx = x - (float(i) - 1.0) * 0.0655 * (1.0 - 0.35 * ss(0.0, 0.5, d)), g = exp(-jx * jx / (jw * jw)) * on, cc = 1.0 - abs(fract(d / 0.062) - 0.5) * 2.0;
    jets += g; dia += g * g * g * cc * cc * cc * exp(-d * 6.0);
  }
  float heat = I * (0.62 + 0.36 * b) + 0.62 * jets * exp(-d * 2.3) * fall;
  vec3 c = burn(heat) + vec3(0.55, 0.85, 1.5) * jets * exp(-d * 9.0) * 0.55 + vec3(1.4, 1.35, 1.3) * dia * 0.8;
  float al = clamp(I * 1.3 + jets * exp(-d * 2.6) * fall, 0.0, 1.0);
  return vec4(c * ss(0.0, 0.25, al), al) * step(-0.004, d);
}
float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 0.000001), 0.0, 1.0)); }
// Star i of the map: where it is, and when the rocket passes it.
vec3 mapStar(int i, float A, float ex) {
  float n = float(i), u = i > 5 ? 1.0 : 0.12 + 0.145 * n, off = (mod(n, 2.0) < 0.5 ? 1.0 : -1.0) * (i > 5 ? 0.0 : 0.042 - 0.002 * n);
  vec2 d = normalize(along(u, A, ex));
  float s = i > 5 ? 0.96 : 0.213 + 0.107 * n;
  return vec3(arc(u, A, ex) + vec2(-d.y, d.x) * off, 3.9 + 3.1 * s);
}
float shine(float since) { return since < 0.0 ? 0.0 : 0.35 + 0.95 * exp(-since * 1.9); }


// ---------- everything soft, drawn small ----------
//@buffer sky { scale: 0.32 }
vec4 fillSky(vec2 uv) {
  float A = size.x / size.y, cam = camera(), ex = padX(A), lit = light(), aur = aurora(), th = thrust(), grow = spread(), u0 = flown(), big = shrink(u0), pad = ss(1.7, 0.6, cam);
  vec2 p = vec2(uv.x * A, 1.0 - uv.y), at = place(A, ex);
  float wy = cam + 0.93 - p.y, x = p.x - ex, up = ss(0.5, 5.0, cam), shore = 0.83 + cam * 0.30;
  vec3 c = mix(vec3(0.006, 0.012, 0.030), mix(vec3(0.030, 0.060, 0.105), vec3(0.012, 0.030, 0.060), up), ss(0.0, 0.85, p.y));
  c += vec3(0.020, 0.055, 0.075) * ss(0.40, 0.80, fbm(p * vec2(1.4, 2.4) + vec2(4.0, 40.0 - cam * 0.12))) * (0.5 + 0.5 * up);
  if (aur > 0.0) {
    // northern lights in the pay colors
    for (int k = 0; k < 2; k++) {
      float fk = float(k), xx = p.x * (1.05 - 0.12 * fk) + fk * 1.7 + 2.0, fold = fbm(vec2(xx * 1.25 + time * 0.10, fk * 5.0 + time * 0.07));
      float hh = 0.47 - 0.13 * fk + (fold - 0.5) * 0.62 + 0.05 * sin(xx * 3.0 + time * 0.5 + fk) - p.y, rn = ns(vec2(xx * 15.0 + fold * 22.0, time * 0.5 + fk * 3.0));
      float ray = (0.30 + 0.85 * rn * rn + 0.30 * ns(vec2(xx * 52.0 + fold * 50.0, time * 0.8))) * ss(0.22, 0.62, fbm(vec2(xx * 1.9 + 7.0 * fk + 3.0, time * 0.16)));
      float I = ss(-0.012, 0.035, hh) * exp(-max(hh, 0.0) * (5.0 + fk * 1.2)) * ray, on = ss(0.0, 0.45, aur * 2.3 - abs(p.x - ex) / A * 1.55 - fk * 0.12), edge = (hh - 0.012) / 0.014;
      vec3 pc = pay(p.x / A + (fold - 0.5) * 0.22);
      c += (mix(pc, vec3(0.45, 0.16, 0.85), 0.65 * ss(0.08, 0.55, hh)) * I * (k == 0 ? 1.0 : 0.5) + vec3(0.8, 1.0, 0.9) * exp(-edge * edge) * ray * 0.13) * on * 0.8;
    }
    // the trail, along the arc
    float bd = 9.0, bu = 0.0;
    vec2 a = arc(0.0, A, ex);
    for (int i = 1; i <= 10; i++) {
      vec2 b = arc(u0 * float(i) / 10.0, A, ex), e = b - a;
      float k = clamp(dot(p - a, e) / max(dot(e, e), 0.000001), 0.0, 1.0), d = length(p - a - e * k);
      if (d < bd) { bd = d; bu = (float(i) - 1.0 + k) / 10.0; }
      a = b;
    }
    float age = 1.0 - bu, tl = bd / ((0.0040 + 0.016 * age + 0.018 * big * bu) * (0.55 + 0.9 * fbm(vec2(bu * 12.0 * u0, bd * 40.0 - time * 0.2 + 9.0))));
    c += mix(vec3(1.8, 1.0, 0.38), pay(p.x / A) * 0.8 + 0.12, ss(0.0, 0.35, age)) * exp(-tl * tl) * ss(0.0, 0.10, bu) * (exp(-age * 3.0) + 0.26) * ss(8.2, 7.0, time);
  } else if (pad > 0.0) {
    // flat dark coast, wet pad, floodlights
    float dp = max(p.y - shore, 0.0);
    vec3 gr = vec3(0.010, 0.016, 0.026) + vec3(1.5, 0.55, 0.16) * lit * exp(-abs(x) * 2.2) * (0.30 + 0.45 * ns(vec2(x * 22.0 / (dp + 0.10) * 0.12 + 90.0, p.y * 150.0 - time * 1.5))) * 0.75;
    gr += vec3(0.25, 0.33, 0.42) * exp(-x * x * 26.0) * (1.0 - grow) * (0.25 + 0.5 * ns(vec2(x * 40.0 + 90.0, p.y * 170.0))) * 0.55;
    c = mix(c, gr, ss(shore - 0.002, shore + 0.002, p.y)) + vec3(0.06, 0.054, 0.06) * exp(-abs(p.y - shore) * 26.0);
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0;
      vec2 q = vec2(x - s * 0.42, wy - 0.035), dr = vec2(-s * 0.305, 0.952);
      float al = dot(q, dr), of = (q.x * dr.y - q.y * dr.x) / (0.008 + max(al, 0.0) * 0.085);
      c += (vec3(0.42, 0.58, 0.78) * exp(-of * of) * step(0.0, al) * exp(-al * 2.1) * 0.24 * (1.0 - 0.55 * th) + vec3(1.5, 1.7, 2.0) * (0.000035 / (dot(q, q) + 0.00006))) * pad;
    }
    // fire hitting the ground and running out
    float low = exp(-max(wy, 0.0) * 26.0) * ss(-0.02, 0.02, wy), out1 = abs(x) / (0.08 + 0.55 * grow);
    c += burn(1.35 - out1 * 0.9 + 0.5 * (ns(vec2(x * 16.0 + 50.0, wy * 30.0 - time * 5.0)) - 0.5)) * exp(-out1 * out1 * 1.6) * low * th * 1.2;
  }
  // cloud rushing past on the way up
  float rush = ss(0.8, 1.8, cam) * ss(5.0, 4.2, cam);
  float w = ss(0.52, 0.80, fbm(vec2(p.x * 1.7 + 3.0, wy * 1.15))) * 0.6 + ss(0.55, 0.85, fbm(vec2(p.x * 3.6, wy * 1.9 + 9.0))) * 0.3;
  c = mix(c, vec3(0.10, 0.15, 0.20) + vec3(1.2, 0.47, 0.15) * lit * exp(-length((p - at) * vec2(1.0, 0.6)) * 2.6), w * rush * 0.8);
  // fire light in the air, and the green flash as it lights
  vec2 dir = time < 3.9 ? vec2(0.0, -1.0) : normalize(along(u0, A, ex));
  float ld = length(p - at + dir * 0.10 * big);
  c += vec3(1.0, 0.40, 0.12) * lit * (0.42 * exp(-ld * 3.4 / big) + 0.10 * exp(-ld * 1.3)) * mix(1.0, 0.5, aur) + vec3(0.20, 0.9, 0.32) * exp(-(time - 1.06) * (time - 1.06) * 156.0) * exp(-ld * 9.0);
  return vec4(tone(c), 1.0);
}
//@picture { fps: 60 }
vec4 draw(vec2 uv) {
  vec4 bk = behind(uv);
  vec3 c = sky_at(uv).rgb * (1.0 - bk.a) + bk.rgb + (h2(uv * size * 2.0 + 0.5) - 0.5) * 0.008;
  return vec4(clamp(c, 0.0, 1.0), 1.0) * shown();
}

// ---------- everything sharp, drawn in its own small box ----------
vec4 around(vec2 c, vec2 r) { float A = size.x / size.y; return vec4((c.x - r.x) / A, 1.0 - c.y - r.y, (c.x + r.x) / A, 1.0 - c.y + r.y); }
vec3 starAt(float n) {
  float cam = camera(), s = h1(n + 3.0);
  return vec3(h1(n) * size.x / size.y, fract(h1(n + 77.0) + cam * (0.02 + 0.05 * s)) * 1.1 - 0.05, s);
}
//@boxes stars { instances: 240, cover: 0.05, blend: 'add' }
vec4 starBox(float n) { vec3 s = starAt(n); return around(s.xy, vec2(s.z > 0.93 ? 0.011 : 0.005)); }
vec4 starInk(vec2 uv, float n) {
  vec3 s = starAt(n);
  float A = size.x / size.y, cam = camera(), r = length(vec2(uv.x * A, 1.0 - uv.y) - s.xy), dim = ss(0.86 + cam * 0.3, 0.80 + cam * 0.3, s.y);
  vec3 c = mix(vec3(0.70, 0.84, 1.0), vec3(1.0, 0.88, 0.72), fract(s.z * 7.0)) * (ss(0.0024, 0.0004, r) * (0.40 + 0.75 * s.z * s.z) + 0.40 * exp(-r * 420.0) * step(0.93, s.z));
  return vec4(c * dim * (0.55 + 0.45 * ss(0.5, 5.0, cam)) * (1.0 - back_at(uv).a) * shown(), 0.0);
}
//@boxes tower { instances: 1, cover: 0.27 }
vec4 towerBox(float n) {
  float ex = padX(size.x / size.y), cam = camera();
  return cam > 1.7 ? vec4(0.0) : around(vec2(ex - 0.03, 0.93 + cam - 0.44), vec2(0.235, 0.46));
}
vec4 towerInk(vec2 uv, float n) {
  float A = size.x / size.y, e1 = 0.6 / size.y, ex = padX(A), x = uv.x * A - ex, wy = camera() + uv.y - 0.07, lit = light(), th = thrust(), alt = climb(), tx = x + 0.205;
  float fy = abs(fract(wy / 0.060) - 0.5), ln = min(abs(abs(tx) - 0.030), min(fy * 0.060, abs(abs(tx) - fy * 0.060)));
  float m = ss(0.0030 + e1, 0.0030 - e1, ln) * step(abs(tx), 0.033) * step(wy, 0.83) * step(0.0, wy), arms = abs(fract((wy - 0.30) / 0.17 + 0.5) - 0.5) * 0.17;
  m = max(m, ss(0.0055 + e1, 0.0055 - e1, arms) * step(0.030, tx) * step(tx, 0.102 - 0.075 * ss(1.75, 2.1, time)) * step(0.25, wy) * step(wy, 0.70));
  vec3 c = vec3(0.075, 0.095, 0.125) * (1.25 - min(wy, 1.2)) + vec3(0.93, 0.32, 0.093) * lit * exp(-length(vec2(tx - 0.2, wy - alt * 0.6)) * 2.6);
  // the stand
  float ax = abs(x), leg = min(abs(ax - 0.165) - 0.012, abs(ax - 0.115) - 0.006), st = max(ss(e1, -e1, max(ax - 0.185, abs(wy - 0.125) - 0.012)), ss(e1, -e1, max(leg, wy - 0.125))) * step(0.070, ax) * step(-0.012, wy);
  c = mix(c, vec3(0.040, 0.052, 0.070) * (1.0 + 2.0 * ss(0.131, 0.137, wy)) + vec3(1.27, 0.46, 0.13) * th * exp(-(ax - 0.07) * 13.0) + vec3(0.1, 0.035, 0.01) * lit, st);
  float a = max(m, st) * (1.0 - back_at(uv).a);
  vec3 lamp = vec3(1.6, 0.12, 0.06) * (0.00006 / (tx * tx + (wy - 0.85) * (wy - 0.85) + 0.00006)) * (0.75 + 0.25 * sin(time * 3.0));
  return vec4(tone(c) * a + tone(lamp) * ss(0.05, 0.02, length(vec2(tx, wy - 0.85))), a) * ss(1.7, 0.9, camera()) * shown();
}
//@boxes chart { instances: 7, cover: 0.45, blend: 'add' }
vec4 chartBox(float n) {
  float A = size.x / size.y, ex = padX(A);
  vec2 b = mapStar(int(n), A, ex).xy, a = n < 0.5 ? b : mapStar(int(n - 1.0), A, ex).xy;
  return time < 4.0 ? vec4(0.0) : around((a + b) * 0.5, abs(a - b) * 0.5 + 0.10);
}
vec4 chartInk(vec2 uv, float n) {
  float A = size.x / size.y, ex = padX(A), e1 = 0.5 / size.y;
  vec2 p = vec2(uv.x * A, 1.0 - uv.y);
  vec3 s = mapStar(int(n), A, ex), o = mapStar(int(max(n - 1.0, 0.0)), A, ex);
  float f = shine(time - s.z), r = length(p - s.xy), l = line(p, o.xy, s.xy), ring = (r - (1.3 - f) * 0.09) / 0.0028;
  vec2 q = abs(p - s.xy);
  vec3 sc = mix(vec3(1.4, 1.05, 0.45), pay(s.x / A) * 1.5, 0.35);
  vec3 c = n > 0.5 ? pay((o.x + s.x) * 0.5 / A) * (ss(0.0014 + e1, 0.0014 - e1, l) * (0.16 + 0.9 * clamp(f * 3.0, 0.0, 1.0)) + 0.16 * clamp(f, 0.0, 1.0) * exp(-l * 62.0)) : vec3(0.0);
  c += sc * ((0.35 + f) * ss(0.0055, 0.0025, r) + f * (0.0004 / (r + 0.004) + 0.62 * exp(-q.y * 420.0 - q.x * (38.0 - 14.0 * f)) + 0.62 * exp(-q.x * 420.0 - q.y * (38.0 - 14.0 * f))) + step(0.36, f) * exp(-ring * ring) * (f - 0.35) * 0.9);
  vec2 edge = abs(p - (s.xy + o.xy) * 0.5) - abs(s.xy - o.xy) * 0.5;
  return vec4(tone(c) * ss(0.10, 0.06, max(edge.x, edge.y)) * ss(4.0, 4.6, time) * shown(), 0.0);
}
vec2 frame(vec2 p, float A, float ex, float u, float big) { // window to rocket: across, and up from the engines
  vec2 v = (p - place(A, ex)) / big, d = time < 3.9 ? vec2(0.0, -1.0) : normalize(along(u, A, ex));
  return vec2(d.x * v.y - d.y * v.x, d.x * v.x + d.y * v.y);
}
// The box that holds a tilted strip from a to b (up from the engines), w wide.
vec4 strip(float a, float b, float w) {
  float A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u);
  vec2 d = time < 3.9 ? vec2(0.0, -1.0) : normalize(along(u, A, ex));
  return around(place(A, ex) + d * (a + b) * 0.5 * big, (abs(d) * (b - a) * 0.5 + abs(d.yx) * w) * big);
}
//@boxes flame { instances: 1, cover: 0.20 }
vec4 flameBox(float n) { return time < 1.0 || time > 7.1 ? vec4(0.0) : strip(-1.0, 0.02, 0.19); }
vec4 flameInk(vec2 uv, float n) {
  float A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u), cam = camera();
  vec2 p = vec2(uv.x * A, 1.0 - uv.y), q = frame(p, A, ex, u, big);
  float wy = cam + 0.93 - p.y, wide = cam < 2.6 ? 1.0 + 1.3 * exp(-max(wy, 0.0) * 30.0) : 1.0;
  vec4 f = fire(q.x / wide, -q.y - 0.022, mix(0.95, 0.70, aurora()), ss(4.75, 4.6, time));
  float a = f.a * thrust() * (cam < 2.6 ? ss(-0.01, 0.02, wy) : 1.0) * ss(7.1, 6.7, time) * ss(0.19, 0.15, abs(q.x));
  return vec4(tone(f.rgb), 1.0) * a * shown();
}
//@boxes ship { instances: 1, cover: 0.14 }
vec4 shipBox(float n) { return time > 7.05 ? vec4(0.0) : strip(-0.03, 0.77, 0.14 + 0.3 * ss(4.75, 5.4, time)); }
vec4 shipInk(vec2 uv, float n) {
  float A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u);
  vec4 r = rocket(frame(vec2(uv.x * A, 1.0 - uv.y), A, ex, u, big), 0.6 / size.y / big, thrust(), max(time - 4.75, 0.0));
  return vec4(tone(r.rgb), 1.0) * r.a * ss(7.05, 6.8, time) * shown();
}
//@boxes veil { instances: 1, cover: 1 }
vec4 veilBox(float n) { return time < 1.0 ? vec4(0.0) : vec4(0.0, 0.0, 1.0, 1.0); }
vec4 veilInk(vec2 uv, float n) { return before(uv) * shown(); }
//@boxes glare { instances: 1, cover: 0.5, blend: 'add' }
vec4 glareBox(float n) {
  float A = size.x / size.y, ex = padX(A), u = flown();
  return time < 1.0 || time > 7.1 ? vec4(0.0) : around(place(A, ex), vec2(0.62, 0.42) * (0.35 + 0.65 * shrink(u)));
}
vec4 glareInk(vec2 uv, float n) {
  float A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u), lit = light();
  vec2 dir = time < 3.9 ? vec2(0.0, -1.0) : normalize(along(u, A, ex)), p = vec2(uv.x * A, 1.0 - uv.y), lp = p - place(A, ex) + dir * 0.10 * big, k = abs(p - place(A, ex)) / (vec2(0.62, 0.42) * (0.35 + 0.65 * big));
  vec3 c = vec3(1.5, 0.75, 0.30) * lit * (0.0014 / (dot(lp, lp) / (big * big) + 0.010)) + vec3(1.2, 0.55, 0.22) * lit * exp(-abs(lp.y) * 95.0 / big - abs(lp.x) * 5.0 / big) * 0.22;
  return vec4(c * ss(1.0, 0.4, max(k.x, k.y)) * shown(), 0.0);
}
vec3 spark(float k) {
  float a = fract(time * (0.35 + 0.35 * h1(k)) + h1(k + 3.0));
  return vec3(padX(size.x / size.y) + (h1(k + 1.0) - 0.5) * 2.4 * (0.1 + a), 0.93 + camera() - a * (0.5 + 0.7 * h1(k + 8.0)), a);
}
//@boxes embers { instances: 26, cover: 0.03, blend: 'add' }
vec4 emberBox(float n) { return time < 1.0 || camera() > 2.5 ? vec4(0.0) : around(spark(n).xy, vec2(0.008)); }
vec4 emberInk(vec2 uv, float n) {
  vec3 s = spark(n);
  float r = length(vec2(uv.x * size.x / size.y, 1.0 - uv.y) - s.xy);
  return vec4(vec3(1.0, 0.55, 0.18) * (ss(0.0022, 0.0006, r) + 0.35 * exp(-r * 520.0)) * (1.0 - s.z) * ss(0.0, 0.1, s.z) * light() * shown(), 0.0);
}
