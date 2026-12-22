float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 q) { vec2 p = fract(q * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Random numbers. The green lane is the red one moved, so one read gives two layers.
//@buffer grain { size: [256, 256], once: true, wrap: 'repeat' }
vec4 fillGrain(vec2 uv) {
  vec2 c = floor(uv * 256.0);
  vec2 b = mod(c - vec2(37.0, 239.0) + 256.0, 256.0);
  return vec4(h2(c + 0.5), h2(b + 0.5), 0.0, 1.0);
}
// Smooth noise, one read.
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return grain_at((i + f + 0.5) / 256.0).x; }
float octaves(vec2 p, float n) {
  float s = 0.0, a = 0.5, k = n;
  for (int i = 0; i < 5; i++) {
    vec2 q = p * k, c = floor(q), f = fract(q);
    f = f * f * (3.0 - 2.0 * f);
    float o = float(i) * 31.0;
    s += a * mix(mix(h2(mod(c, k) + o), h2(mod(c + vec2(1.0, 0.0), k) + o), f.x), mix(h2(mod(c + vec2(0.0, 1.0), k) + o), h2(mod(c + 1.0, k) + o), f.x), f.y);
    a *= 0.5; k *= 2.0;
  }
  return s;
}
// Five layers of noise worked out once, so a scene reads them in one go.
//@buffer cloud { size: [256, 256], once: true, wrap: 'repeat' }
vec4 fillCloud(vec2 uv) { return vec4(octaves(uv, 8.0), octaves(uv + 0.37, 8.0), 0.0, 1.0); }
float fbm(vec2 p) { return cloud_at(p / 8.0).x; }
