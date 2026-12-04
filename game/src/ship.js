// STARLIGHT DRIFT — the survey ship: thrust, turn, drift and brake.
//
// The ship is a point with a heading and a velocity. Thrust pushes along the
// heading, drag bleeds speed slowly so a burn keeps carrying you, and the
// retro brake pushes against the velocity. Nothing here knows about planets
// or screens: it only flies.

import {
  SHIP_DRAG,
  SHIP_MAX_SPEED,
  SHIP_RADIUS,
  SHIP_THRUST,
  SHIP_TURN_SPEED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';

/** A fresh ship, docked at the home base, nose pointing into the sector. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: SHIP_RADIUS,
    thrusting: false,
    braking: false,
  };
}

/** Turn the ship toward `targetAngle`, at most turnSpeed * dt radians. */
export function turnToward(ship, targetAngle, dt) {
  let diff = targetAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = SHIP_TURN_SPEED * dt;
  ship.angle += Math.max(-step, Math.min(step, diff));
}

/** One physics step: rotate, burn, drag, move, and bounce off the sector edge. */
export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  ship.braking = false;
  if (input.left) ship.angle -= SHIP_TURN_SPEED * dt;
  if (input.right) ship.angle += SHIP_TURN_SPEED * dt;
  if (input.thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
    ship.thrusting = true;
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      ship.vx -= (ship.vx / speed) * SHIP_THRUST * 0.8 * dt;
      ship.vy -= (ship.vy / speed) * SHIP_THRUST * 0.8 * dt;
      ship.braking = true;
    }
  }
  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector has an edge: bounce off it softly, never leave it.
  if (ship.x < ship.radius) { ship.x = ship.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - ship.radius) { ship.x = WORLD_WIDTH - ship.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < ship.radius) { ship.y = ship.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - ship.radius) { ship.y = WORLD_HEIGHT - ship.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

/** Current speed, in pixels per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
