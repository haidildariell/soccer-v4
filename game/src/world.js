// Derbi Senja v4 — the match state: two teams of six, the ball, the clock,
// the phase machine and the running statistics the full-time panel shows.

import { FORMATION, PITCH, TEAMS } from './config.js';
import { mulberry32 } from './random.js';

// Pitch-relative spot for a team: fraction x runs from the team's own goal
// line toward the other end, so both formations mirror each other.
export function formationSpot(teamIndex, spot) {
  const team = TEAMS[teamIndex];
  const fx = team.dir > 0 ? spot.x : 1 - spot.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + spot.y * PITCH.height,
  };
}

function makePlayer(teamIndex, spotIndex) {
  const spot = FORMATION[spotIndex];
  const home = formationSpot(teamIndex, spot);
  return {
    team: teamIndex,
    role: spot.role,
    number: spotIndex === 0 ? 1 : spotIndex * 2 + (teamIndex === 0 ? 1 : 2),
    home,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    face: TEAMS[teamIndex].dir,
    stamina: 1,
    sprinting: false,
    kickCooldown: 0,
    dive: 0,          // keeper dive timer, seconds left
    diveDir: 0,
    runPhase: Math.random() * 0, // set by caller with the match rng
  };
}

export function createMatch(seed) {
  const rng = mulberry32(seed);
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < FORMATION.length; i++) {
      const p = makePlayer(t, i);
      p.runPhase = rng() * Math.PI * 2;
      players.push(p);
    }
  }
  return {
    rng,
    players,
    ball: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, trail: [] },
    score: [0, 0],
    clockSeconds: 0,          // real seconds of playing time
    phase: 'title',           // title | countdown | play | goal | fulltime
    phaseTime: 0,
    countdownFrom: 3,
    kickoffTeam: 0,
    lastScorer: -1,
    celebration: 0,           // seconds of goal celebration left
    confetti: [],
    stats: [
      { shots: 0, passes: 0, tackles: 0 },
      { shots: 0, passes: 0, tackles: 0 },
    ],
    crowdExcitement: 0,       // 0..1, spikes on goals, decays in play
    message: '',
    winner: -1,
  };
}

export function matchMinute(match) {
  return Math.min(90, (match.clockSeconds / 180) * 90);
}

export function clockText(match) {
  const total = Math.floor((match.clockSeconds / 180) * 90 * 60);
  const mm = Math.floor(total / 60);
  const ss = total % 60;
  return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}

// Reset everyone to formation for a kickoff; the conceding team restarts
// after a goal, the named team at the start.
export function resetKickoff(match, teamWithBall) {
  for (const p of match.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.min(1, p.stamina + 0.25);
    p.dive = 0;
  }
  const ball = match.ball;
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.trail.length = 0;
  // The kickoff team's forward starts on the ball.
  const fw = match.players.find((p) => p.team === teamWithBall && p.role === 'FW');
  if (fw) {
    fw.x = ball.x - TEAMS[teamWithBall].dir * 16;
    fw.y = ball.y;
    ball.owner = fw;
  } else {
    ball.owner = null;
  }
}
