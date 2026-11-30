// Emberwild's hand-in program (Node 22, standard library only).
//
// The entry is this repository's game/ folder (plain static files: index.html plus ES modules,
// no build step, no network) and the screenshots in screenshots/. This program copies both into
// the output directory and writes dossier.json there with the vendored make.fun library, so the
// scorer can rebuild the same dossier byte for byte from what was handed in.
//
// In the grader the output is /output; locally MAKEFUN_OUTPUT_DIR stands in for it:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer's gate uses. Only text_max_bytes changes the dossier's bytes; the rest
// make this program refuse exactly what the scorer would refuse, so a bad hand-in fails here
// first: at most 4 screenshots of at most 256 KiB, at most 993 entries in game/ (the output
// directory's own 1000-entry cap also holds screenshots/ and dossier.json), 48 MiB of game
// files, and no path under game/ longer than 1000 bytes.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

mkdirSync(outDir, { recursive: true });
copyInto(join(repoDir, 'game'), join(outDir, 'game'));
copyInto(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));

try {
  const dossier = buildDossier(outDir, gateCaps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`handed in: game/ + screenshots/ copied to ${outDir}, dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`hand-in refused by the dossier rules: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
