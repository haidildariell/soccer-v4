// Derbi Senja v4 — the human's hands: WASD/arrows to move, mouse click to
// pass toward a team-mate, Q for a through ball, Space to shoot, Shift to
// sprint on stamina, Tab/L to switch the controlled player.

import { GOAL_CY, TEAMS, TUNE } from './config.js';
import { clamp, dist } from './random.js';
import { moveTowards } from './physics.js';
import { passTo, shootAtGoal } from './ai.js';

export const HUMAN_TEAM = 0;

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0 },
    clicks: [],
    pressed: new Set(),   // keys that went down since the last step
    controlled: null,
  };
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
  });
  addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove', (e) => { input.mouse = pos(e); });
  canvas.addEventListener('mousedown', (e) => { input.clicks.push(pos(e)); });
  return input;
}

function direction(input) {
  const k = input.keys;
  let dx = 0;
  let dy = 0;
  if (k.has('a') || k.has('arrowleft')) dx -= 1;
  if (k.has('d') || k.has('arrowright')) dx += 1;
  if (k.has('w') || k.has('arrowup')) dy -= 1;
  if (k.has('s') || k.has('arrowdown')) dy += 1;
  const d = Math.sqrt(dx * dx + dy * dy);
  return d > 0 ? { dx: dx / d, dy: dy / d } : { dx: 0, dy: 0 };
}

// The team-mate closest to a clicked point (the pass the player asked for).
function mateNearPoint(match, from, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== HUMAN_TEAM || p === from || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// The home player nearest the ball who is not the keeper.
function nearestFieldPlayer(match) {
  const ball = match.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== HUMAN_TEAM || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Drive the controlled player for one tick. Returns the player object the
// rest of the game should treat as human-driven this tick.
export function stepHuman(match, input, dt) {
  const ball = match.ball;
  // Control follows the carrier; otherwise it rests with the nearest man,
  // and Tab/L hands it to whoever is closest to the ball.
  if (ball.owner && ball.owner.team === HUMAN_TEAM) input.controlled = ball.owner;
  if (!input.controlled || input.controlled.team !== HUMAN_TEAM || input.controlled.role === 'GK') {
    input.controlled = nearestFieldPlayer(match);
  }
  if (input.pressed.has('tab') || input.pressed.has('l')) {
    input.controlled = nearestFieldPlayer(match);
  }
  const p = input.controlled;
  if (!p) return null;

  const { dx, dy } = direction(input);
  const sprint = input.keys.has('shift') && p.stamina > 0.05;
  const speed = ball.owner === p
    ? (sprint ? TUNE.sprintSpeed : TUNE.dribbleSpeed)
    : (sprint ? TUNE.sprintSpeed : TUNE.runSpeed);
  if (dx !== 0 || dy !== 0) {
    moveTowards(p, p.x + dx * 60, p.y + dy * 60, speed, dt, sprint);
    p.face = dx !== 0 ? Math.sign(dx) : p.face;
  } else {
    moveTowards(p, p.x, p.y, 0, dt, false);
  }

  if (ball.owner === p && p.kickCooldown <= 0) {
    if (input.pressed.has(' ')) {
      shootAtGoal(match, p, p.stamina > 0.6 ? 1 : 0.82);
    } else if (input.pressed.has('q')) {
      // Through ball: the open team-mate furthest up the pitch.
      let best = null;
      let bestX = -Infinity;
      for (const q of match.players) {
        if (q.team !== HUMAN_TEAM || q === p || q.role === 'GK') continue;
        if (q.x * TEAMS[HUMAN_TEAM].dir > bestX) { bestX = q.x * TEAMS[HUMAN_TEAM].dir; best = q; }
      }
      if (best) passTo(match, p, best, true);
    } else if (input.clicks.length > 0) {
      const c = input.clicks[input.clicks.length - 1];
      const target = mateNearPoint(match, p, c.x, c.y);
      if (target) passTo(match, p, target, false);
    }
  }
  input.clicks.length = 0;
  input.pressed.clear();
  p.stamina = clamp(p.stamina, 0.25, 1);
  return p;
}
