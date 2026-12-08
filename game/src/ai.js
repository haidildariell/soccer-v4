// Derbi Senja v4 — the players' brains: carriers who shape a move,
// support runs into passing lanes, a press that grows teeth as the match
// wears on (see pressRamp), and keepers who guard their line and dive.

import { GOAL_CY, PITCH, TEAMS, TUNE, pressRamp } from './config.js';
import { clamp, dist } from './random.js';
import { kickBall, moveTowards, nearestOf, tryTackle } from './physics.js';
import { matchMinute } from './world.js';

function goalX(team) {
  return TEAMS[team].dir > 0 ? PITCH.x + PITCH.width : PITCH.x;
}

function ownGoalX(team) {
  return TEAMS[team].dir > 0 ? PITCH.x : PITCH.x + PITCH.width;
}

// How open a player is: distance to his nearest opponent.
function openness(match, p) {
  let best = Infinity;
  for (const q of match.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < best) best = d;
  }
  return best;
}

// The best pass target for a carrier: a teammate ahead of the ball, open,
// weighted toward the attacking goal.
function bestPass(match, carrier, through) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of match.players) {
    if (p.team !== carrier.team || p === carrier || p.role === 'GK') continue;
    const ahead = (p.x - carrier.x) * TEAMS[carrier.team].dir;
    if (through && ahead < 30) continue;
    if (!through && ahead < -60) continue;
    const score = openness(match, p) + ahead * 0.55 - dist(carrier.x, carrier.y, p.x, p.y) * 0.12;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

export function shootAtGoal(match, shooter, power) {
  const gx = goalX(shooter.team);
  const corner = match.rng() < 0.5 ? -1 : 1;
  const ty = GOAL_CY + corner * (46 + match.rng() * 14);
  const d = dist(shooter.x, shooter.y, gx, ty);
  const loft = clamp((d - 150) / 500, 0.08, 0.62) * (shooter.stamina > 0.75 ? 1 : 0.8);
  kickBall(match, shooter, gx, ty, TUNE.shotSpeed * power, loft);
  match.stats[shooter.team].shots++;
}

export function passTo(match, passer, target, through) {
  const lead = through ? 46 : 10;
  const tx = target.x + target.vx * 0.3 + TEAMS[passer.team].dir * (through ? lead : 0);
  const ty = target.y + target.vy * 0.3;
  kickBall(match, passer, tx, ty, through ? TUNE.throughSpeed : TUNE.passSpeed, 0);
  match.stats[passer.team].passes++;
}

// One carrier's decisions, shared by the AI team and by AI teammates of
// the human when they win the ball.
function carrierBrain(match, p, dt) {
  const team = TEAMS[p.team];
  const gx = goalX(p.team);
  const dGoal = dist(p.x, p.y, gx, GOAL_CY);
  const presser = nearestOf(match, 1 - p.team, p.x, p.y);
  const pressD = presser ? dist(presser.x, presser.y, p.x, p.y) : Infinity;

  if (dGoal < 300 && p.kickCooldown <= 0) {
    const chance = dGoal < 190 ? 2.6 : 1.1;
    if (match.rng() < dt * chance) { shootAtGoal(match, p, 0.92 + match.rng() * 0.14); return; }
  }
  if (pressD < 64 && p.kickCooldown <= 0 && match.rng() < dt * 6) {
    const target = bestPass(match, p, match.rng() < 0.4);
    if (target) { passTo(match, p, target, match.rng() < 0.35); return; }
  }
  // Dribble: at the goal, veering away from the nearest presser.
  let tx = gx;
  let ty = GOAL_CY + Math.sin(match.clockSeconds * 0.7 + p.number) * 60;
  if (presser && pressD < 90) {
    ty = p.y + (p.y - presser.y) * 0.9;
    tx = p.x + team.dir * 120;
  }
  const sprint = dGoal > 260 && p.stamina > 0.35;
  moveTowards(p, tx, ty, Math.min(TUNE.dribbleSpeed, sprint ? TUNE.sprintSpeed : TUNE.dribbleSpeed), dt, sprint);
}

// An off-ball attacker's job: offer a lane, or run beyond the line when
// the move is advanced.
function supportBrain(match, p, carrier, dt) {
  const team = TEAMS[p.team];
  const advanced = (carrier.x - (PITCH.x + PITCH.width / 2)) * team.dir > 60;
  let tx = p.home.x + (carrier.x - (PITCH.x + PITCH.width / 2)) * 0.34;
  let ty = p.home.y + (carrier.y - (PITCH.y + PITCH.height / 2)) * 0.2;
  if (p.role === 'FW' || (advanced && p.role === 'MF')) {
    tx = carrier.x + team.dir * (advanced ? 120 : 70);
    ty = carrier.y + (p.home.y - (PITCH.y + PITCH.height / 2)) * 0.55;
  }
  tx = clamp(tx, PITCH.x + 16, PITCH.x + PITCH.width - 16);
  ty = clamp(ty, PITCH.y + 16, PITCH.y + PITCH.height - 16);
  moveTowards(p, tx, ty, TUNE.runSpeed, dt, false);
}

// Defending shape: presser(s) on the carrier, the rest shift toward the
// ball and hold a line that steps up when the ramp says desperate.
function defendBrain(match, p, carrier, ramp, dt) {
  const ball = match.ball;
  const mates = match.players.filter((q) => q.team === p.team && q.role !== 'GK');
  const byDist = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const pressIndex = byDist.indexOf(p);
  if (pressIndex === 0 || (ramp.secondPresser && pressIndex === 1)) {
    moveTowards(p, ball.x, ball.y, TUNE.runSpeed * ramp.speed, dt, ramp.speed > 1.12);
    tryTackle(match, p, dt);
    return;
  }
  const shiftX = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.36;
  const shiftY = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.24;
  const tx = clamp(p.home.x + shiftX + TEAMS[p.team].dir * -ramp.line, PITCH.x + 14, PITCH.x + PITCH.width - 14);
  const ty = clamp(p.home.y + shiftY, PITCH.y + 14, PITCH.y + PITCH.height - 14);
  moveTowards(p, tx, ty, TUNE.walkSpeed, dt, false);
}

function keeperBrain(match, p, dt) {
  const ball = match.ball;
  const team = TEAMS[p.team];
  const gx = ownGoalX(p.team);
  const lineX = gx + team.dir * 20;
  // Guard the near post side of the ball, stepping out as it gets close.
  const threat = 1 - clamp(dist(ball.x, ball.y, gx, GOAL_CY) / 520, 0, 1);
  const tx = lineX + team.dir * threat * 26;
  const ty = GOAL_CY + clamp((ball.y - GOAL_CY) * 0.62, -52, 52);

  if (ball.owner === p) {
    p.holdTime = (p.holdTime || 0) + dt;
    moveTowards(p, lineX, GOAL_CY, TUNE.walkSpeed, dt, false);
    if (p.holdTime > 0.55 && p.kickCooldown <= 0) {
      p.holdTime = 0;
      const target = bestPass(match, p, true) || nearestOf(match, p.team, p.x + team.dir * 300, GOAL_CY);
      if (target) passTo(match, p, target, true);
    }
    return;
  }
  // A shot on the way: dive when it is close and on target.
  const flying = !ball.owner && ball.z >= 0 && Math.abs(ball.vx) > 240;
  const towardUs = flying && Math.sign(ball.vx) === -team.dir;
  if (towardUs && Math.abs(ball.x - gx) < 190) {
    const eta = Math.abs((ball.x - gx) / ball.vx);
    const yAt = ball.y + ball.vy * eta;
    if (Math.abs(yAt - GOAL_CY) < 74 && p.dive <= 0) {
      p.dive = 0.55;
      p.diveDir = Math.sign(yAt - p.y) || 1;
    }
  }
  if (p.dive > 0) {
    p.dive -= dt;
    p.x = tx;
    p.y += p.diveDir * 260 * dt;
    p.y = clamp(p.y, GOAL_CY - 66, GOAL_CY + 66);
    // The dive smothers a slow ball it lands on.
    if (ball.z < 20 && dist(p.x, p.y, ball.x, ball.y) < 34 && !ball.owner) {
      ball.owner = p;
      ball.vx = 0; ball.vy = 0;
    }
    return;
  }
  moveTowards(p, tx, ty, TUNE.runSpeed, dt, false);
}

// Step every player the human is not driving. `human` is the controlled
// player object (or null in staged scenes where everyone is AI-driven).
export function stepAI(match, dt, human) {
  const ball = match.ball;
  const minute = matchMinute(match);
  for (const p of match.players) {
    if (p === human) continue;
    if (p.role === 'GK') { keeperBrain(match, p, dt); continue; }
    if (ball.owner === p) { carrierBrain(match, p, dt); continue; }
    if (!ball.owner) {
      // Loose ball: the two nearest of each side converge, rest hold shape.
      const mates = match.players.filter((q) => q.team === p.team && q.role !== 'GK');
      const byDist = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      if (byDist.indexOf(p) < 2) { moveTowards(p, ball.x, ball.y, TUNE.runSpeed, dt, false); continue; }
    }
    if (ball.owner && ball.owner.team === p.team) { supportBrain(match, p, ball.owner, dt); continue; }
    if (ball.owner) {
      const diff = match.score[p.team] - match.score[1 - p.team];
      defendBrain(match, p, ball.owner, pressRamp(minute, diff), dt);
      continue;
    }
    // Loose ball and not converging: drift home.
    moveTowards(p, p.home.x, p.home.y, TUNE.walkSpeed, dt, false);
  }
}
