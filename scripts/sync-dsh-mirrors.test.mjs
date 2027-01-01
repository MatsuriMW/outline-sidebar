import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MIRROR_MODULES, renderMirroredBlock, syncDshMirrors } from './sync-dsh-mirrors.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('renderMirroredBlock strips top-level export keywords and applies 4-space indent', () => {
  const out = renderMirroredBlock('export const X = 1;\n\nexport function f() {\n  return X;\n}\n');
  assert.equal(out, '    const X = 1;\n\n    function f() {\n      return X;\n    }');
});

test('real repository passes syncDshMirrors --check for all 5 browser modules', () => {
  const res = syncDshMirrors(REPO_ROOT, { check: true });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.deepEqual(res.drifted, []);
  assert.deepEqual(res.missingMarkers, []);
});

test('syncDshMirrors detects drift and restores exact verbatim sync', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'osb-mirrors-'));
  try {
    fs.mkdirSync(path.join(tmp, 'lib/browser'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'dsh'), { recursive: true });
    for (const name of MIRROR_MODULES) {
      fs.copyFileSync(
        path.join(REPO_ROOT, `lib/browser/${name}.mjs`),
        path.join(tmp, `lib/browser/${name}.mjs`)
      );
    }
    fs.copyFileSync(path.join(REPO_ROOT, 'dsh/dsh-client.js'), path.join(tmp, 'dsh/dsh-client.js'));

    // Introduce synthetic drift in live-panel.mjs
    const lpPath = path.join(tmp, 'lib/browser/live-panel.mjs');
    fs.writeFileSync(lpPath, fs.readFileSync(lpPath, 'utf8') + '\nexport const __MIRROR_SENTINEL__ = 42;\n');

    const checkFail = syncDshMirrors(tmp, { check: true });
    assert.equal(checkFail.ok, false);
    assert.deepEqual(checkFail.drifted, ['live-panel']);

    const synced = syncDshMirrors(tmp, { check: false });
    assert.equal(synced.updated, true);
    assert.deepEqual(synced.drifted, ['live-panel']);

    const checkPass = syncDshMirrors(tmp, { check: true });
    assert.equal(checkPass.ok, true);
    assert.ok(fs.readFileSync(path.join(tmp, 'dsh/dsh-client.js'), 'utf8').includes('const __MIRROR_SENTINEL__ = 42;'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
