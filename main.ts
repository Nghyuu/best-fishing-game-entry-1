// Embermere hand-in program (Node 22, standard library only).
//
// The entry is the static game in game/ plus its screenshots/. This program copies
// both into the output directory the grader provides (MAKEFUN_OUTPUT_DIR stands in
// for it outside the grader) and writes dossier.json there with the vendored
// make.fun library, so the judge's summary matches what the gate rebuilds.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (!outDir) {
  throw new Error('MAKEFUN_OUTPUT_DIR is not set; refusing to guess an output directory.');
}

// Create the output tree. Directories are made readable as soon as they exist so
// the grader (a different user) can always walk what we wrote.
function ensureDir(path: string): void {
  mkdirSync(path, { recursive: true });
  try { chmodSync(path, 0o755); } catch { /* best effort on odd filesystems */ }
}

if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
  throw new Error('game/index.html is missing beside main.ts; nothing to hand in.');
}

ensureDir(outDir);
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
ensureDir(join(outDir, 'screenshots'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer's: dossier text budget, at most four screenshots of
// 256 KiB, and the game tree limits that share the output entry budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));

// Final pass: every written file world-readable, every folder traversable.
function relaxPermissions(path: string): void {
  const st = statSync(path);
  try { chmodSync(path, st.isDirectory() ? 0o755 : 0o644); } catch { /* keep going */ }
  if (st.isDirectory()) {
    for (const name of readdirSync(path)) relaxPermissions(join(path, name));
  }
}
relaxPermissions(outDir);
console.log('Embermere handed in: game/, screenshots/ and dossier.json written to ' + outDir);
