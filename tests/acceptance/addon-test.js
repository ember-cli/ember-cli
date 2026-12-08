'use strict';

const fs = require('fs-extra');
const path = require('path');
const tmp = require('tmp-promise');

const { expect } = require('chai');
const { dir, file } = require('chai-files');

const ember = require('../helpers/ember');

const { checkFile } = require('../helpers-internal/file-utils');
const {
  currentVersion,
  currentAddonBlueprintVersion,
  checkEslintConfig,
  checkFileWithJSONReplacement,
  checkEmberCLIBuild,
} = require('../helpers-internal/fixtures');

const { classicAddonBlueprintPath, confirmV2AddonBlueprint } = require('../helpers-internal/blueprint');
const { isExperimentEnabled } = require('@ember-tooling/blueprint-model/utilities/experiments');

let root = process.cwd();

function emberAddon(args) {
  return ember(['addon', ...args, `--blueprint=${classicAddonBlueprintPath}`]);
}

describe('Acceptance: ember addon (classic blueprint)', function () {
  this.timeout(300000);

  let ORIGINAL_PROCESS_ENV_CI;

  beforeEach(async function () {
    const { path } = await tmp.dir();

    process.chdir(path);

    ORIGINAL_PROCESS_ENV_CI = process.env.CI;
  });

  afterEach(function () {
    if (ORIGINAL_PROCESS_ENV_CI === undefined) {
      delete process.env.CI;
    } else {
      process.env.CI = ORIGINAL_PROCESS_ENV_CI;
    }

    process.chdir(root);
  });

  it('ember addon with --directory uses given directory name and has correct package name', async function () {
    let workdir = process.cwd();

    await emberAddon(['foo', '--skip-npm', '--skip-git', '--directory=bar']);

    expect(dir(path.join(workdir, 'foo'))).to.not.exist;
    expect(dir(path.join(workdir, 'bar'))).to.exist;

    let cwd = process.cwd();
    expect(cwd).to.not.match(/foo/, 'does not use addon name for directory name');
    expect(cwd).to.match(/bar/, 'uses given directory name');

    let pkgJson = fs.readJsonSync('package.json');
    expect(pkgJson.name).to.equal('foo', 'uses addon name for package name');
  });

  it('ember addon @foo/bar when parent directory does not contain `foo`', async function () {
    await emberAddon(['@foo/bar', '--skip-npm', '--skip-git']);

    let directoryName = path.basename(process.cwd());

    expect(directoryName).to.equal('foo-bar');

    let pkgJson = fs.readJsonSync('package.json');
    expect(pkgJson.name).to.equal('@foo/bar', 'uses addon name for package name');
  });

  it('ember addon @foo/bar when parent directory contains `foo`', async function () {
    let scopedDirectoryPath = path.join(process.cwd(), 'foo');
    fs.mkdirsSync(scopedDirectoryPath);
    process.chdir(scopedDirectoryPath);

    await emberAddon(['@foo/bar', '--skip-npm', '--skip-git']);

    let directoryName = path.basename(process.cwd());

    expect(directoryName).to.equal('bar');

    let pkgJson = fs.readJsonSync('package.json');
    expect(pkgJson.name).to.equal('@foo/bar', 'uses addon name for package name');
  });

  it('ember addon generates the correct directory name in `CONTRIBUTING.md` for scoped package names', async function () {
    await emberAddon(['@foo/bar', '--skip-npm', '--skip-git']);

    expect(file('CONTRIBUTING.md')).to.match(/- `cd foo-bar`/);
  });

  it('addon defaults', async function () {
    await emberAddon(['foo', '--skip-npm', '--skip-git']);

    let namespace = 'addon';
    let fixturePath = `${namespace}/defaults`;

    [
      'tests/dummy/config/ember-try.js',
      'tests/dummy/app/templates/application.gjs',
      '.github/workflows/ci.yml',
      'README.md',
      'CONTRIBUTING.md',
      '.ember-cli',
    ].forEach((filePath) => {
      checkFile(filePath, path.join(__dirname, '../fixtures', fixturePath, filePath));
    });

    checkFileWithJSONReplacement(fixturePath, 'package.json', 'devDependencies.ember-cli', `~${currentVersion}`);
    checkFileWithJSONReplacement(
      fixturePath,
      'tests/dummy/config/ember-cli-update.json',
      'packages[0].version',
      currentAddonBlueprintVersion
    );

    // option independent, but piggy-backing on an existing generate for speed
    checkEslintConfig(namespace);

    // ember addon without --lang flag (default) has no lang attribute in dummy index.html
    expect(file('tests/dummy/app/index.html')).to.contain('<html>');

    // no TypeScript files
    [
      'tsconfig.json',
      'tsconfig.declarations.json',
      'tests/dummy/app/config/environment.d.ts',
      'types/global.d.ts',
    ].forEach((filePath) => {
      expect(file(filePath)).to.not.exist;
    });
  });

  it('addon + yarn + welcome', async function () {
    await emberAddon(['foo', '--skip-npm', '--skip-git', '--yarn', '--welcome']);

    let fixturePath = 'addon/yarn';

    [
      'tests/dummy/config/ember-try.js',
      'tests/dummy/app/templates/application.gjs',
      '.github/workflows/ci.yml',
      'README.md',
      'CONTRIBUTING.md',
    ].forEach((filePath) => {
      checkFile(filePath, path.join(__dirname, '../fixtures', fixturePath, filePath));
    });

    checkFileWithJSONReplacement(fixturePath, 'package.json', 'devDependencies.ember-cli', `~${currentVersion}`);
    checkFileWithJSONReplacement(
      fixturePath,
      'tests/dummy/config/ember-cli-update.json',
      'packages[0].version',
      currentAddonBlueprintVersion
    );
  });

  it('addon + pnpm + welcome', async function () {
    await emberAddon(['foo', '--skip-npm', '--skip-git', '--pnpm', '--welcome']);

    let fixturePath = 'addon/pnpm';

    [
      'tests/dummy/config/ember-try.js',
      'tests/dummy/app/templates/application.gjs',
      '.github/workflows/ci.yml',
      'README.md',
      'CONTRIBUTING.md',
      '.npmrc',
    ].forEach((filePath) => {
      checkFile(filePath, path.join(__dirname, '../fixtures', fixturePath, filePath));
    });

    checkFileWithJSONReplacement(fixturePath, 'package.json', 'devDependencies.ember-cli', `~${currentVersion}`);
    checkFileWithJSONReplacement(
      fixturePath,
      'tests/dummy/config/ember-cli-update.json',
      'packages[0].version',
      currentAddonBlueprintVersion
    );
  });

  it('addon - no CI provider', async function () {
    await emberAddon(['foo', '--ci-provider=none', '--skip-install', '--skip-git']);

    expect(file('.github/workflows/ci.yml')).to.not.exist;
    expect(file('tests/dummy/config/ember-cli-update.json')).to.include('--ci-provider=none');
  });

  it('addon + typescript', async function () {
    await emberAddon(['foo', '--typescript', '--skip-npm', '--skip-git', '--yarn']);

    let fixturePath = 'addon/typescript';

    // check fixtures
    [
      '.ember-cli',
      'index.js',
      'tests/helpers/index.ts',
      'tsconfig.json',
      'tsconfig.declarations.json',
      'tests/dummy/app/config/environment.d.ts',
      'types/global.d.ts',
    ].forEach((filePath) => {
      checkFile(filePath, path.join(__dirname, '../fixtures', fixturePath, filePath));
    });
    checkFileWithJSONReplacement(
      fixturePath,
      'tests/dummy/config/ember-cli-update.json',
      'packages[0].version',
      currentAddonBlueprintVersion
    );
    checkFileWithJSONReplacement(fixturePath, 'package.json', 'devDependencies.ember-cli', `~${currentVersion}`);
    checkEmberCLIBuild(fixturePath, 'ember-cli-build.js');
    checkEslintConfig(fixturePath);
  });
});

describe('Acceptance: ember addon', function () {
  this.timeout(300000);

  beforeEach(async function () {
    const { path } = await tmp.dir();

    process.chdir(path);
  });

  afterEach(function () {
    process.chdir(root);
  });

  describe('Experiment(VITE)', function () {
    before(function () {
      if (!isExperimentEnabled('VITE')) {
        this.skip();
      }
    });

    it('uses @ember/addon-blueprint by default', async function () {
      await ember(['addon', 'foo', '--skip-npm', '--skip-git']);

      confirmV2AddonBlueprint();

      let pkgJson = fs.readJsonSync('package.json');
      expect(pkgJson.name).to.equal('foo');
      expect(file('tsconfig.json')).to.not.exist;
      expect(file('.github/workflows/ci.yml')).to.exist;
    });

    it('supports --typescript', async function () {
      await ember(['addon', 'foo', '--skip-npm', '--skip-git', '--typescript']);

      confirmV2AddonBlueprint();

      expect(file('tsconfig.json')).to.exist;
      expect(file('src/index.ts')).to.exist;
    });

    it('supports --ci-provider=none', async function () {
      await ember(['addon', 'foo', '--skip-npm', '--skip-git', '--ci-provider=none']);

      confirmV2AddonBlueprint();

      expect(file('.github/workflows/ci.yml')).to.not.exist;
    });
  });

  describe('without Experiment(VITE)', function () {
    before(function () {
      if (isExperimentEnabled('VITE')) {
        this.skip();
      }
    });

    it('uses the classic addon blueprint by default', async function () {
      await ember(['addon', 'foo', '--skip-npm', '--skip-git']);

      expect(file('ember-cli-build.js')).to.exist;
      expect(dir('tests/dummy')).to.exist;
    });
  });
});
