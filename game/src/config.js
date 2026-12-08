// Derbi Senja v4 — every constant the game shares: view, pitch geometry,
// the two clubs, match timing and the difficulty-ramp tuning.

export const VIEW = { width: 1280, height: 800 };

// The pitch rectangle in canvas pixels. Play happens inside it; the goals
// sit on its left and right edges, centred on GOAL_CY.
export const PITCH = { x: 70, y: 96, width: 1140, height: 656 };
export const GOAL_CY = PITCH.y + PITCH.height / 2;
export const GOAL_MOUTH = 132;          // height of the goal opening
export const GOAL_DEPTH = 30;           // how far the net box sticks out
export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;

// A full match: 180 real seconds on the clock for 90 match minutes.
export const MATCH_REAL_SECONDS = 180;
export const MINUTE = MATCH_REAL_SECONDS / 90;   // real seconds per match minute

// The two clubs. `dir` is the way the team attacks (+1 right, -1 left).
export const TEAMS = [
  {
    id: 'garuda',
    name: 'GARUDA SENJA',
    short: 'GAR',
    dir: 1,
    shirt: '#d8232a',
    stripe: '#f5c542',
    shorts: '#ffffff',
    socks: '#d8232a',
    keeper: '#f2b705',
  },
  {
    id: 'komodo',
    name: 'KOMODO BIRU',
    short: 'KOM',
    dir: -1,
    shirt: '#1663c7',
    stripe: '#ffffff',
    shorts: '#0d2b52',
    socks: '#1663c7',
    keeper: '#19b36b',
  },
];

// Formation spots as fractions of the pitch (x along the team's own half
// from its goal line, y across), one per role. Roles: GK, DF, DF, MF, MF, FW.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.46, y: 0.38 },
  { role: 'MF', x: 0.46, y: 0.64 },
  { role: 'FW', x: 0.66, y: 0.50 },
];

// Movement and ball tuning.
export const TUNE = {
  walkSpeed: 118,          // px/s, off-ball positioning
  runSpeed: 168,           // px/s, chasing and carrying
  sprintSpeed: 224,        // px/s, with Shift or AI desperation
  dribbleSpeed: 178,       // px/s, the carrier's top speed
  passSpeed: 520,          // px/s, a ground pass
  throughSpeed: 470,       // px/s, a through ball into space
  shotSpeed: 640,          // px/s, a full-power shot
  ballFriction: 0.55,      // fraction of ball speed kept per second (ground)
  ballAirDrag: 0.86,       // fraction kept per second while airborne
  gravity: 620,            // px/s^2 on the ball's height
  bounceKeep: 0.45,        // height velocity kept on a bounce
  tackleRange: 24,         // px, where a press can win the ball
  controlRange: 30,        // px, where the carrier is shielded
};

// Difficulty ramp: the losing side presses harder and faster as the match
// wears on, and everyone presses a notch more after the hour mark. The
// values are multipliers on press speed and on how many players join in.
export function pressRamp(minute, goalDiff) {
  const late = minute >= 60 ? 0.16 : minute >= 30 ? 0.07 : 0;
  const desperate = goalDiff < 0 ? Math.min(0.3, -goalDiff * 0.12 + (minute >= 75 ? 0.1 : 0)) : 0;
  return {
    speed: 1 + late + desperate,
    secondPresser: minute >= 45 || goalDiff < 0,
    line: desperate * 26,  // px the whole block steps up when desperate
  };
}
