'use strict';

const Task = require('../../../lib/models/task');
const AddonInstallTask = require('../../../lib/tasks/addon-install');
const { expect } = require('chai');
const MockUi = require('console-ui/mock');
const fs = require('fs-extra');
const os = require('os');
const path = require('path');

describe('addon install task', function () {
  let ui;
  let project;

  beforeEach(function () {
    ui = new MockUi();
    project = {
      reloadAddons() {},
    };
  });

  afterEach(function () {
    // ui.stopProgress();
    ui = undefined;
    project = undefined;
  });

  describe('when no save flag specified in blueprintOptions', function () {
    it('calls npm install with --save-dev as a default', function (done) {
      let MockNpmInstallTask = class extends Task {
        run(options) {
          expect(options.save).to.not.be.true;
          expect(options['save-dev']).to.be.true;
          done();
          return Promise.resolve();
        }
      };

      let addonInstallTask = new AddonInstallTask({
        ui,
        project,
        NpmInstallTask: MockNpmInstallTask,
      });

      addonInstallTask.run({});
    });
  });

  describe('when save flag specified in blueprintOptions', function () {
    it('calls npm install with --save', function (done) {
      let MockNpmInstallTask = class extends Task {
        run(options) {
          expect(options.save).to.be.true;
          expect(options['save-dev']).to.not.be.true;
          done();
          return Promise.resolve();
        }
      };

      let addonInstallTask = new AddonInstallTask({
        ui,
        project,
        NpmInstallTask: MockNpmInstallTask,
      });

      addonInstallTask.run({
        blueprintOptions: {
          save: true,
        },
      });
    });
  });

  describe('when saveDev flag specified in blueprintOptions', function () {
    it('calls npm install with --save-dev', function (done) {
      let MockNpmInstallTask = class extends Task {
        run(options) {
          expect(options.save).to.not.be.true;
          expect(options['save-dev']).to.be.true;
          done();
          return Promise.resolve();
        }
      };

      let addonInstallTask = new AddonInstallTask({
        ui,
        project,
        NpmInstallTask: MockNpmInstallTask,
      });

      addonInstallTask.run({
        blueprintOptions: {
          saveDev: true,
        },
      });
    });
  });

  describe('when both save and saveDev flag specified in blueprintOptions', function () {
    it('calls npm install with --save', function (done) {
      let MockNpmInstallTask = class extends Task {
        run(options) {
          expect(options.save).to.be.true;
          expect(options['save-dev']).to.not.be.true;
          done();
          return Promise.resolve();
        }
      };

      let addonInstallTask = new AddonInstallTask({
        ui,
        project,
        NpmInstallTask: MockNpmInstallTask,
      });

      addonInstallTask.run({
        blueprintOptions: {
          save: true,
          saveDev: true,
        },
      });
    });
  });

  describe('when installing from a local directory', function () {
    let tmp, addonDir, generated;

    beforeEach(function () {
      tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'addon-install-'));
      addonDir = path.join(tmp, 'folder-name');
      generated = [];

      project.root = path.join(tmp, 'app');
      project.findAddonByName = (name) => (name === 'my-addon' ? { pkg: { name } } : undefined);
    });

    afterEach(function () {
      fs.removeSync(tmp);
    });

    function install(spec, packageManager = 'npm') {
      let addonInstallTask = new AddonInstallTask({
        ui,
        project,
        NpmInstallTask: class extends Task {
          async run() {
            this.packageManager = { name: packageManager };
          }
        },
        BlueprintTask: class extends Task {
          async run(options) {
            generated.push(...options.args);
          }
        },
      });

      return addonInstallTask.run({ packages: [spec] });
    }

    let specs = {
      'a relative path': () => path.relative(process.cwd(), addonDir),
      'an absolute path': () => addonDir,
      'a file: path': () => `file:${addonDir}`,
    };

    for (let [description, spec] of Object.entries(specs)) {
      it(`runs the default blueprint for ${description}`, async function () {
        fs.outputJsonSync(path.join(addonDir, 'package.json'), { name: 'my-addon' });

        await install(spec());

        expect(generated).to.deep.equal(['my-addon']);
      });
    }

    for (let packageManager of ['pnpm', 'yarn']) {
      it(`resolves a relative path from the project root with ${packageManager}`, async function () {
        fs.outputJsonSync(path.join(addonDir, 'package.json'), { name: 'my-addon' });

        await install('../folder-name', packageManager);

        expect(generated).to.deep.equal(['my-addon']);
      });
    }

    let unusable = {
      'has no package.json': () => fs.ensureDirSync(addonDir),
      'has an invalid package.json': () => fs.outputFileSync(path.join(addonDir, 'package.json'), '{'),
      'has a package.json without a name': () => fs.outputJsonSync(path.join(addonDir, 'package.json'), {}),
    };

    for (let [description, setup] of Object.entries(unusable)) {
      it(`only warns when the directory ${description}`, async function () {
        setup();

        await install(addonDir);

        expect(generated).to.deep.equal([]);
        expect(ui.output).to.include('Could not figure out blueprint name');
      });
    }
  });
});
