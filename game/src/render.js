// Derbi Senja v4 — everything the eye sees: the striped pitch with its
// markings, both goals, the crowd in the stands, kit-wearing players with
// numbers and stamina bars, the ball with its shadow and speed trail, the
// big readable scoreboard, and the banners for goals and full time.

import { GOAL_CY, GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_RADIUS, TEAMS, VIEW } from './config.js';
import { clamp, mulberry32 } from './random.js';
import { clockText } from './world.js';

// The crowd is fixed for the page's lifetime: two seeded stands of dots
// above and below the pitch.
const crowd = [];
{
  const rng = mulberry32(20261208);
  for (let i = 0; i < 900; i++) {
    const top = i < 450;
    crowd.push({
      x: 20 + rng() * (VIEW.width - 40),
      y: top ? 62 + rng() * 26 : VIEW.height - 34 + rng() * 26,
      c: ['#e8e3d8', '#c33', '#36c', '#f5c542', '#8a8f98'][Math.floor(rng() * 5)],
      ph: rng() * Math.PI * 2,
    });
  }
}

function drawCrowd(ctx, match, now) {
  const wave = 1 + match.crowdExcitement * 3.2;
  for (const dot of crowd) {
    const bounce = Math.sin(now * 4 + dot.ph) * 1.6 * wave * (0.4 + match.crowdExcitement);
    ctx.fillStyle = dot.c;
    ctx.fillRect(dot.x, dot.y + bounce, 3, 3);
  }
}

function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  // Mow stripes.
  const bands = 12;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1d7a3f' : '#186534';
    ctx.fillRect(x + (w / bands) * i, y, w / bands + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes at both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 132), y + h / 2 - 172, 132, 344);
    ctx.strokeRect(Math.min(gx, gx + dir * 54), y + h / 2 - 96, 54, 192);
    ctx.beginPath();
    ctx.arc(gx + dir * 94, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 94, y + h / 2, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93, dir < 0);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const gx = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
  const w = GOAL_DEPTH;
  const top = GOAL_CY - GOAL_MOUTH / 2;
  ctx.fillStyle = 'rgba(240,244,248,0.30)';
  ctx.fillRect(gx, top, w, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, top + (GOAL_MOUTH / 5) * i);
    ctx.lineTo(gx + w, top + (GOAL_MOUTH / 5) * i);
    ctx.stroke();
  }
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (w / 3) * i, top);
    ctx.lineTo(gx + (w / 3) * i, top + GOAL_MOUTH);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(gx, top, w, GOAL_MOUTH);
}

function drawPlayer(ctx, p, isControlled, now) {
  const team = TEAMS[p.team];
  const run = Math.min(1, Math.hypot(p.vx, p.vy) / 170);
  const bob = Math.sin(now * 11 + p.runPhase) * 2.2 * run;
  const diving = p.dive > 0;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS * 0.95, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS + 6, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const cy = p.y + bob * 0.4 - (diving ? 2 : 0);
  const tilt = diving ? p.diveDir * 0.85 : clamp(p.vx * 0.0006, -0.16, 0.16);
  ctx.save();
  ctx.translate(p.x, cy);
  ctx.rotate(tilt);
  // Legs and boots.
  ctx.fillStyle = team.socks;
  const stride = Math.sin(now * 11 + p.runPhase) * 6 * run;
  ctx.fillRect(-7 + stride * 0.4, 6, 5, 9);
  ctx.fillRect(2 - stride * 0.4, 6, 5, 9);
  ctx.fillStyle = '#14181d';
  ctx.fillRect(-8 + stride * 0.4, 14, 7, 3.4);
  ctx.fillRect(2 - stride * 0.4, 14, 7, 3.4);
  // Shorts.
  ctx.fillStyle = team.shorts;
  ctx.fillRect(-9, 0, 18, 8);
  // Striped shirt; the keeper wears his own bright colour so the eye
  // finds him instantly at either end.
  ctx.fillStyle = p.role === 'GK' ? team.keeper : team.shirt;
  ctx.fillRect(-10, -13, 20, 14);
  ctx.fillStyle = team.stripe;
  ctx.fillRect(-10, -8.5, 20, 4.4);
  // Head.
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath();
  ctx.arc(0, -19, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(0, -21.5, 6.2, Math.PI, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.number), 0, -2.5);
  ctx.restore();
  // Facing tick toward the ball carrier direction.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.face * (PLAYER_RADIUS + 1), cy + 2);
  ctx.lineTo(p.x + p.face * (PLAYER_RADIUS + 6), cy + 2);
  ctx.stroke();
  // Stamina micro-bar.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(p.x - 13, p.y + PLAYER_RADIUS + 5, 26, 3.4);
  ctx.fillStyle = p.stamina > 0.45 ? '#57d977' : '#e8b93e';
  ctx.fillRect(p.x - 13, p.y + PLAYER_RADIUS + 5, 26 * p.stamina, 3.4);
}

function drawBall(ctx, ball) {
  // Speed trail, fading backward.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const f = (i + 1) / ball.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${0.05 + f * 0.13})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.9, 3 + f * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground shadow shrinks as the ball rises.
  const shrink = clamp(1 - ball.z / 260, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 10 * shrink + 2, 4 * shrink + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = ball.y - ball.z * 0.9;
  ctx.fillStyle = '#f7f7f2';
  ctx.beginPath();
  ctx.arc(ball.x, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191d23';
  for (const [ox, oy] of [[0, 0], [-5, -4], [5, -4], [-4, 5], [4, 5]]) {
    ctx.beginPath();
    ctx.arc(ball.x + ox * 0.8, by + oy * 0.8, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,24,29,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ball.x, by, 9, 0, Math.PI * 2);
  ctx.stroke();
}

function drawScoreboard(ctx, match, controlled) {
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(0, 0, VIEW.width, 58);
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(24, 12, 218, 34);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(VIEW.width - 242, 12, 218, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].name, 38, 36);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].name, VIEW.width - 38, 36);
  // Score and clock, big in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(match.score[0] + '  —  ' + match.score[1], VIEW.width / 2 - 62, 41);
  ctx.font = 'bold 30px "Courier New", monospace';
  ctx.fillStyle = '#ffd83d';
  ctx.fillText(clockText(match), VIEW.width / 2 + 88, 40);
  // The controlled player's stamina, a labelled strip under the bar.
  if (controlled) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(VIEW.width / 2 - 120, 62, 240, 7);
    ctx.fillStyle = controlled.stamina > 0.45 ? '#57d977' : '#e8b93e';
    ctx.fillRect(VIEW.width / 2 - 120, 62, 240 * controlled.stamina, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('STAMINA', VIEW.width / 2, 84);
  }
}

function panel(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,12,18,0.82)';
  ctx.fillRect((VIEW.width - w) / 2, (VIEW.height - h) / 2, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect((VIEW.width - w) / 2, (VIEW.height - h) / 2, w, h);
}

function drawOverlays(ctx, match, now) {
  ctx.textAlign = 'center';
  if (match.phase === 'title') {
    panel(ctx, 640, 330);
    ctx.fillStyle = '#ffd83d';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('DERBI SENJA', VIEW.width / 2, VIEW.height / 2 - 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('GARUDA SENJA  vs  KOMODO BIRU — Stadion Senja, 90 menit', VIEW.width / 2, VIEW.height / 2 - 52);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD / panah: gerak  •  Klik: oper  •  Q: operan terobosan', VIEW.width / 2, VIEW.height / 2 + 2);
    ctx.fillText('Spasi: tembak  •  Shift: sprint (stamina)  •  Tab: ganti pemain', VIEW.width / 2, VIEW.height / 2 + 28);
    ctx.fillStyle = '#57d977';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER untuk kickoff', VIEW.width / 2, VIEW.height / 2 + 82);
  }
  if (match.phase === 'countdown') {
    const n = Math.max(1, Math.ceil(match.countdownFrom));
    ctx.fillStyle = 'rgba(8,12,18,0.35)';
    ctx.fillRect(0, 58, VIEW.width, VIEW.height - 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillText(String(n), VIEW.width / 2, VIEW.height / 2 + 42);
  }
  if (match.phase === 'goal') {
    const scorer = TEAMS[match.lastScorer];
    ctx.fillStyle = scorer ? scorer.shirt : '#ffffff';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.fillText('GOL!', VIEW.width / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(scorer ? scorer.name + ' mencetak gol!' : '', VIEW.width / 2, 232);
    // Confetti over the pitch.
    for (const c of match.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-4, -2.4, 8, 4.8);
      ctx.restore();
    }
  }
  if (match.phase === 'fulltime') {
    panel(ctx, 660, 360);
    ctx.fillStyle = '#ffd83d';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PELUIT AKHIR', VIEW.width / 2, VIEW.height / 2 - 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    const w = match.winner;
    ctx.fillText(
      TEAMS[0].short + '  ' + match.score[0] + ' — ' + match.score[1] + '  ' + TEAMS[1].short,
      VIEW.width / 2, VIEW.height / 2 - 58,
    );
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(
      w < 0 ? 'Imbang — derby berakhir rata' : TEAMS[w].name + ' memenangi Derbi Senja',
      VIEW.width / 2, VIEW.height / 2 - 20,
    );
    ctx.font = '17px system-ui, sans-serif';
    const s = match.stats;
    ctx.fillText('Tembakan:  ' + s[0].shots + ' — ' + s[1].shots, VIEW.width / 2, VIEW.height / 2 + 26);
    ctx.fillText('Operan:  ' + s[0].passes + ' — ' + s[1].passes, VIEW.width / 2, VIEW.height / 2 + 54);
    ctx.fillText('Tekel:  ' + s[0].tackles + ' — ' + s[1].tackles, VIEW.width / 2, VIEW.height / 2 + 82);
    ctx.fillStyle = '#57d977';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Tekan R untuk main lagi', VIEW.width / 2, VIEW.height / 2 + 128);
  }
}

export function render(ctx, match, controlled, now) {
  ctx.fillStyle = '#26303a';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, match, now);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === controlled, now);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match, controlled);
  drawOverlays(ctx, match, now);
}
