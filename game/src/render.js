// STARLIGHT DRIFT — the renderer: everything the player sees, drawn on one
// canvas. The world (nebulae, stars, planets, the ship), the HUD (fuel, data,
// credits, sol, objective), the discovery log, the minimap, and the title,
// win and game-over screens. Nothing here changes game state.

import {
  DATA_GOAL,
  FUEL_LOW_WARN,
  FUEL_MAX,
  MISSION_SOL_LIMIT,
  SCAN_RANGE,
  SURVEY_RANGE,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';
import { formatSol } from './log.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

/** Wrap `text` to lines no wider than `maxWidth` on `ctx`. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** A dark translucent panel with a thin bright edge. */
function panel(ctx, x, y, width, height, alpha = 0.72) {
  ctx.fillStyle = `rgba(8, 14, 26, ${alpha})`;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width, height);
}

/** Draw one planet (or the star, or an anomaly) at world position. */
function drawBody(ctx, body, time) {
  const { x, y, radius } = body;
  if (body.kind === 'star') {
    const glow = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius * 2.6);
    glow.addColorStop(0, 'rgba(255, 220, 130, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 170, 70, 0.28)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(x - radius * 0.25, y - radius * 0.25, radius * 0.1, x, y, radius);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, body.base);
    core.addColorStop(1, body.accent);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (body.kind === 'anomaly') {
    const pulse = 0.75 + Math.sin(time * 3 + x) * 0.25;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, radius * 2.2);
    glow.addColorStop(0, body.base);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.45 * pulse;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.6);
    ctx.fillStyle = body.base;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.8);
    ctx.lineTo(radius * 0.5, 0);
    ctx.lineTo(0, radius * 0.8);
    ctx.lineTo(-radius * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = body.base;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, radius * (1.25 + 0.15 * Math.sin(time * 3)), 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  if (body.kind === 'derelict') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#5a6a76';
    ctx.fillRect(-radius, -radius * 0.32, radius * 2, radius * 0.64);
    ctx.fillStyle = body.base;
    ctx.fillRect(-radius * 0.7, -radius * 0.5, radius * 1.1, radius * 0.28);
    ctx.fillStyle = '#e8b13c';
    ctx.fillRect(radius * 0.45, -radius * 0.2, radius * 0.3, radius * 0.4);
    ctx.fillStyle = 'rgba(255, 80, 60, 0.9)';
    ctx.beginPath();
    ctx.arc(-radius * 0.5, 0, 3 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(200, 220, 240, 0.25)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(x, y, radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  // A planet: atmosphere glow, shaded sphere, craters, maybe a ring.
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = body.base;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (body.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(body.ringTilt);
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.7, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const shade = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.1, x, y, radius);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(0.25, body.base);
  shade.addColorStop(1, body.accent);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (const crater of body.craters) {
    const cx = x + Math.cos(crater.angle) * crater.dist * radius;
    const cy = y + Math.sin(crater.angle) * crater.dist * radius;
    ctx.beginPath();
    ctx.arc(cx, cy, crater.size * radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body.surveyed) {
    ctx.strokeStyle = '#7fe0a8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (body.scanned) {
    ctx.strokeStyle = 'rgba(127, 224, 212, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** The home base: a ring station with a blinking dock light. */
function drawBase(ctx, base, time) {
  const { x, y, radius } = base;
  ctx.strokeStyle = '#8fb8e8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(143, 184, 232, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * radius * 0.55, y + Math.sin(angle) * radius * 0.55);
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    ctx.stroke();
  }
  ctx.fillStyle = Math.sin(time * 4) > 0 ? '#ffd27f' : '#8a6a2f';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
}

/** The survey ship: a dart silhouette with a cockpit glint and engine flame. */
function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 16 + Math.sin(time * 40) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flicker - 12, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.7)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flicker - 10, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe8f2';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f6fb8';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-2, -4);
  ctx.lineTo(-2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath();
  ctx.arc(-10, -7, 2.5, 0, Math.PI * 2);
  ctx.arc(-10, 7, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A bar gauge: label, a filled bar, and a "current / max" figure. */
function drawGauge(ctx, x, y, width, label, value, max, fill, warn) {
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#cfe0f5';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  const barX = x + 52;
  const barWidth = width - 52 - 64;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(barX, y - 7, barWidth, 14);
  ctx.fillStyle = warn ? '#ff5a4a' : fill;
  ctx.fillRect(barX, y - 7, barWidth * Math.max(0, Math.min(1, value / max)), 14);
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = warn ? '#ff8a7a' : '#eaf2ff';
  ctx.fillText(`${Math.ceil(value)} / ${max}`, x + width, y);
  ctx.textAlign = 'left';
}

/** The top HUD bar: fuel, survey data, credits, sol and the objective. */
function drawHud(ctx, game) {
  panel(ctx, 0, 0, VIEW_WIDTH, 56, 0.78);
  drawGauge(ctx, 16, 20, 250, 'FUEL', game.fuel, FUEL_MAX, '#ffb13c', game.fuel <= FUEL_LOW_WARN);
  drawGauge(ctx, 282, 20, 250, 'DATA', game.data, DATA_GOAL, '#7fe0a8', false);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#ffd27f';
  ctx.fillText(`◈ ${game.credits} CR`, 548, 20);
  ctx.fillStyle = '#cfe0f5';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`${formatSol(game.sol)} / ${MISSION_SOL_LIMIT}`, 660, 20);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#9fb8d8';
  ctx.textAlign = 'right';
  ctx.fillText(`Objective: chart ${DATA_GOAL} survey data before Sol ${MISSION_SOL_LIMIT}`, VIEW_WIDTH - 16, 20);
  ctx.textAlign = 'left';
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#8aa4c8';
  ctx.fillText('WASD / arrows fly · SPACE scan · E survey · click sets a waypoint · R restart · M sound', 16, 44);
  if (game.fuel <= FUEL_LOW_WARN && game.screen === 'playing') {
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = '#ff8a7a';
    ctx.textAlign = 'right';
    ctx.fillText('LOW FUEL — dock at Haven Dock or grab a fuel cell', VIEW_WIDTH - 16, 44);
    ctx.textAlign = 'left';
  }
}

/** The discovery log panel on the right edge. */
function drawLog(ctx, game) {
  const x = VIEW_WIDTH - 316;
  const y = 68;
  const width = 300;
  const height = 268;
  panel(ctx, x, y, width, height, 0.66);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText('DISCOVERY LOG', x + 12, y + 18);
  ctx.fillStyle = '#5a7a9e';
  ctx.fillRect(x + 12, y + 30, width - 24, 1);
  let lineY = y + 48;
  const shown = game.log.entries.slice(0, 6);
  for (const entry of shown) {
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = entry.kind === 'survey' ? '#7fe0a8' : entry.kind === 'scan' ? '#8fd8ff' : entry.kind === 'fuel' ? '#ffb13c' : '#cfe0f5';
    ctx.fillText(formatSol(entry.sol), x + 12, lineY);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = '#dbe8fa';
    const lines = wrapText(ctx, entry.text, width - 24);
    for (const line of lines.slice(0, 2)) {
      ctx.fillText(line, x + 12, lineY + 14);
      lineY += 14;
    }
    lineY += 16;
    if (lineY > y + height - 8) break;
  }
  if (shown.length === 0) {
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = '#8aa4c8';
    ctx.fillText('Nothing found yet. Fly close to a', x + 12, lineY);
    ctx.fillText('world and press SPACE to scan it.', x + 12, lineY + 15);
  }
}

/** The minimap: the whole sector, the ship, and every world worth reaching. */
function drawMinimap(ctx, game) {
  const x = 16;
  const y = VIEW_HEIGHT - 156;
  const width = 210;
  const height = 140;
  panel(ctx, x, y, width, height, 0.66);
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText('SECTOR MAP', x + 10, y + 14);
  const scaleX = (width - 16) / 3600;
  const scaleY = (height - 26) / 2600;
  const mapX = (wx) => x + 8 + wx * scaleX;
  const mapY = (wy) => y + 20 + wy * scaleY;
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.25)';
  ctx.strokeRect(x + 8.5, y + 20.5, width - 16, height - 28);
  for (const body of game.sector.bodies) {
    ctx.fillStyle = body.surveyed ? '#7fe0a8' : body.scanned ? '#8fd8ff' : body.base;
    ctx.beginPath();
    ctx.arc(mapX(body.x), mapY(body.y), body.kind === 'star' ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd27f';
  ctx.fillRect(mapX(game.sector.base.x) - 3, mapY(game.sector.base.y) - 3, 6, 6);
  ctx.save();
  ctx.translate(mapX(game.ship.x), mapY(game.ship.y));
  ctx.rotate(game.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = '#8aa4c8';
  ctx.fillText('Haven Dock is home — refuel there', x + 10, y + height - 8);
}

/** A big centre banner for a discovery, fading out over a few seconds. */
function drawBanner(ctx, game) {
  if (game.banner === null) return;
  const age = game.banner.age;
  const alpha = age < 0.3 ? age / 0.3 : age > 3.0 ? Math.max(0, 1 - (age - 3.0) / 0.8) : 1;
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.font = `bold 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27f';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 12;
  ctx.fillText(game.banner.text, VIEW_WIDTH / 2, 150);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(game.banner.sub, VIEW_WIDTH / 2, 178);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** The title screen: the game, its promise, and how to play it. */
function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(4, 8, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillStyle = '#eaf2ff';
  ctx.shadowColor = 'rgba(80, 160, 255, 0.9)';
  ctx.shadowBlur = 28;
  ctx.fillText('STARLIGHT DRIFT', VIEW_WIDTH / 2, 190);
  ctx.shadowBlur = 0;
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText('A survey mission across the Veyl Sector', VIEW_WIDTH / 2, 226);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#dbe8fa';
  const lines = [
    'Pilot the survey ship Kestrel. Thrust, drift, and chart the sector:',
    `scan worlds, survey their secrets, and bring home ${DATA_GOAL} survey data`,
    `before Sol ${MISSION_SOL_LIMIT} — without running dry.`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 288 + i * 26));
  panel(ctx, VIEW_WIDTH / 2 - 260, 392, 520, 108, 0.8);
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = '#ffd27f';
  ctx.fillText('HOW TO FLY', VIEW_WIDTH / 2, 414);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = '#dbe8fa';
  ctx.fillText('W / ↑ thrust · A D / ← → turn · S / ↓ retro brake', VIEW_WIDTH / 2, 440);
  ctx.fillText('SPACE scan a nearby world · E survey it (slow down first)', VIEW_WIDTH / 2, 464);
  ctx.fillText('Click anywhere to set a waypoint · dock at Haven Dock to refuel', VIEW_WIDTH / 2, 488);
  const blink = 0.6 + Math.sin(game.time * 3) * 0.4;
  ctx.globalAlpha = blink;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = '#7fe0a8';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_WIDTH / 2, 556);
  ctx.globalAlpha = 1;
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#8aa4c8';
  ctx.fillText(`Sector seed ${game.sector.seed} · every seed deals a new sky`, VIEW_WIDTH / 2, 590);
  ctx.textAlign = 'left';
}

/** The end screens: mission complete, or lost, with the final numbers. */
function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(4, 8, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  const won = game.screen === 'win';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillStyle = won ? '#7fe0a8' : '#ff8a7a';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 16;
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION LOST', VIEW_WIDTH / 2, 200);
  ctx.shadowBlur = 0;
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(
    won
      ? 'The Veyl Sector is charted. The Guild has its map — and your name on it.'
      : game.loseReason === 'stranded'
        ? 'Out of fuel, adrift between the worlds. A rescue tug is on its way.'
        : 'The mission window closed with the sector still uncharted.',
    VIEW_WIDTH / 2,
    240,
  );
  panel(ctx, VIEW_WIDTH / 2 - 250, 290, 500, 190, 0.85);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText('FINAL REPORT', VIEW_WIDTH / 2, 318);
  const rows = [
    ['Survey data', `${game.data} / ${DATA_GOAL}`],
    ['Credits earned', `${game.credits} CR`],
    ['Worlds surveyed', `${game.stats.surveyed} of ${game.sector.bodies.length}`],
    ['Worlds scanned', `${game.stats.scanned}`],
    ['Fuel cells found', `${game.stats.fuelCells}`],
    ['Time flown', `${formatSol(game.sol)} of ${MISSION_SOL_LIMIT} sols`],
  ];
  ctx.font = `15px ${FONT}`;
  rows.forEach(([label, value], i) => {
    const y = 348 + i * 22;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb8d8';
    ctx.fillText(label, VIEW_WIDTH / 2 - 12, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eaf2ff';
    ctx.fillText(value, VIEW_WIDTH / 2 + 12, y);
  });
  const blink = 0.6 + Math.sin(game.time * 3) * 0.4;
  ctx.globalAlpha = blink;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = '#7fe0a8';
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW_WIDTH / 2, 530);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Draw one frame of the game, whatever screen it is on. */
export function drawGame(ctx, game, camera) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const time = game.time;
  ctx.save();
  ctx.translate(-camera.x + VIEW_WIDTH / 2, -camera.y + VIEW_HEIGHT / 2);
  // Nebulae first, then the three parallax star layers.
  for (const nebula of game.sector.nebulae) {
    const glow = ctx.createRadialGradient(nebula.x, nebula.y, 10, nebula.x, nebula.y, nebula.radius);
    glow.addColorStop(0, nebula.colour);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(nebula.x, nebula.y, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const layer of game.sector.starLayers) {
    ctx.fillStyle = '#ffffff';
    for (const star of layer.stars) {
      const px = camera.x * (1 - layer.depth) + star.x * layer.depth;
      const py = camera.y * (1 - layer.depth) + star.y * layer.depth;
      ctx.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time * 1.5 + star.twinkle));
      ctx.fillRect(px, py, star.size, star.size);
    }
  }
  ctx.globalAlpha = 1;
  drawBase(ctx, game.sector.base, time);
  for (const body of game.sector.bodies) drawBody(ctx, body, time);
  // Fuel cells: small amber diamonds, bobbing gently.
  for (const cell of game.sector.fuelCells) {
    if (cell.taken) continue;
    const bob = Math.sin(time * 2 + cell.phase) * 4;
    ctx.save();
    ctx.translate(cell.x, cell.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffb13c';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#7a4a00';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 177, 60, 0.4)';
    ctx.beginPath();
    ctx.arc(cell.x, cell.y + bob, 14 + Math.sin(time * 3 + cell.phase) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Exhaust particles.
  for (const particle of game.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.fillRect(particle.x - 1.5, particle.y - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1;
  // Scan and survey ranges, only while playing.
  if (game.screen === 'playing') {
    const near = game.nearest;
    if (near !== null && near.edgeDistance < SCAN_RANGE) {
      ctx.strokeStyle = 'rgba(143, 216, 255, 0.5)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(near.body.x, near.body.y, near.body.radius + 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (game.scanCooldown <= 0) {
        ctx.font = `bold 13px ${FONT}`;
        ctx.fillStyle = '#8fd8ff';
        ctx.textAlign = 'center';
        ctx.fillText(`SPACE — scan ${near.body.name}`, near.body.x, near.body.y - near.body.radius - 28);
        ctx.textAlign = 'left';
      }
    }
    if (game.survey !== null) {
      const body = game.survey.body;
      const progress = game.survey.elapsed / 1.5;
      ctx.strokeStyle = '#7fe0a8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(game.ship.x, game.ship.y, 34, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillStyle = '#7fe0a8';
      ctx.textAlign = 'center';
      ctx.fillText(`SURVEYING ${body.name.toUpperCase()}…`, game.ship.x, game.ship.y - 46);
      ctx.textAlign = 'left';
    }
  }
  // Waypoint marker and the line to it.
  if (game.waypoint !== null && game.screen === 'playing') {
    ctx.strokeStyle = 'rgba(255, 210, 127, 0.6)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(game.ship.x, game.ship.y);
    ctx.lineTo(game.waypoint.x, game.waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 8 + Math.sin(time * 4) * 2;
    ctx.strokeStyle = '#ffd27f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(game.waypoint.x, game.waypoint.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(game.waypoint.x - pulse - 6, game.waypoint.y);
    ctx.lineTo(game.waypoint.x + pulse + 6, game.waypoint.y);
    ctx.moveTo(game.waypoint.x, game.waypoint.y - pulse - 6);
    ctx.lineTo(game.waypoint.x, game.waypoint.y + pulse + 6);
    ctx.stroke();
  }
  drawShip(ctx, game.ship, time);
  ctx.restore();

  // The interface sits above the world, unmoving.
  drawHud(ctx, game);
  drawLog(ctx, game);
  drawMinimap(ctx, game);
  drawBanner(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.screen === 'win' || game.screen === 'over') drawEnd(ctx, game);
  if (game.paused && game.screen === 'playing') {
    ctx.fillStyle = 'rgba(4, 8, 16, 0.6)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf2ff';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = '#9fb8d8';
    ctx.fillText('Press P to keep flying', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 34);
    ctx.textAlign = 'left';
  }
  // A small label naming the nearest world, so a screenshot reads as a place.
  if (game.screen === 'playing' && game.nearest !== null && game.nearest.edgeDistance < 700) {
    const body = game.nearest.body;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = '#eaf2ff';
    ctx.textAlign = 'center';
    const label = body.surveyed
      ? `${body.name} — ${body.kind} · surveyed`
      : body.scanned
        ? `${body.name} — ${body.kind} · ${body.data} data here`
        : `${body.name} — unscanned world`;
    ctx.fillText(label, VIEW_WIDTH / 2, VIEW_HEIGHT - 18);
    ctx.textAlign = 'left';
  }
}
