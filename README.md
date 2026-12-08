# Derbi Senja v4 — Make the best soccer game

[![Make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/haidildariell/soccer-v4/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/haidildariell/soccer-v4/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Bounty: https://make.fun/bounty/best-soccer-game-20261207-1600

A complete 5v5-plus-keepers canvas soccer derby: **Garuda Senja** (red and
gold) against **Komodo Biru** (blue and white) at Stadion Senja, over a full
90-minute match clock (180 real seconds). The fourth iteration of the entry:
the same derby, sharpened where matches are won and lost — a press that
grows teeth as the clock runs down, instant restarts with no dead time, and
a goal celebration you can feel.

## How to play

Open `game/index.html` in a browser (or serve the folder, e.g.
`deno run --allow-net --allow-read serve.ts`).

- **WASD / arrow keys** — move the highlighted player
- **Mouse click** — pass to the team-mate nearest the click
- **Q** — through ball to the furthest runner
- **Space** — shoot (a tired leg shoots softer)
- **Shift** — sprint, draining the stamina bar
- **Tab / L** — switch to the player nearest the ball
- **Enter** — kick off, and skip a goal celebration once it has landed
- **R** — rematch after the full-time whistle

## What is in the match

- **A real match shape.** Kickoff, throw-ins, corners and goal kicks are
  resolved on the spot and play resumes instantly — the ball is never dead.
  The clock runs to 90:00 and the full-time panel reports the score with
  shots, passes and tackles for both clubs.
- **A difficulty ramp.** After the half-hour the press steps up; after the
  hour it steps up again; a team chasing the game sends a second presser
  and pushes its whole block up the pitch. Late goals feel earned.
- **Shaping a move pays.** Carriers are pressed, support runners offer
  lanes and sprint beyond the line, through balls split the block, and
  lofted shots rise over the keeper, who guards his near post and dives at
  shots he can reach.
- **Feel.** The ball leaves a speed trail, rises and bounces, its shadow
  shrinking as it climbs. Goals ripple the crowd into a wave, confetti
  falls, the scoreboard updates in big readable type, and the synthesised
  crowd (WebAudio, no audio files) erupts — then settles back to a murmur.
- **Deterministic.** The simulation runs on a fixed 1/60 timestep from a
  seeded random source, so the staged screenshot scenes render identically
  every time.

## Layout

- `main.ts` — the make.fun harness entrypoint; assembles the dossier into
  the output directory (writes inside it only, never touches the mount).
- `game/index.html` — the page shell and canvas.
- `game/src/config.js` — pitch geometry, the two clubs, tuning, the ramp.
- `game/src/world.js` — match state, formations, the clock, kickoffs.
- `game/src/physics.js` — movement, the lofted ball, tackles, goals,
  instant restarts.
- `game/src/ai.js` — carriers, support runs, the layered press, keepers.
- `game/src/input.js` — keyboard and mouse control.
- `game/src/render.js` — pitch, players, ball, scoreboard, banners.
- `game/src/audio.js` — synthesised boot, whistle and crowd.
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `screenshots/` — the four scenes, rendered from this very code.
- `vendor/makefun-game.ts` — the kit's dossier builder, vendored unchanged.

## License

MIT — see `LICENSE`.
