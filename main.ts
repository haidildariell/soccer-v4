// Derbi Senja v4 — hand-in program for the make.fun soccer bounty.
//
// Copies the static game (game/) and the maker's screenshots (screenshots/)
// into the output directory, then writes dossier.json with the kit's own
// buildDossier so the gate can rebuild it byte for byte and compare.
//
// The output directory itself is a mount point in the grader: it is never
// removed, renamed or chmod'ed here — only the entries inside it are
// cleared, one by one, before the fresh copy is written.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Make sure the output root exists (a no-op where the grader mounted it),
// then empty it entry by entry without touching the directory itself.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

// The game's files: plain copies, game/ first, then screenshots/.
mkdirSync(join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The dossier, built from the output tree with the scorer's own caps.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
