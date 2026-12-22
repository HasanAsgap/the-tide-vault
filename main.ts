// THE TIDE VAULT — entry builder.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the vendored make.fun library, under the bounty's caps.
// Usage: node main.ts [outputDir]   (default: $MAKEFUN_OUTPUT_DIR or /output)
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] || process.env.MAKEFUN_OUTPUT_DIR || '/output');

mkdirSync(out, { recursive: true });
for (const name of ['game', 'screenshots']) {
  rmSync(join(out, name), { recursive: true, force: true });
  cpSync(join(here, name), join(out, name), { recursive: true });
}
rmSync(join(out, 'dossier.json'), { force: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(out, 'dossier.json'), dossier);
const sha = createHash('sha256').update(dossier).digest('hex');
console.log('output=' + out);
console.log('dossier_bytes=' + dossier.length);
console.log('dossier_sha256=' + sha);
