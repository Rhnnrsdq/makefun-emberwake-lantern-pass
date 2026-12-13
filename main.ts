// Packages the entry: copies game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR or /output), then writes dossier.json with the vendored buildDossier.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

try {
  mkdirSync(out, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    const src = join(here, part), dst = join(out, part);
    rmSync(dst, { recursive: true, force: true });
    if (existsSync(src)) cpSync(src, dst, { recursive: true });
    else mkdirSync(dst, { recursive: true });
  }
  const bytes = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), bytes);
  const d = JSON.parse(new TextDecoder().decode(bytes));
  console.log(`dossier.json written to ${out}: ${bytes.length} bytes, ${(d.images || []).length} screenshot(s), schema ${d.schema}`);
} catch (err) {
  if (err instanceof DossierError) { console.log(`dossier refused: ${err.message}`); process.exit(1); }
  console.log(`packaging failed: ${(err as Error).message}`);
  process.exit(1);
}
