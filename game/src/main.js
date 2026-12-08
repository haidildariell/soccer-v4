// Derbi Senja v4 — the game loop: a fixed-timestep simulation (same step
// in every browser, so the match plays identically everywhere) driving
// the phase machine title → countdown → play → goal → countdown … →
// full time, with no dead time anywhere: restarts are instant and a
// celebration can be skipped the moment it has landed.

import { MATCH_REAL_SECONDS, TEAMS } from './config.js';
import { stepAI } from './ai.js';
import { stepBall } from './physics.js';
import { createInput, stepHuman } from './input.js';
import { createMatch, resetKickoff } from './world.js';
import { render } from './render.js';
import { initAudio, kickSound, whistleSound, crowdSwell, setCrowdBase } from './audio.js';
import { spawnConfetti, stageShot, updateConfetti } from './shots.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') >>> 0;

let match;
let input = null;
let controlled = null;

if (shotName) {
  const staged = stageShot(shotName, seed);
  match = staged.match;
  controlled = staged.controlled;
  render(ctx, match, controlled, 1.234);
  window.__shotReady = true;
} else {
  match = createMatch((Date.now() % 100000) + 7);
  resetKickoff(match, 0);
  match.phase = 'title';
  input = createInput(canvas);
  controlled = null;
  requestAnimationFrame(frame);
}

let last = -1;
let acc = 0;
const STEP = 1 / 60;
let wasOwned = true;
let lastExcitePush = 0;

function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  if (last < 0) last = now;
  acc += Math.min(0.1, now - last);
  last = now;
  while (acc >= STEP) {
    stepMatch(STEP);
    acc -= STEP;
  }
  render(ctx, match, controlled, now);
}

function startCountdown(total, team) {
  match.kickoffTeam = team;
  resetKickoff(match, team);
  match.phase = 'countdown';
  match.phaseTime = 0;
  match.countdownTotal = total;
  match.countdownFrom = Math.ceil(total / 0.5);
}

function stepMatch(dt) {
  match.phaseTime += dt;
  // The crowd settles back toward a murmur between the big moments.
  if (match.crowdExcitement > 0) match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.045);
  if (match.phaseTime - lastExcitePush > 0.8) {
    lastExcitePush = match.phaseTime;
    setCrowdBase(match.crowdExcitement);
  }

  if (match.phase === 'title') {
    if (input.pressed.has('enter')) {
      initAudio();
      input.pressed.clear();
      startCountdown(1.5, 0);
    }
    return;
  }

  if (match.phase === 'countdown') {
    const left = match.countdownTotal - match.phaseTime;
    match.countdownFrom = Math.max(1, Math.ceil(left / 0.5));
    if (left <= 0) {
      match.phase = 'play';
      match.phaseTime = 0;
      whistleSound(1);
    }
    return;
  }

  if (match.phase === 'goal') {
    updateConfetti(match, dt);
    // Players drift toward the scorer; the ball stays in the net.
    stepAI(match, dt, null);
    const skip = match.phaseTime > 0.9 && (input.pressed.has('enter') || input.pressed.has(' ') || input.clicks.length > 0);
    if (match.phaseTime >= match.celebration || skip) {
      input.pressed.clear();
      input.clicks.length = 0;
      startCountdown(0.9, 1 - match.lastScorer);
    }
    return;
  }

  if (match.phase === 'fulltime') {
    updateConfetti(match, dt);
    if (input.pressed.has('r')) {
      input.pressed.clear();
      match = createMatch((Date.now() % 100000) + 7);
      startCountdown(1.5, 0);
    }
    return;
  }

  // --- play ---
  match.clockSeconds += dt;
  controlled = stepHuman(match, input, dt);
  stepAI(match, dt, controlled);
  const event = stepBall(match, dt);

  // A boot just met the ball: owned one tick, flying the next.
  const flying = !match.ball.owner && Math.hypot(match.ball.vx, match.ball.vy) > 200;
  if (wasOwned && flying) kickSound(Math.min(1, Math.hypot(match.ball.vx, match.ball.vy) / 640));
  wasOwned = !!match.ball.owner;

  if (event && event.type === 'goal') {
    match.score[event.team]++;
    match.lastScorer = event.team;
    match.phase = 'goal';
    match.phaseTime = 0;
    match.celebration = 2.6;
    match.crowdExcitement = 1;
    spawnConfetti(match, match.ball.x, match.ball.y - 30);
    crowdSwell(1);
    whistleSound(1);
  } else if (event && event.type === 'corner') {
    crowdSwell(0.35);
  }

  if (match.clockSeconds >= MATCH_REAL_SECONDS) {
    match.clockSeconds = MATCH_REAL_SECONDS;
    match.phase = 'fulltime';
    match.phaseTime = 0;
    match.winner = match.score[0] === match.score[1] ? -1 : match.score[0] > match.score[1] ? 0 : 1;
    match.crowdExcitement = 0.8;
    whistleSound(3);
    crowdSwell(0.8);
  }
}
