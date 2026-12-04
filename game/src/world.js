// STARLIGHT DRIFT — the sector: every planet, anomaly, wreck and fuel cell
// a mission can visit, dealt from a seed so the same seed is the same sky.
//
// A body is a place worth reaching: a name, a kind, a colour, a survey value
// in data and credits, and the line the log prints when it is surveyed.

import { ANOMALY_COUNT, FUEL_CELL_COUNT, PLANET_COUNT, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { makeRng } from './random.js';

// Original names, written for this game — no borrowed worlds.
const PLANET_NAMES = [
  { name: 'Aureline', kind: 'golden desert', base: '#d9a441', accent: '#8a5a1d' },
  { name: 'Bracken', kind: 'storm jungle', base: '#4f9e57', accent: '#1d5c33' },
  { name: 'Cindrel', kind: 'volcanic shard', base: '#c65a2e', accent: '#5e1a0a' },
  { name: 'Duskmere', kind: 'ocean world', base: '#3f7fb8', accent: '#16365c' },
  { name: 'Emberfall', kind: 'ash plains', base: '#a8584a', accent: '#4a2320' },
  { name: 'Frosthollow', kind: 'ice shell', base: '#a8c8d8', accent: '#4a7086' },
  { name: 'Glimmerdeep', kind: 'crystal flats', base: '#9a7fc9', accent: '#4a2f7a' },
  { name: 'Holloway', kind: 'barren rock', base: '#8d8578', accent: '#4a4438' },
];

const ANOMALY_NAMES = [
  { name: 'Whisper Signal', kind: 'anomaly', base: '#7fe0d4', accent: '#1f7a6e' },
  { name: 'Ghost Echo', kind: 'anomaly', base: '#e0a7ff', accent: '#7a3fa0' },
  { name: 'Pale Beacon', kind: 'anomaly', base: '#ffd27f', accent: '#a06a1f' },
];

const SURVEY_LINES = {
  'golden desert': 'Buried dune cities hum under the sand — a lost survey grid, intact.',
  'storm jungle': 'Lightning forests hide a seed vault. The canopy sings in the wind.',
  'volcanic shard': 'Lava tubes hold crystal veins worth a fortune to the Guild.',
  'ocean world': 'A reef the size of a continent. Something below it answers the scan.',
  'ash plains': 'A fallen sky-ship, half buried. Its log names a route nobody charted.',
  'ice shell': 'Warm water under the ice — and lights moving in it, slow and old.',
  'crystal flats': 'The ground itself is a circuit. It wakes when the scanner passes.',
  'barren rock': 'A crater lake of liquid metal. The readings make no sense, in a good way.',
  anomaly: 'A signal with no sender, repeating a prime-number lullaby.',
  derelict: 'The drifting hulk of the surveyor IKAROS — her crew log, her charts, her name.',
  star: 'The heart of the sector: a young blue star, still learning to burn.',
};

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Deal one fresh sector from `seed` and return its bodies, pickups and base. */
export function generateSector(seed) {
  const rng = makeRng(seed);
  const bodies = [];
  const placed = [{ x: 420, y: WORLD_HEIGHT / 2, radius: 90 }]; // the home base

  function farFromOthers(x, y, radius) {
    return placed.every((other) => distanceBetween({ x, y }, other) > radius + other.radius + 260);
  }

  // The sector's star, a landmark in the far corner and a survey site itself.
  const star = {
    id: 'star',
    name: 'Solenne',
    kind: 'star',
    base: '#ffd27f',
    accent: '#ff9a3d',
    x: WORLD_WIDTH - 420,
    y: 420,
    radius: 110,
    data: 14,
    credits: 40,
    scanned: false,
    surveyed: false,
    ring: false,
    craters: [],
    line: SURVEY_LINES.star,
  };
  bodies.push(star);
  placed.push(star);

  // Planets, spread so no two crowd each other.
  const names = [...PLANET_NAMES];
  for (let index = 0; index < PLANET_COUNT; index += 1) {
    let x = 0;
    let y = 0;
    let radius = 0;
    let tries = 0;
    do {
      x = rng.range(500, WORLD_WIDTH - 500);
      y = rng.range(350, WORLD_HEIGHT - 350);
      radius = rng.range(46, 88);
      tries += 1;
    } while (!farFromOthers(x, y, radius) && tries < 200);
    const pick = names.splice(Math.floor(rng.next() * names.length), 1)[0];
    const craters = [];
    const craterCount = rng.int(3, 7);
    for (let c = 0; c < craterCount; c += 1) {
      craters.push({ angle: rng.range(0, Math.PI * 2), dist: rng.range(0.15, 0.75), size: rng.range(0.08, 0.2) });
    }
    bodies.push({
      id: `planet-${index}`,
      name: pick.name,
      kind: pick.kind,
      base: pick.base,
      accent: pick.accent,
      x,
      y,
      radius,
      data: rng.int(12, 20),
      credits: rng.int(20, 55),
      scanned: false,
      surveyed: false,
      ring: rng.next() < 0.35,
      ringTilt: rng.range(-0.5, 0.5),
      craters,
      line: SURVEY_LINES[pick.kind],
    });
    placed.push({ x, y, radius });
  }

  // Anomalies: small, bright, worth more data than a planet.
  for (let index = 0; index < ANOMALY_COUNT; index += 1) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rng.range(450, WORLD_WIDTH - 450);
      y = rng.range(300, WORLD_HEIGHT - 300);
      tries += 1;
    } while (!farFromOthers(x, y, 26) && tries < 200);
    const pick = ANOMALY_NAMES[index];
    bodies.push({
      id: `anomaly-${index}`,
      name: pick.name,
      kind: pick.kind,
      base: pick.base,
      accent: pick.accent,
      x,
      y,
      radius: 26,
      data: rng.int(22, 28),
      credits: rng.int(30, 60),
      scanned: false,
      surveyed: false,
      ring: false,
      craters: [],
      line: SURVEY_LINES.anomaly,
    });
    placed.push({ x, y, radius: 26 });
  }

  // The derelict: one wreck, the richest single survey in the sector.
  let wreckX = 0;
  let wreckY = 0;
  let tries = 0;
  do {
    wreckX = rng.range(600, WORLD_WIDTH - 600);
    wreckY = rng.range(400, WORLD_HEIGHT - 400);
    tries += 1;
  } while (!farFromOthers(wreckX, wreckY, 30) && tries < 200);
  bodies.push({
    id: 'derelict',
    name: 'IKAROS Wreck',
    kind: 'derelict',
    base: '#b8c4cc',
    accent: '#5a6a76',
    x: wreckX,
    y: wreckY,
    radius: 30,
    data: 30,
    credits: 90,
    scanned: false,
    surveyed: false,
    ring: false,
    craters: [],
    line: SURVEY_LINES.derelict,
  });
  placed.push({ x: wreckX, y: wreckY, radius: 30 });

  // Fuel cells drifting between the worlds, for a pilot who plans badly.
  const fuelCells = [];
  for (let index = 0; index < FUEL_CELL_COUNT; index += 1) {
    fuelCells.push({
      x: rng.range(350, WORLD_WIDTH - 350),
      y: rng.range(300, WORLD_HEIGHT - 300),
      taken: false,
      phase: rng.range(0, Math.PI * 2),
    });
  }

  // The starfield: three parallax layers, dealt once per sector.
  const starLayers = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const stars = [];
    const count = 90 + layer * 60;
    for (let s = 0; s < count; s += 1) {
      stars.push({
        x: rng.range(0, WORLD_WIDTH),
        y: rng.range(0, WORLD_HEIGHT),
        size: rng.range(0.6, 1.4 + layer * 0.5),
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
    starLayers.push({ depth: 0.25 + layer * 0.25, stars });
  }

  // Nebulae: soft coloured clouds that make the dark read as a place.
  const nebulae = [];
  const nebulaColours = ['rgba(90,60,160,0.10)', 'rgba(30,120,130,0.09)', 'rgba(180,90,50,0.08)', 'rgba(60,90,180,0.09)'];
  for (let n = 0; n < 7; n += 1) {
    nebulae.push({
      x: rng.range(300, WORLD_WIDTH - 300),
      y: rng.range(250, WORLD_HEIGHT - 250),
      radius: rng.range(320, 620),
      colour: nebulaColours[n % nebulaColours.length],
    });
  }

  return {
    seed,
    base: { x: 420, y: WORLD_HEIGHT / 2, radius: 70, name: 'Haven Dock' },
    bodies,
    fuelCells,
    starLayers,
    nebulae,
  };
}

/** The nearest body to (x, y), or null when nothing is near at all. */
export function nearestBody(sector, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const body of sector.bodies) {
    const d = distanceBetween(body, { x, y }) - body.radius;
    if (d < bestDistance) {
      bestDistance = d;
      best = body;
    }
  }
  return best === null ? null : { body: best, edgeDistance: bestDistance };
}
