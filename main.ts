// Lullock hand-in program (Node 22, standard library only).
//
// The game itself is the static web app in game/ (plain files a desktop
// browser opens offline). This program hands it in: it copies game/ and the
// maker's screenshots/ into the output directory and writes dossier.json
// there with the vendored make.fun dossier library, byte for byte the way
// the gate rebuilds it.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier house's caps for this bounty, from the kit's gate: the source
// text the judge reads is capped, screenshots are few and small, and game/
// stays a modest tree of plain files.
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`lullock: handed in game/ and screenshots/ with a ${dossier.length}-byte dossier.json`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`lullock: the dossier house refuses this entry: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
