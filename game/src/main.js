// STARLIGHT DRIFT — the controller: the game state, the loop, and the rules.
//
// It owns the mission: fuel burns, the sol clock runs, scans and surveys pay
// out, the ship wins by charting the sector or loses by running dry or out
// of time. The renderer only draws this state; the input only feeds it.

import {
  DATA_GOAL,
  FUEL_BURN_BRAKE,
  FUEL_BURN_THRUST,
  FUEL_CELL_VALUE,
  FUEL_MAX,
  MISSION_SOL_LIMIT,
  SCAN_COOLDOWN,
  SCAN_DATA,
  SCAN_RANGE,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_WIN,
  SOL_SECONDS,
  SURVEY_MAX_SPEED,
  SURVEY_RANGE,
  SURVEY_SECONDS,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { generateSector, nearestBody } from './world.js';
import { createShip, shipSpeed, stepShip, turnToward } from './ship.js';
import { drawGame } from './render.js';
import { createInput } from './input.js';
import { addLogEntry, createLog } from './log.js';
import {
  isMuted,
  playBlip,
  playDiscovery,
  playLose,
  playPickup,
  playScan,
  playWin,
  startThrustSound,
  stopThrustSound,
  toggleMute,
  unlockAudio,
} from './audio.js';
import { stageShot } from './shots.js';

/** A fresh mission in a fresh sector dealt from `seed`. */
export function createGame(seed) {
  const sector = generateSector(seed);
  const ship = createShip(sector.base.x + sector.base.radius + 70, sector.base.y);
  const game = {
    screen: SCREEN_TITLE,
    seed,
    sector,
    ship,
    fuel: FUEL_MAX,
    data: 0,
    credits: 0,
    sol: 0,
    time: 0,
    scanCooldown: 0,
    survey: null,
    banner: null,
    log: createLog(),
    waypoint: null,
    particles: [],
    nearest: null,
    camera: { x: ship.x, y: ship.y },
    paused: false,
    docked: false,
    loseReason: null,
    stats: { scanned: 0, surveyed: 0, fuelCells: 0 },
  };
  game.nearest = nearestBody(sector, ship.x, ship.y);
  addLogEntry(game.log, 0, 'system', 'Mission brief: chart 150 survey data before Sol 10.');
  addLogEntry(game.log, 0, 'system', 'Haven Dock is home — refuel there, and watch the gauge.');
  return game;
}

/** Show a centre banner for a few seconds: a discovery that lands. */
function showBanner(game, text, sub) {
  game.banner = { text, sub, age: 0 };
}

/** The mission is won: the sector is charted. */
function winMission(game) {
  if (game.screen !== SCREEN_PLAY) return;
  game.screen = SCREEN_WIN;
  game.survey = null;
  game.banner = null;
  stopThrustSound();
  playWin();
  addLogEntry(game.log, game.sol, 'system', `Sector charted — ${game.data} data, ${game.credits} credits. Mission complete.`);
}

/** The mission is lost: stranded, or out of time. */
function loseMission(game, reason) {
  if (game.screen !== SCREEN_PLAY) return;
  game.screen = SCREEN_OVER;
  game.loseReason = reason;
  game.survey = null;
  game.banner = null;
  stopThrustSound();
  playLose();
  addLogEntry(
    game.log,
    game.sol,
    'system',
    reason === 'stranded' ? 'Fuel exhausted — the Kestrel drifts, waiting for rescue.' : 'The mission window closed. The sector stays uncharted.',
  );
}

function checkWin(game) {
  if (game.data >= DATA_GOAL) winMission(game);
}

/** Scan the nearest world, when one is close enough and the scanner is ready. */
function scanNearest(game) {
  if (game.screen !== SCREEN_PLAY || game.paused || game.scanCooldown > 0) return;
  const near = game.nearest;
  if (near === null || near.edgeDistance > SCAN_RANGE) return;
  const body = near.body;
  if (body.scanned) return;
  body.scanned = true;
  game.stats.scanned += 1;
  game.data += SCAN_DATA;
  game.scanCooldown = SCAN_COOLDOWN;
  playScan();
  addLogEntry(game.log, game.sol, 'scan', `Scanned ${body.name} — ${body.kind}, ${body.data} data here.`);
  showBanner(game, `SCANNED: ${body.name.toUpperCase()}`, `${body.kind} · ${body.data} survey data waiting`);
  checkWin(game);
}

/** Begin a survey of the nearest world, when close and slow enough. */
function surveyNearest(game) {
  if (game.screen !== SCREEN_PLAY || game.paused || game.survey !== null) return;
  const near = game.nearest;
  if (near === null || near.edgeDistance > SURVEY_RANGE) return;
  const body = near.body;
  if (body.surveyed) {
    addLogEntry(game.log, game.sol, 'system', `${body.name} is already surveyed — nothing new here.`);
    return;
  }
  if (shipSpeed(game.ship) > SURVEY_MAX_SPEED) {
    showBanner(game, 'TOO FAST TO SURVEY', 'Brake with S / ↓, then press E');
    return;
  }
  game.survey = { body, elapsed: 0 };
  game.ship.vx = 0;
  game.ship.vy = 0;
  playBlip();
}

/** Finish a survey: the data, the credits, the log line, the banner. */
function completeSurvey(game) {
  const body = game.survey.body;
  game.survey = null;
  body.surveyed = true;
  game.stats.surveyed += 1;
  game.data += body.data;
  game.credits += body.credits;
  playDiscovery();
  addLogEntry(game.log, game.sol, 'survey', `Surveyed ${body.name} (+${body.data} data, +${body.credits} CR) — ${body.line}`);
  showBanner(game, `DISCOVERED: ${body.name.toUpperCase()}`, `+${body.data} survey data · +${body.credits} credits`);
  checkWin(game);
}

/** One rules step: the clock, the ship, the fuel, the pickups, the dock. */
export function stepGame(game, input, dt) {
  game.time += dt;
  if (game.banner !== null) {
    game.banner.age += dt;
    if (game.banner.age > 3.8) game.banner = null;
  }
  if (game.screen !== SCREEN_PLAY || game.paused) return;
  game.sol += dt / SOL_SECONDS;
  if (game.sol >= MISSION_SOL_LIMIT) {
    loseMission(game, 'time');
    return;
  }
  if (game.scanCooldown > 0) game.scanCooldown -= dt;

  // A survey anchors the ship while its channel runs.
  if (game.survey !== null) {
    game.survey.elapsed += dt;
    if (game.survey.elapsed >= SURVEY_SECONDS) completeSurvey(game);
  } else {
    // A waypoint steers itself; any manual key cancels it.
    let drive = input;
    if (game.waypoint !== null) {
      const manual = input.left || input.right || input.thrust || input.brake;
      if (manual) {
        game.waypoint = null;
      } else {
        const dx = game.waypoint.x - game.ship.x;
        const dy = game.waypoint.y - game.ship.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 50) {
          game.waypoint = null;
        } else {
          const desired = Math.atan2(dy, dx);
          const before = game.ship.angle;
          turnToward(game.ship, desired, dt);
          const turned = game.ship.angle - before;
          const aligned = Math.abs(((desired - game.ship.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.5;
          const speed = shipSpeed(game.ship);
          drive = {
            left: turned < -0.001,
            right: turned > 0.001,
            thrust: aligned && (dist > 120 || speed < 60),
            brake: dist < 140 && speed > 40,
          };
        }
      }
    }
    const canThrust = game.fuel > 0;
    stepShip(game.ship, { ...drive, thrust: drive.thrust && canThrust }, dt);
    if (game.ship.thrusting) {
      game.fuel = Math.max(0, game.fuel - FUEL_BURN_THRUST * dt);
      spawnExhaust(game);
    }
    if (game.ship.braking) {
      game.fuel = Math.max(0, game.fuel - FUEL_BURN_BRAKE * dt);
    }
    if (game.fuel <= 0 && shipSpeed(game.ship) < 8) {
      loseMission(game, 'stranded');
      return;
    }
  }

  // Fuel cells: drift over one and its tank is yours.
  for (const cell of game.sector.fuelCells) {
    if (cell.taken) continue;
    if (Math.hypot(cell.x - game.ship.x, cell.y - game.ship.y) < 34) {
      cell.taken = true;
      game.fuel = Math.min(FUEL_MAX, game.fuel + FUEL_CELL_VALUE);
      game.stats.fuelCells += 1;
      playPickup();
      addLogEntry(game.log, game.sol, 'fuel', `Fuel cell recovered (+${FUEL_CELL_VALUE} fuel).`);
    }
  }

  // Docking at Haven Dock refills the tank, once per visit.
  const base = game.sector.base;
  const baseDist = Math.hypot(base.x - game.ship.x, base.y - game.ship.y);
  if (baseDist < base.radius + 24 && shipSpeed(game.ship) < 40) {
    if (!game.docked) {
      game.docked = true;
      game.fuel = FUEL_MAX;
      playPickup();
      addLogEntry(game.log, game.sol, 'fuel', 'Docked at Haven Dock — tanks refilled, systems checked.');
      showBanner(game, 'DOCKED AT HAVEN DOCK', 'Tanks full — the sector is waiting');
    }
  } else if (baseDist > base.radius + 120) {
    game.docked = false;
  }

  game.nearest = nearestBody(game.sector, game.ship.x, game.ship.y);

  // Exhaust particles fade out.
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const particle = game.particles[i];
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.life <= 0) game.particles.splice(i, 1);
  }

  // The camera chases the ship and never leaves the sector.
  const targetX = Math.max(VIEW_WIDTH / 2, Math.min(WORLD_WIDTH - VIEW_WIDTH / 2, game.ship.x));
  const targetY = Math.max(VIEW_HEIGHT / 2, Math.min(WORLD_HEIGHT - VIEW_HEIGHT / 2, game.ship.y));
  game.camera.x += (targetX - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (targetY - game.camera.y) * Math.min(1, dt * 4);
}

/** A puff of exhaust behind the ship while it burns. */
function spawnExhaust(game) {
  const ship = game.ship;
  const backX = ship.x - Math.cos(ship.angle) * 16;
  const backY = ship.y - Math.sin(ship.angle) * 16;
  game.particles.push({
    x: backX,
    y: backY,
    vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
    vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
    life: 0.45,
    maxLife: 0.45,
    colour: Math.random() < 0.5 ? '#ffb13c' : '#ff7a3c',
  });
  if (game.particles.length > 120) game.particles.splice(0, game.particles.length - 120);
}

/** A seed from the URL, or a fresh random one. */
function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw !== null && /^\d+$/.test(raw)) return Number(raw) % 2147483647;
  return Math.floor(Math.random() * 2147483647);
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let game = createGame(seedFromUrl());

const input = createInput(canvas, {
  onGesture: () => unlockAudio(),
  onStart: () => {
    unlockAudio();
    if (game.screen === SCREEN_TITLE) {
      game.screen = SCREEN_PLAY;
      playBlip();
      addLogEntry(game.log, game.sol, 'system', 'Kestrel away — the Veyl Sector is yours to chart.');
    }
  },
  onScan: () => scanNearest(game),
  onSurvey: () => surveyNearest(game),
  onRestart: () => {
    if (game.screen === SCREEN_WIN || game.screen === SCREEN_OVER) {
      game = createGame(game.seed);
      game.screen = SCREEN_PLAY;
      playBlip();
    }
  },
  onPause: () => {
    if (game.screen === SCREEN_PLAY) game.paused = !game.paused;
  },
  onMute: () => {
    toggleMute();
  },
  onClick: (x, y) => {
    unlockAudio();
    if (game.screen === SCREEN_TITLE) {
      game.screen = SCREEN_PLAY;
      playBlip();
      addLogEntry(game.log, game.sol, 'system', 'Kestrel away — the Veyl Sector is yours to chart.');
      return;
    }
    if (game.screen !== SCREEN_PLAY || game.paused) return;
    // A click on a world in scan range scans it; anywhere else sets a waypoint.
    const worldX = game.camera.x - VIEW_WIDTH / 2 + x;
    const worldY = game.camera.y - VIEW_HEIGHT / 2 + y;
    const near = game.nearest;
    if (near !== null && near.edgeDistance < SCAN_RANGE) {
      const body = near.body;
      const clickedBody = Math.hypot(body.x - worldX, body.y - worldY) < body.radius + 24;
      if (clickedBody) {
        scanNearest(game);
        return;
      }
    }
    game.waypoint = { x: worldX, y: worldY };
  },
});

/** The frame loop: fixed small steps, then one draw. */
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const held = input.held();
  stepGame(game, held, dt);
  if (game.screen === SCREEN_PLAY && !game.paused) {
    if (game.ship.thrusting) startThrustSound();
    else stopThrustSound();
  } else {
    stopThrustSound();
  }
  drawGame(ctx, game, game.camera);
  requestAnimationFrame(frame);
}

// A staged screenshot (?shot=start|play|play2|end) plays the real rules
// forward from a fresh sector, then stops the loop's clock for the shot.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName !== null) {
  const driver = {
    game,
    step: (drive, dt) => stepGame(game, drive, dt),
    scan: () => scanNearest(game),
    survey: () => surveyNearest(game),
    start: () => {
      game.screen = SCREEN_PLAY;
    },
  };
  stageShot(shotName, driver);
  window.__driftShotDone = true;
}

requestAnimationFrame(frame);

/** The test hook: state for the play-test, and the game itself. */
window.__drift = {
  get game() {
    return game;
  },
  state() {
    return {
      screen: game.screen,
      seed: game.seed,
      fuel: Math.round(game.fuel * 10) / 10,
      data: game.data,
      credits: game.credits,
      sol: Math.round(game.sol * 100) / 100,
      logEntries: game.log.entries.length,
      scanned: game.stats.scanned,
      surveyed: game.stats.surveyed,
      fuelCells: game.stats.fuelCells,
      ship: {
        x: Math.round(game.ship.x),
        y: Math.round(game.ship.y),
        speed: Math.round(shipSpeed(game.ship)),
      },
      banner: game.banner === null ? null : game.banner.text,
      survey: game.survey === null ? null : game.survey.body.name,
      waypoint: game.waypoint,
      muted: isMuted(),
    };
  },
  start() {
    if (game.screen === SCREEN_TITLE) game.screen = SCREEN_PLAY;
  },
  restart() {
    game = createGame(game.seed);
    game.screen = SCREEN_PLAY;
  },
};
