// Word Bazaar — entrypoint (Node, standard library only).
//
// What this file does, in three steps:
//   1. Copy the finished game (game/) and its screenshots (screenshots/)
//      from next to this file into the output directory.
//   2. Ask the vendored make.fun library to build dossier.json, the
//      summary the judge reads, from that output directory.
//   3. If the library refuses the entry, print every reason it can find
//      and exit with code 1 instead of writing a bad dossier.
//
// The game itself is a word-selling shop: customers queue up asking for
// words of a given length, starting with a letter, or holding a letter;
// the player spells words from seven letter tiles, earns coins and a
// streak bonus, and spends coins at the stall shop (fresh tiles, a new
// customer, ten more seconds) before the 90-second day ends. One day
// uses one seed for everyone, so scores can be compared and shared.
//
// Run it locally with:  MAKEFUN_OUTPUT_DIR=out node main.ts
// (Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Where the inputs live (this file's directory) and where the entry goes.
const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Safety: never let the output directory be the source directory itself,
// or a copy would overwrite the game it is trying to hand in.
if (outputDir === sourceDir || outputDir === join(sourceDir, 'game') || outputDir === join(sourceDir, 'screenshots')) {
  console.error('main.ts: MAKEFUN_OUTPUT_DIR must not be the repo itself or game/ or screenshots/ inside it');
  process.exitCode = 1;
} else {
  stageEntry();
}

function stageEntry(): void {

// The caps the scorer enforces: only text_max_bytes changes the dossier
// bytes; the rest refuse an entry the scorer would refuse anyway (too
// many or too large screenshots; too many game files, too many game
// bytes, or a game path over 1000 bytes).
const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Step 1: stage the game and the screenshots in the output directory.
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(sourceDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(sourceDir, 'screenshots'))) {
    cpSync(join(sourceDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }

  // Step 2: build the dossier. Step 3 (on refusal): report and exit 1.
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, SCORER_CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(outputDir, SCORER_CAPS, err));
    process.exitCode = 1;
  }
}

// ---- refusal reporting (only runs when buildDossier refuses) ----

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Walk `dir` the way buildDossier does and list every refusal it could
 * make under `caps`, one line each. buildDossier itself stops at the
 * first refusal, so this walk is what lets a local run see them all.
 * It only reads directory listings and the first bytes of screenshots.
 */
function scanRefusals(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const maxFiles = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it holds the static game files, index.html at its root)');
  } else {
    const files: { rel: string; size: number }[] = [];
    const dirs: string[] = [];
    const overlong: string[] = [];
    const perTop = new Map<string, number>();
    let entries = 0;
    const queue: string[] = [''];
    while (queue.length > 0) {
      const rel = queue.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        problems.push(`dossier: game/${rel === '' ? '' : rel + '/'} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > maxPath) {
          overlong.push(`dossier cap: game/${relPath} has a path of ${fmt(Buffer.byteLength(relPath))} bytes (max ${fmt(maxPath)})`);
        }
        entries++;
        const top = relPath.split('/')[0]!;
        const stat = lstatSync(join(gameDir, relPath));
        if (stat.isDirectory()) {
          dirs.push(relPath);
          queue.push(relPath);
        } else if (stat.isFile()) {
          files.push({ rel: relPath, size: stat.size });
        } else {
          problems.push(`dossier: game/${relPath} is a link or special file (game/ holds plain files and directories only)`);
        }
        if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
      }
    }
    problems.push(...overlong.slice(0, 5));
    if (overlong.length > 5) {
      problems.push(`dossier cap: ... and ${fmt(overlong.length - 5)} more paths under game/ over ${fmt(maxPath)} bytes`);
    }
    if (entries > maxFiles) {
      const busiest = [...perTop.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
      problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(maxFiles)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
    }
    const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
    if (totalBytes > maxBytes) {
      const biggest = [...files]
        .sort((a, b) => b.size - a.size)
        .slice(0, 3)
        .map((f) => `game/${f.rel} (${fmt(f.size)} bytes)`);
      problems.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)}); the largest: ${biggest.join(', ')}`);
    }
    const index = files.find((f) => f.rel === 'index.html');
    if (dirs.includes('index.html')) {
      problems.push('dossier: game/index.html is a directory, not the page');
    } else if (index === undefined) {
      problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    } else if (index.size > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${fmt(index.size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let names: string[];
    try {
      names = readdirSync(shotsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
    } catch {
      problems.push('dossier: screenshots/ cannot be read');
      names = [];
    }
    if (names.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const size = lstatSync(path).size;
      if (size > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const fd = openSync(path, 'r');
      const head = Buffer.alloc(8);
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return problems;
}

/** The text main.ts prints on stderr when buildDossier refuses the entry. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = scanRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below
    // still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
