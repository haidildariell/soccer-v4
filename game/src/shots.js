// Derbi Senja v4 — the staged screenshot scenes. Each one builds a real
// match state, plays a few honest physics ticks, and freezes a frame the
// maker can capture: kickoff, a through ball on its way to a runner, a
// goal celebration, and the full-time panel. Fixed seed, fixed ticks —
// the same frame every time.

import { GOAL_CY, PITCH, TEAMS } from './config.js';
import { stepAI } from './ai.js';
import { stepBall } from './physics.js';
import { createMatch, resetKickoff } from './world.js';

export function spawnConfetti(match, x, y) {
  const colors = ['#d8232a', '#f5c542', '#1663c7', '#ffffff', '#57d977'];
  for (let i = 0; i < 130; i++) {
    match.confetti.push({
      x: x + (match.rng() - 0.5) * 130,
      y: y + (match.rng() - 0.5) * 60,
      vx: (match.rng() - 0.5) * 190,
      vy: -60 - match.rng() * 190,
      rot: match.rng() * Math.PI,
      vr: (match.rng() - 0.5) * 9,
      color: colors[Math.floor(match.rng() * colors.length)],
      life: 2.4 + match.rng() * 0.8,
    });
  }
}

export function updateConfetti(match, dt) {
  for (const c of match.confetti) {
    c.vy += 300 * dt;
    c.vx *= 0.99;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  match.confetti = match.confetti.filter((c) => c.life > 0 && c.y < PITCH.y + PITCH.height + 30);
}

function place(match, team, role, fx, fy) {
  const p = match.players.find((q) => q.team === team && q.role === role && !q.placed);
  if (!p) return null;
  p.placed = true;
  p.x = PITCH.x + fx * PITCH.width;
  p.y = PITCH.y + fy * PITCH.height;
  return p;
}

function clearPlaced(match) {
  for (const p of match.players) delete p.placed;
}

// Play a few honest ticks so trails, runs and bounces look alive.
function settle(match, ticks) {
  for (let i = 0; i < ticks; i++) {
    stepAI(match, 1 / 60, null);
    stepBall(match, 1 / 60);
  }
}

function stageCover(match) {
  resetKickoff(match, 0);
  match.phase = 'play';
  return match.players.find((p) => p.team === 0 && p.role === 'FW');
}

function stageAttack(match) {
  match.clockSeconds = (37.2 / 90) * 180;
  match.score = [1, 0];
  match.phase = 'play';
  clearPlaced(match);
  // Garuda build-up: the midfielder has just slipped a through ball into
  // the channel; the forward is sprinting onto it, two defenders chase.
  const mf = place(match, 0, 'MF', 0.52, 0.44);
  const fw = place(match, 0, 'FW', 0.70, 0.34);
  place(match, 0, 'MF', 0.44, 0.66);
  place(match, 0, 'DF', 0.30, 0.30);
  place(match, 0, 'DF', 0.28, 0.68);
  place(match, 0, 'GK', 0.03, 0.50);
  place(match, 1, 'DF', 0.78, 0.30);
  place(match, 1, 'DF', 0.74, 0.52);
  place(match, 1, 'MF', 0.60, 0.58);
  place(match, 1, 'MF', 0.55, 0.24);
  place(match, 1, 'FW', 0.42, 0.50);
  place(match, 1, 'GK', 0.965, 0.47);
  const ball = match.ball;
  ball.owner = null;
  ball.x = PITCH.x + 0.60 * PITCH.width;
  ball.y = PITCH.y + 0.40 * PITCH.height;
  ball.vx = 415;
  ball.vy = -68;
  ball.z = 0;
  ball.lastTouch = 0;
  if (fw) { fw.vx = 150; fw.face = 1; }
  if (mf) { mf.face = 1; }
  settle(match, 13);
  return fw;
}

function stageGoal(match) {
  match.clockSeconds = (63.4 / 90) * 180;
  match.score = [2, 1];
  match.lastScorer = 0;
  match.phase = 'goal';
  match.celebration = 2.6;
  match.crowdExcitement = 1;
  clearPlaced(match);
  // The ball rests in the right-hand net; Garuda converge on the scorer,
  // Komodo heads drop near the box.
  const scorer = place(match, 0, 'FW', 0.90, 0.44);
  place(match, 0, 'MF', 0.84, 0.58);
  place(match, 0, 'MF', 0.80, 0.30);
  place(match, 0, 'DF', 0.55, 0.42);
  place(match, 0, 'DF', 0.50, 0.62);
  place(match, 0, 'GK', 0.03, 0.50);
  place(match, 1, 'DF', 0.88, 0.62);
  place(match, 1, 'DF', 0.82, 0.22);
  place(match, 1, 'MF', 0.62, 0.48);
  place(match, 1, 'FW', 0.45, 0.55);
  place(match, 1, 'GK', 0.955, 0.60);
  const ball = match.ball;
  ball.owner = null;
  ball.x = PITCH.x + PITCH.width + 16;
  ball.y = GOAL_CY - 18;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.lastTouch = 0;
  spawnConfetti(match, ball.x - 60, GOAL_CY - 40);
  updateConfetti(match, 0.55);
  return scorer;
}

function stageFulltime(match) {
  match.clockSeconds = 180;
  match.score = [2, 1];
  match.winner = 0;
  match.phase = 'fulltime';
  match.crowdExcitement = 0.65;
  match.stats = [
    { shots: 9, passes: 87, tackles: 14 },
    { shots: 7, passes: 79, tackles: 17 },
  ];
  resetKickoff(match, 1);
  match.phase = 'fulltime';
  match.ball.owner = null;
  return null;
}

// Build the staged match for a `?shot=` name. Returns {match, controlled}.
export function stageShot(name, seed) {
  const match = createMatch(seed);
  let controlled = null;
  if (name === 'attack') controlled = stageAttack(match);
  else if (name === 'goal') controlled = stageGoal(match);
  else if (name === 'fulltime') controlled = stageFulltime(match);
  else controlled = stageCover(match);
  return { match, controlled };
}
