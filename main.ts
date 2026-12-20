// THE LAST LANTERN — Vesper House: entry packager (Node, standard library only).
// The game itself is the static site under game/ (index.html plus plain scripts,
// no library, no network). This program copies game/ and screenshots/ beside it
// into the output directory and writes dossier.json, the summary the judge reads,
// using the vendored make.fun library. Locally, MAKEFUN_OUTPUT_DIR stands in for
// the grader's /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyEntryTree(name: string): void {
  const from = join(entryDir, name);
  if (existsSync(from)) cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyEntryTree('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
copyEntryTree('screenshots');

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game tree,
// and a text budget for the dossier the judge reads.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, dossierCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier refused: ${err.message}`);
  process.exitCode = 1;
}
