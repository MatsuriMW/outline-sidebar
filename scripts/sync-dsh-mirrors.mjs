#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIRROR_MODULES = [
  'live-panel',
  'board-auto-refine',
  'board-hud-model',
  'board-sound',
  'board-export'
];

export function renderMirroredBlock(src) {
  return String(src || '')
    .replace(/\r\n/g, '\n')
    .trimEnd()
    .replace(/^export (?:const|let|var|function) /gm, (m) => m.slice('export '.length))
    .split('\n')
    .map((line) => (line ? `    ${line}` : ''))
    .join('\n');
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function syncDshMirrors(rootDir = process.cwd(), { check = false } = {}) {
  const dshPath = path.join(rootDir, 'dsh/dsh-client.js');
  if (!fs.existsSync(dshPath)) {
    throw new Error(`Missing target file: ${dshPath}`);
  }
  const original = fs.readFileSync(dshPath, 'utf8').replace(/\r\n/g, '\n');
  let next = original;
  const drifted = [];
  const missingMarkers = [];

  for (const name of MIRROR_MODULES) {
    const modPath = path.join(rootDir, `lib/browser/${name}.mjs`);
    if (!fs.existsSync(modPath)) {
      throw new Error(`Missing source module: ${modPath}`);
    }
    const expected = renderMirroredBlock(fs.readFileSync(modPath, 'utf8'));
    const startTag = `    // @mirror:start ${name}`;
    const endTag = `    // @mirror:end ${name}`;
    const blockRe = new RegExp(
      `${escapeRegExp(startTag)}\\n([\\s\\S]*?)\\n${escapeRegExp(endTag)}`
    );
    const match = next.match(blockRe);
    if (match) {
      if (match[1] !== expected) {
        drifted.push(name);
        if (!check) {
          next = next.replace(blockRe, () => `${startTag}\n${expected}\n${endTag}`);
        }
      }
      continue;
    }

    missingMarkers.push(name);
    if (!check) {
      const idx = next.indexOf(expected);
      if (idx < 0) {
        throw new Error(`Cannot locate verbatim block for ${name} and no @mirror markers exist.`);
      }
      next = `${next.slice(0, idx)}${startTag}\n${expected}\n${endTag}${next.slice(idx + expected.length)}`;
    }
  }

  const ok = drifted.length === 0 && missingMarkers.length === 0;
  if (!check && next !== original) {
    fs.writeFileSync(dshPath, next, 'utf8');
  }
  return { ok, drifted, missingMarkers, updated: !check && next !== original };
}

const normEntry = (p) => (process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p));
const isMain = Boolean(process.argv[1] && normEntry(process.argv[1]) === normEntry(fileURLToPath(import.meta.url)));
if (isMain) {
  const check = process.argv.includes('--check');
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const res = syncDshMirrors(rootDir, { check });
  if (check) {
    if (!res.ok) {
      if (res.missingMarkers.length) {
        console.error(`Missing @mirror markers: ${res.missingMarkers.join(', ')}`);
      }
      if (res.drifted.length) {
        console.error(`Drifted DSH mirrors: ${res.drifted.join(', ')}`);
      }
      process.exit(1);
    }
    console.log(`PASS sync-dsh-mirrors: ${MIRROR_MODULES.length} verbatim mirrors in sync`);
  } else {
    console.log(
      res.updated
        ? `Updated dsh/dsh-client.js (${[...res.missingMarkers, ...res.drifted].join(', ')})`
        : `No changes needed (${MIRROR_MODULES.length} mirrors already in sync)`
    );
  }
}
