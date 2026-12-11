'use strict';

const fs = require('fs-extra');
const path = require('path');

const patched = path.join(__dirname, '..', '..', 'patches', 'embroider-vite-build-once.mjs');

/**
 * Test-only: swap in build-once.js from embroider-build/embroider#2883.
 * The file is removed first, so a pnpm store hardlink is not changed.
 */
module.exports = function patchEmbroiderVite(appRoot) {
  let pkgDir;
  try {
    pkgDir = fs.realpathSync(path.join(appRoot, 'node_modules', '@embroider', 'vite'));
  } catch {
    return;
  }
  let target = path.join(pkgDir, 'dist', 'src', 'build-once.js');
  if (!fs.existsSync(target)) {
    return;
  }
  fs.removeSync(target);
  fs.copySync(patched, target);
};
