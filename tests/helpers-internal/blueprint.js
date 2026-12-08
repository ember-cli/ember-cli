'use strict';

const fs = require('fs-extra');
const path = require('path');

const { globSync } = require('glob');
const { expect } = require('chai');

function confirmViteBlueprint() {
  let pkgJson = fs.readJsonSync('package.json');
  let viteConfig = globSync('vite.config.{js,cjs,mjs}');
  let emberCliUpdate = fs.readJsonSync('config/ember-cli-update.json');

  expect(pkgJson.devDependencies['vite'], 'Installs vite in "devDependencies"').to.exist;
  expect(pkgJson.scripts['start']).to.contain('vite');
  expect(viteConfig.length, 'creates a vite configuration').to.equal(1);
  expect(emberCliUpdate.packages[0].name).to.equal('@ember/app-blueprint');
}

/**
 * `ember addon` generates a v2 addon from `@ember/addon-blueprint` by default.
 * Tests that exercise classic (v1) addons pass this path as `--blueprint`.
 */
const classicAddonBlueprintPath = path.dirname(require.resolve('@ember-tooling/classic-build-addon-blueprint'));

function confirmV2AddonBlueprint() {
  let pkgJson = fs.readJsonSync('package.json');
  let emberCliUpdate = fs.readJsonSync('config/ember-cli-update.json');

  expect(pkgJson['ember-addon'].version, 'generates a v2 addon').to.equal(2);
  expect(fs.existsSync('addon-main.cjs'), 'creates addon-main.cjs').to.equal(true);
  expect(fs.existsSync('ember-cli-build.js'), 'does not create ember-cli-build.js').to.equal(false);
  expect(emberCliUpdate.packages[0].name).to.equal('@ember/addon-blueprint');
}

module.exports = {
  classicAddonBlueprintPath,
  confirmV2AddonBlueprint,
  confirmViteBlueprint,
};
