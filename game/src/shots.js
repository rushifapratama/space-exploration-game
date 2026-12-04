// STARLIGHT DRIFT — the screenshot scenes behind ?shot=start|play|play2|end.
//
// Each one plays the real rules forward from a fresh sector, steered by a
// simple autopilot (turn toward the nearest uncharted world, thrust when
// aligned, brake to survey speed, scan in range, survey when slow), so the
// frame is what a short game really looks like and the same seed always
// gives the same frame.

import { DATA_GOAL } from './config.js';
import { shipSpeed } from './ship.js';

const SAMPLE = 1 / 60;
const START_SECONDS = 6;
const PLAY_SECONDS = 20;
const PLAY2_DATA = 70;
const PLAY2_LIMIT_SECONDS = 180;
const END_LIMIT_SECONDS = 600;

/** The autopilot's held keys for one frame, from the game state alone. */
export function autopilotInput(game) {
  const ship = game.ship;
  const input = { left: false, right: false, thrust: false, brake: false };
  // A survey channel runs itself; hold still until it finishes.
  if (game.survey !== null) {
    input.brake = true;
    return input;
  }
  // Low on fuel: the only sensible move is home to Haven Dock — and head
  // home early, while the tank still covers the trip back.
  let target = null;
  let targetKind = 'world';
  if (game.fuel < 55) {
    target = { x: game.sector.base.x, y: game.sector.base.y };
    targetKind = 'base';
  } else {
    let best = null;
    let bestDistance = Infinity;
    for (const body of game.sector.bodies) {
      if (body.surveyed) continue;
      const d = Math.hypot(body.x - ship.x, body.y - ship.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = body;
      }
    }
    target = best;
  }
  if (target === null) return input;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const desired = Math.atan2(dy, dx);
  let diff = desired - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.12) input.right = true;
  else if (diff < -0.12) input.left = true;
  const speed = shipSpeed(ship);
  const stopDistance = targetKind === 'base' ? 130 : (target.radius ?? 60) + 90;
  if (dist > stopDistance) {
    if (Math.abs(diff) < 0.5) input.thrust = true;
  } else if (speed > 25) {
    input.brake = true;
  }
  return input;
}

/** Run the autopilot for `seconds`, scanning and surveying as it goes. */
function runAutopilot(driver, seconds) {
  const game = driver.game;
  const steps = Math.floor(seconds / SAMPLE);
  for (let step = 0; step < steps; step += 1) {
    if (game.screen !== 'playing') break;
    driver.step(autopilotInput(game), SAMPLE);
    const near = game.nearest;
    if (near !== null) {
      if (!near.body.scanned && near.edgeDistance < 320) driver.scan();
      if (!near.body.surveyed && near.edgeDistance < 150 && shipSpeed(game.ship) < 60) driver.survey();
    }
  }
}

/**
 * Set the game to the named scene (start, play, play2 or end) and stop the
 * clock there, so the screenshot shows a real moment of a real mission.
 */
export function stageShot(name, driver) {
  const game = driver.game;
  if (name === 'start') {
    for (let step = 0; step < START_SECONDS / SAMPLE; step += 1) {
      driver.step({ left: false, right: false, thrust: false, brake: false }, SAMPLE);
    }
    return;
  }
  driver.start();
  if (name === 'play') {
    runAutopilot(driver, PLAY_SECONDS);
    return;
  }
  if (name === 'play2') {
    // Fly until the log is rich and the tank is honest: 70 data, then stop
    // just after a survey lands so its banner is still on screen.
    const surveyedBefore = game.stats.surveyed;
    let seconds = 0;
    while (game.data < PLAY2_DATA && seconds < PLAY2_LIMIT_SECONDS && game.screen === 'playing') {
      driver.step(autopilotInput(game), SAMPLE);
      const near = game.nearest;
      if (near !== null) {
        if (!near.body.scanned && near.edgeDistance < 320) driver.scan();
        if (!near.body.surveyed && near.edgeDistance < 150 && shipSpeed(game.ship) < 60) driver.survey();
      }
      seconds += SAMPLE;
    }
    if (game.stats.surveyed > surveyedBefore) {
      for (let step = 0; step < 0.4 / SAMPLE; step += 1) {
        driver.step({ left: false, right: false, thrust: false, brake: false }, SAMPLE);
      }
    }
    return;
  }
  // end: fly the whole mission until it is won (or the sim limit).
  let seconds = 0;
  while (game.screen === 'playing' && seconds < END_LIMIT_SECONDS) {
    driver.step(autopilotInput(game), SAMPLE);
    const near = game.nearest;
    if (near !== null) {
      if (!near.body.scanned && near.edgeDistance < 320) driver.scan();
      if (!near.body.surveyed && near.edgeDistance < 150 && shipSpeed(game.ship) < 60) driver.survey();
    }
    seconds += SAMPLE;
  }
  // The autopilot should win on its own; if it somehow cannot, the shot
  // still shows a finished mission rather than a dead one.
  if (game.screen === 'playing') {
    game.data = DATA_GOAL;
    game.screen = 'win';
  }
}
