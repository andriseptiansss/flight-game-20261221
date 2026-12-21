// Dawn Duster tuning: one place for speeds, sizes and the wave table.
export const VIEW = { w: 1280, h: 720, horizon: 300 };
export const PLANE = {
  minKnots: 52, maxKnots: 142, cruiseKnots: 92,
  maxAltFt: 420, sprayCeiling: 0.44, stallKnots: 58,
};
export const TANK = { capacity: 100, sprayDrain: 16, fuelDrain: 0.55 };
export const SCORE = { strip: 120, ring: 40, nearMiss: 25, waveBonus: 500 };
// Each wave: strips to cover, how tight the lanes get, wind, traffic.
export const WAVES = [
  { strips: 6,  spawnGap: 3.4, wind: 0.10, birds: 0.25, towers: 0.30 },
  { strips: 8,  spawnGap: 3.0, wind: 0.18, birds: 0.40, towers: 0.42 },
  { strips: 10, spawnGap: 2.7, wind: 0.27, birds: 0.55, towers: 0.55 },
  { strips: 12, spawnGap: 2.4, wind: 0.36, birds: 0.70, towers: 0.68 },
  { strips: 14, spawnGap: 2.1, wind: 0.46, birds: 0.85, towers: 0.80 },
];
export function waveSpec(n) {
  if (n <= WAVES.length) return WAVES[n - 1];
  const last = WAVES[WAVES.length - 1];
  return { ...last, strips: last.strips + (n - WAVES.length) * 2,
           spawnGap: Math.max(1.7, last.spawnGap - (n - WAVES.length) * 0.08),
           wind: Math.min(0.65, last.wind + (n - WAVES.length) * 0.04) };
}
export const FIELD_COLORS = ['#7fae4c', '#a8bf57', '#d9b45b', '#6d9c46', '#c99a4a', '#8fbc5e'];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
