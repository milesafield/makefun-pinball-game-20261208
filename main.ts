// main.ts — hands the Lighthouse Harbor pinball game in.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with buildDossier from
// vendor/makefun-game.ts. It runs twice in the grader and both runs must
// write the same bytes, so every walk is sorted and nothing here reads the
// clock, the network or the environment beyond the output directory.
//
// The output directory itself is never removed, renamed or chmodded: only
// the entries inside it are cleared. Everything written is chmodded to
// 0644 for files and 0755 for directories.

import { chmodSync, cpSync, lstatSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

// Make one entry writable without following symlinks, so clearing a previous
// run never fails on a read-only file or directory it left behind.
function makeWritable(path: string): void {
  const st = lstatSync(path);
  if (st.isSymbolicLink()) return;
  if (st.isDirectory()) {
    chmodSync(path, 0o755);
    for (const name of readdirSync(path).sort()) {
      makeWritable(join(path, name));
    }
  } else {
    chmodSync(path, 0o644);
  }
}

// Clear every entry inside a directory, never the directory itself.
function clearInside(dir: string): void {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const st = lstatSync(path);
    if (st.isSymbolicLink() || !st.isDirectory()) {
      rmSync(path, { force: true });
    } else {
      makeWritable(path);
      rmSync(path, { recursive: true, force: true });
    }
  }
}

// Copy one tree, entries in sorted order.
function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src).sort()) {
    const from = join(src, name);
    const to = join(dest, name);
    if (isDirectory(from)) {
      copyTree(from, to);
    } else {
      cpSync(from, to);
    }
  }
}

// Fix modes bottom-up: files 0644, directories 0755, including the tree
// root itself — but never the output directory, which is not ours to chmod.
function fixModes(dir: string): void {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (isDirectory(path)) {
      fixModes(path);
    } else {
      chmodSync(path, 0o644);
    }
  }
  chmodSync(dir, 0o755);
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  clearInside(OUTPUT_DIR);

  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  if (!isDirectory(gameSrc)) throw new Error('main: no game/ directory beside main.ts');
  if (!isDirectory(shotsSrc)) throw new Error('main: no screenshots/ directory beside main.ts');

  copyTree(gameSrc, join(OUTPUT_DIR, 'game'));
  copyTree(shotsSrc, join(OUTPUT_DIR, 'screenshots'));
  fixModes(join(OUTPUT_DIR, 'game'));
  fixModes(join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
}

main();
