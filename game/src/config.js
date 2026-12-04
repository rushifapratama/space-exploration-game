// STARLIGHT DRIFT — shared tuning numbers for the whole game.
//
// One place for every constant the other modules read, so a balance change
// never means hunting through the physics, the world and the renderer.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2600;

// The ship: how fast it turns, how hard it pushes, how much it drifts.
export const SHIP_TURN_SPEED = 3.4; // radians per second
export const SHIP_THRUST = 240; // pixels per second squared
export const SHIP_MAX_SPEED = 330; // pixels per second
export const SHIP_DRAG = 0.22; // velocity kept per second is e^-drag
export const SHIP_RADIUS = 14;

// Fuel: what a full tank holds and what burns it.
export const FUEL_MAX = 100;
export const FUEL_BURN_THRUST = 4.0; // per second of thrust
export const FUEL_BURN_BRAKE = 3.0; // per second of retro burn
export const FUEL_CELL_VALUE = 15; // fuel a drifting cell restores
export const FUEL_LOW_WARN = 25; // fuel at or below this turns the gauge red

// Scanning and surveying: how close you must be, and what it pays.
export const SCAN_RANGE = 320;
export const SCAN_COOLDOWN = 0.8; // seconds between scans
export const SCAN_DATA = 2; // survey data a scan alone is worth
export const SURVEY_RANGE = 150;
export const SURVEY_MAX_SPEED = 60; // must be slower than this to survey
export const SURVEY_SECONDS = 1.5; // the channel a survey takes

// The mission clock: one sol is this many real seconds; the mission ends
// when the sol counter passes MISSION_SOL_LIMIT.
export const SOL_SECONDS = 45;
export const MISSION_SOL_LIMIT = 10;
export const DATA_GOAL = 150;

// The world: how many of each thing a fresh sector holds.
export const PLANET_COUNT = 8;
export const ANOMALY_COUNT = 3;
export const FUEL_CELL_COUNT = 6;

// Screens the game can be on.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'playing';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';
