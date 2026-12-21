// World state and rules: the duster, crop strips, refill rings, hazards.
import { PLANE, TANK, SCORE, waveSpec, clamp } from './config.js';

let seed = 7;
export function reseed(n) { seed = n >>> 0 || 7; }
function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

export function newGame() {
  return {
    mode: 'menu', time: 0, distance: 0, shake: 0, flash: '',
    plane: { x: 0, alt: 0.34, knots: PLANE.cruiseKnots, throttle: 0.55,
             bank: 0, pitch: 0, heading: 90, spraying: false },
    tank: TANK.capacity, fuel: 100, hull: 100,
    score: 0, combo: 0, bestCombo: 0, covered: 0, missed: 0,
    wave: 1, stripsLeft: waveSpec(1).strips, waveMsg: 0,
    wind: 0, gustT: 0, spawnT: 1.2, ringT: 9,
    strips: [], rings: [], hazards: [], birds: [], puffs: [], popups: [],
    overReason: '',
  };
}

export function startWave(g, n) {
  g.wave = n;
  g.stripsLeft = waveSpec(n).strips;
  g.waveMsg = 2.6;
  g.spawnT = Math.min(g.spawnT, 1.4);
}

function spawnStrip(g) {
  const lane = (rand() * 2 - 1) * 0.72;
  g.strips.push({ lane, z: 1, width: 0.30, done: false, judged: false, hue: pick([0, 1, 2]) });
}
function spawnRing(g) {
  g.rings.push({ x: (rand() * 2 - 1) * 0.55, alt: 0.30 + rand() * 0.38, z: 1, judged: false });
}
function spawnHazard(g, spec) {
  const kind = pick(['windmill', 'barn', 'pylon', 'silo']);
  const side = rand() < 0.5 ? -1 : 1;
  g.hazards.push({ kind, x: side * (0.35 + rand() * 0.75), z: 1,
                   height: kind === 'barn' ? 0.22 : 0.42 + rand() * 0.25, judged: false, spin: rand() * 6 });
}
function spawnBirds(g) {
  const x = (rand() * 2 - 1) * 0.8, alt = 0.35 + rand() * 0.45;
  const flock = [];
  for (let i = 0; i < 5; i++) flock.push({ dx: (i % 3 - 1) * 0.09, dy: Math.floor(i / 3) * 0.06, ph: rand() * 6 });
  g.birds.push({ x, alt, z: 1, flock, judged: false });
}

function popup(g, text, color) { g.popups.push({ text, color, t: 0 }); }

export function update(g, dt, input, sfx) {
  const p = g.plane, spec = waveSpec(g.wave);
  g.time += dt;
  if (g.waveMsg > 0) g.waveMsg -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);

  // Throttle and speed. Slow and low is where a duster lives, stall is not.
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  const targetKnots = PLANE.minKnots + p.throttle * (PLANE.maxKnots - PLANE.minKnots);
  p.knots += (targetKnots - p.knots) * Math.min(1, dt * 1.6);
  const stalling = p.knots < PLANE.stallKnots;

  // Steering: bank slides you sideways, pitch climbs or drops you.
  const steerX = input.steerX, steerY = input.steerY;
  p.bank += ((steerX * 0.85) - p.bank) * Math.min(1, dt * 7);
  p.pitch += ((-steerY * 0.55) - p.pitch) * Math.min(1, dt * 7);
  g.gustT -= dt;
  if (g.gustT <= 0) { g.gustT = 2.5 + rand() * 3; g.wind = (rand() * 2 - 1) * spec.wind; }
  p.x = clamp(p.x + (p.bank * 0.85 + g.wind * 0.35) * dt, -1.05, 1.05);
  p.alt = clamp(p.alt + (-steerY * 0.42 - (stalling ? 0.30 : 0)) * dt, 0.03, 1);
  p.heading = (p.heading + p.bank * 14 * dt + 360) % 360;
  g.distance += p.knots * dt * 0.02;
  g.fuel -= TANK.fuelDrain * dt * (0.6 + p.throttle);
  if (stalling) g.flash = 'STALL — throttle up (W)';
  else if (g.tank <= 0) g.flash = 'Tank dry — fly a blue refill ring';
  else if (g.fuel < 18) g.flash = 'Fuel low — fly a blue refill ring';
  else g.flash = '';

  // Spraying only counts low, where the mist actually lands on the crop.
  p.spraying = input.spray && g.tank > 0;
  if (p.spraying) {
    g.tank = Math.max(0, g.tank - TANK.sprayDrain * dt);
    for (let i = 0; i < 3; i++)
      g.puffs.push({ x: p.x + (rand() - 0.5) * 0.16, alt: p.alt - 0.05, z: 0.02, t: 0 });
    if (sfx) sfx.spray();
  }
  g.puffs = g.puffs.filter((q) => (q.t += dt) < 0.9 && (q.z -= dt * 0.55) > -0.25);
  g.popups = g.popups.filter((q) => (q.t += dt) < 1.6);

  // Spawning, paced by the wave table.
  g.spawnT -= dt;
  if (g.spawnT <= 0) {
    g.spawnT = spec.spawnGap * (90 / p.knots) * (0.85 + rand() * 0.3);
    if (g.stripsLeft > 0 || g.strips.some((s) => !s.judged)) spawnStrip(g);
    if (rand() < spec.towers) spawnHazard(g, spec);
    if (rand() < spec.birds * 0.55) spawnBirds(g);
  }
  g.ringT -= dt;
  if (g.ringT <= 0) { g.ringT = 11 + rand() * 5; spawnRing(g); }

  const dz = dt * (p.knots / 92) * 0.34;
  for (const s of g.strips) {
    s.z -= dz;
    if (!s.judged && s.z <= 0.03) {
      s.judged = true;
      const onLane = Math.abs(p.x - s.lane) < s.width;
      if (onLane && p.alt < PLANE.sprayCeiling && p.spraying) {
        s.done = true; g.covered++; g.combo++; g.bestCombo = Math.max(g.bestCombo, g.combo);
        const pts = SCORE.strip + (g.combo - 1) * 20;
        g.score += pts; popup(g, `+${pts} strip covered`, '#b6f09a');
        if (sfx) sfx.chime(g.combo);
        if (--g.stripsLeft <= 0) {
          g.score += SCORE.waveBonus; g.fuel = Math.min(100, g.fuel + 35);
          popup(g, `Field done +${SCORE.waveBonus}`, '#ffd76a');
          startWave(g, g.wave + 1);
        }
      } else {
        g.missed++; g.combo = 0;
        popup(g, onLane ? (p.alt >= PLANE.sprayCeiling ? 'too high, mist blew off' : 'no spray on it') : 'strip missed', '#ffb08a');
        if (sfx) sfx.miss();
      }
    }
  }
  g.strips = g.strips.filter((s) => s.z > -0.18);

  for (const r of g.rings) {
    r.z -= dz;
    if (!r.judged && r.z <= 0.03) {
      r.judged = true;
      if (Math.abs(p.x - r.x) < 0.30 && Math.abs(p.alt - r.alt) < 0.30) {
        g.tank = TANK.capacity; g.fuel = Math.min(100, g.fuel + 45);
        g.score += SCORE.ring; popup(g, 'tank + fuel topped up', '#9ad7ff');
        if (sfx) sfx.refill();
      }
    }
  }
  g.rings = g.rings.filter((r) => r.z > -0.18);

  for (const h of g.hazards) {
    h.z -= dz; h.spin += dt * 2.4;
    if (!h.judged && h.z <= 0.03) {
      h.judged = true;
      if (Math.abs(p.x - h.x) < 0.17 && p.alt < h.height) {
        g.hull -= 26; g.shake = 1; g.combo = 0;
        popup(g, `clipped the ${h.kind}!`, '#ff9a8a');
        if (sfx) sfx.thud();
      } else if (Math.abs(p.x - h.x) < 0.34 && p.alt < h.height + 0.12) {
        g.score += SCORE.nearMiss; popup(g, `near miss +${SCORE.nearMiss}`, '#ffe9a8');
      }
    }
  }
  g.hazards = g.hazards.filter((h) => h.z > -0.18);

  for (const b of g.birds) {
    b.z -= dz * 1.12; b.x += Math.sin(g.time * 1.7 + b.alt * 9) * dt * 0.05;
    if (!b.judged && b.z <= 0.03) {
      b.judged = true;
      if (Math.abs(p.x - b.x) < 0.22 && Math.abs(p.alt - b.alt) < 0.20) {
        g.hull -= 14; g.shake = 0.7; g.combo = 0;
        popup(g, 'bird strike!', '#ff9a8a');
        if (sfx) sfx.thud();
      }
    }
  }
  g.birds = g.birds.filter((b) => b.z > -0.18);

  if (p.alt <= 0.035 && p.knots > 118) { g.hull -= 30 * dt; g.shake = Math.max(g.shake, 0.4); }
  if (g.hull <= 0) { g.mode = 'end'; g.overReason = 'She came home on a trailer. The wings are fine, mostly.'; }
  else if (g.fuel <= 0) { g.mode = 'end'; g.overReason = 'Out of fuel over the back forty. You glided into the beans.'; }
  return g;
}

// Deterministic scenes for screenshots: same renderer, posed state.
export function poseShot(g, name) {
  g.mode = name === 'menu' ? 'menu' : name === 'end' ? 'end' : 'play';
  g.score = 2840; g.combo = 4; g.bestCombo = 6; g.covered = 17; g.wave = 3;
  g.stripsLeft = 4; g.tank = 62; g.fuel = 71; g.hull = 74; g.wind = 0.22;
  g.plane = { x: -0.08, alt: 0.30, knots: 96, throttle: 0.58, bank: -0.28, pitch: 0.08, heading: 104, spraying: true };
  g.strips = [
    { lane: -0.10, z: 0.16, width: 0.30, done: false, judged: false, hue: 0 },
    { lane: 0.34, z: 0.55, width: 0.30, done: false, judged: false, hue: 1 },
    { lane: -0.48, z: 0.86, width: 0.30, done: false, judged: false, hue: 2 },
  ];
  g.rings = [{ x: 0.44, alt: 0.58, z: 0.58, judged: false }];
  g.hazards = [
    { kind: 'windmill', x: 0.78, z: 0.34, height: 0.55, judged: false, spin: 1.2 },
    { kind: 'barn', x: -0.92, z: 0.62, height: 0.22, judged: false, spin: 0 },
    { kind: 'pylon', x: 0.95, z: 0.80, height: 0.50, judged: false, spin: 0 },
  ];
  g.birds = [{ x: -0.55, alt: 0.62, z: 0.5, judged: false,
               flock: [{ dx: 0, dy: 0, ph: 1 }, { dx: 0.1, dy: 0.05, ph: 2 }, { dx: -0.1, dy: 0.05, ph: 3 }] }];
  for (let i = 0; i < 26; i++)
    g.puffs.push({ x: -0.08 + (i % 5 - 2) * 0.05, alt: 0.24 - i * 0.004, z: 0.02 - i * 0.008, t: i * 0.03 });
  if (name === 'end') { g.overReason = 'Out of fuel over the back forty. You glided into the beans.'; g.plane.spraying = false; }
  if (name === 'spray') g.popups = [{ text: '+180 strip covered', color: '#b6f09a', t: 0.2 }];
  return g;
}
