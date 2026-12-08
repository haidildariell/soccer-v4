// Derbi Senja v4 — movement and the ball: dribbling, tackles, the lofted
// ball with its height, goals, and instant restarts so the match never
// sits dead waiting for a set piece.

import { BALL_RADIUS, GOAL_CY, GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_RADIUS, TEAMS, TUNE } from './config.js';
import { clamp, dist } from './random.js';

// Move a player toward a target at up to `speed`, easing out on arrival.
// Sprinting drains stamina; walking slowly restores it.
export function moveTowards(p, tx, ty, speed, dt, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const sp = d < 6 ? 0 : speed * clamp(d / 55, 0.3, 1);
  p.vx = d > 0.001 ? (dx / d) * sp : 0;
  p.vy = d > 0.001 ? (dy / d) * sp : 0;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - GOAL_DEPTH + 8, PITCH.x + PITCH.width + GOAL_DEPTH - 8);
  p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.height - 8);
  if (Math.abs(p.vx) > 1) p.face = Math.sign(p.vx);
  p.sprinting = !!sprint && sp > TUNE.runSpeed;
  if (p.sprinting) p.stamina = Math.max(0.25, p.stamina - dt * 0.16);
  else p.stamina = Math.min(1, p.stamina + dt * 0.045);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
}

// Kick the ball from a player toward a target. `loft` 0..1 raises it.
export function kickBall(match, kicker, tx, ty, speed, loft) {
  const ball = match.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.z = Math.max(ball.z, 2);
  ball.vz = loft * 300;
  ball.owner = null;
  ball.lastTouch = kicker.team;
  ball.kickGrace = 0.22;      // the kicker cannot instantly recollect it
  ball.trail.length = 0;
  kicker.kickCooldown = 0.35;
}

// The nearest player of a team to a point.
export function nearestOf(match, team, x, y, skipRoles) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== team) continue;
    if (skipRoles && skipRoles.includes(p.role)) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Give a loose ball a new owner at a restart spot: the nearest player of
// the team walks the last steps; if he is far away he is placed nearby so
// play resumes at once.
function awardBall(match, team, x, y) {
  const p = nearestOf(match, team, x, y);
  const ball = match.ball;
  ball.x = x; ball.y = y;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.trail.length = 0;
  if (p) {
    if (dist(p.x, p.y, x, y) > 90) {
      p.x = x - TEAMS[team].dir * 14;
      p.y = y;
    }
    ball.owner = p;
  }
  return p;
}

// Step the ball and resolve touches. Returns an event object or null:
// {type:'goal', team} | {type:'throw'|'corner'|'goalkick', team, x, y}
export function stepBall(match, dt) {
  const ball = match.ball;

  // Owned ball: glued to the owner's feet, a touch ahead of him.
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.face * (PLAYER_RADIUS + BALL_RADIUS - 2);
    ball.y = o.y;
    ball.vx = o.vx; ball.vy = o.vy;
    ball.z = 0; ball.vz = 0;
    pushTrail(ball);
    return null;
  }

  // Free ball: roll, fly, bounce.
  const airborne = ball.z > 0.5 || ball.vz > 0;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (airborne) {
    ball.vz -= TUNE.gravity * dt;
    ball.z += ball.vz * dt;
    const drag = Math.pow(TUNE.ballAirDrag, dt * 10);
    ball.vx *= drag; ball.vy *= drag;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 60 ? -ball.vz * TUNE.bounceKeep : 0;
    }
  } else {
    const keep = Math.pow(TUNE.ballFriction, dt);
    ball.vx *= keep; ball.vy *= keep;
    if (Math.abs(ball.vx) < 4) ball.vx = 0;
    if (Math.abs(ball.vy) < 4) ball.vy = 0;
  }
  pushTrail(ball);
  if (ball.kickGrace > 0) ball.kickGrace -= dt;

  // Goals and the goal lines.
  // Garuda (dir +1) attacks the right goal and defends the left one, so a
  // ball over the left line inside the mouth is Komodo's goal, and the
  // left end's defending team is Garuda.
  const inMouth = Math.abs(ball.y - GOAL_CY) < GOAL_MOUTH / 2;
  if (ball.x < PITCH.x - GOAL_DEPTH + BALL_RADIUS) {
    if (inMouth) return { type: 'goal', team: 1 };
    return goalLineOut(match, 0);
  }
  if (ball.x > PITCH.x + PITCH.width + GOAL_DEPTH - BALL_RADIUS) {
    if (inMouth) return { type: 'goal', team: 0 };
    return goalLineOut(match, 1);
  }
  // Goal posts: bounce off the post edges.
  for (const gx of [PITCH.x, PITCH.x + PITCH.width]) {
    for (const gy of [GOAL_CY - GOAL_MOUTH / 2, GOAL_CY + GOAL_MOUTH / 2]) {
      if (dist(ball.x, ball.y, gx, gy) < BALL_RADIUS + 3) {
        ball.vx = -ball.vx * 0.6;
        ball.x += ball.vx * dt * 2;
      }
    }
  }
  // Sidelines: throw-in for the other side, resumed on the spot.
  if (ball.y < PITCH.y - BALL_RADIUS || ball.y > PITCH.y + PITCH.height + BALL_RADIUS) {
    const team = ball.lastTouch === 0 ? 1 : 0;
    const y = clamp(ball.y, PITCH.y + 2, PITCH.y + PITCH.height - 2);
    const x = clamp(ball.x, PITCH.x + 10, PITCH.x + PITCH.width - 10);
    awardBall(match, team, x, y);
    return { type: 'throw', team, x, y };
  }

  // A free ball rolling slowly can be collected.
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (ball.z < 14 && speed < 300 && ball.kickGrace <= 0) {
    for (const p of match.players) {
      if (p.kickCooldown > 0) continue;
      if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_RADIUS + BALL_RADIUS + 3) {
        ball.owner = p;
        ball.vx = 0; ball.vy = 0;
        break;
      }
    }
  }
  return null;
}

// Ball over a goal line but wide: corner if an attacker touched it last
// at that end, otherwise a goal kick placed for the keeper. `endTeam` is
// the team defending that end.
function goalLineOut(match, endTeam) {
  const ball = match.ball;
  const attacking = endTeam === 0 ? 1 : 0;
  const right = endTeam === 1;
  if (ball.lastTouch === attacking) {
    const x = right ? PITCH.x + PITCH.width - 14 : PITCH.x + 14;
    const y = ball.y < GOAL_CY ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
    awardBall(match, attacking, x, y);
    return { type: 'corner', team: attacking, x, y };
  }
  const keeper = match.players.find((p) => p.team === endTeam && p.role === 'GK');
  const x = right ? PITCH.x + PITCH.width - 52 : PITCH.x + 52;
  awardBall(match, endTeam, x, GOAL_CY + (ball.y < GOAL_CY ? -34 : 34));
  if (keeper) ball.owner = keeper;
  return { type: 'goalkick', team: endTeam, x, y: ball.y };
}

// A presser who stays glued to the carrier can poke the ball loose or win
// it outright. Returns true when possession changed.
export function tryTackle(match, presser, dt) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === presser.team || ball.z > 4) return false;
  if (dist(presser.x, presser.y, carrier.x, carrier.y) > TUNE.tackleRange) {
    presser.tackleTime = 0;
    return false;
  }
  presser.tackleTime = (presser.tackleTime || 0) + dt;
  if (presser.tackleTime < 0.38) return false;
  presser.tackleTime = 0;
  match.stats[presser.team].tackles++;
  if (match.rng() < 0.55) {
    ball.owner = presser;
  } else {
    // Poked loose: the ball squirts away from the carrier.
    ball.owner = null;
    ball.vx = (ball.x - carrier.x) * 6 + presser.vx * 0.6;
    ball.vy = (ball.y - carrier.y) * 6 + (match.rng() - 0.5) * 160;
    ball.lastTouch = presser.team;
    ball.kickGrace = 0.1;
  }
  return true;
}

function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();
}
