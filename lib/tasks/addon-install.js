'use strict';

const Task = require('../models/task');
const SilentError = require('silent-error');
const merge = require('lodash/merge');
const fs = require('fs-extra');
const path = require('path');
const npa = require('npm-package-arg');
const getPackageBaseName = require('../utilities/get-package-base-name');

class AddonInstallTask extends Task {
  constructor(options) {
    super(options);

    this.NpmInstallTask = this.NpmInstallTask || require('./npm-install');
    this.BlueprintTask = this.BlueprintTask || require('./generate-from-blueprint');
  }

  run(options) {
    const { default: chalk } = require('chalk');
    let ui = this.ui;
    let packageNames = options.packages || [];
    let blueprintOptions = options.blueprintOptions || {};
    let commandOptions = blueprintOptions;

    let npmInstall = new this.NpmInstallTask({
      ui: this.ui,
      project: this.project,
    });

    let blueprintInstall = new this.BlueprintTask({
      ui: this.ui,
      project: this.project,
      testing: this.testing,
    });

    ui.startProgress(chalk.green('Installing addon package'), chalk.green('.'));

    return npmInstall
      .run({
        packages: packageNames,
        save: commandOptions.save,
        'save-dev': !commandOptions.save,
        'save-exact': commandOptions.saveExact,
        packageManager: commandOptions.packageManager,
      })
      .then(() => this.project.reloadAddons())
      .then(() => {
        // npm resolves relative paths from the working directory, pnpm and yarn from the project root
        let installDirectory = ['pnpm', 'yarn'].includes(npmInstall.packageManager?.name)
          ? this.project.root
          : process.cwd();

        return this.installBlueprint(blueprintInstall, packageNames, blueprintOptions, installDirectory);
      })
      .finally(() => ui.stopProgress())
      .then(() => ui.writeLine(chalk.green('Installed addon package.')));
  }

  installBlueprint(install, packageNames, blueprintOptions, installDirectory) {
    let blueprintName,
      taskOptions,
      addonInstall = this;

    return packageNames.reduce(
      (promise, packageName) =>
        promise.then(() => {
          blueprintName = addonInstall.findDefaultBlueprintName(packageName, installDirectory);
          if (blueprintName) {
            taskOptions = merge(
              {
                args: [blueprintName],
                ignoreMissingMain: true,
              },
              blueprintOptions || {}
            );

            return install.run(taskOptions);
          } else {
            addonInstall.ui.writeWarnLine(
              `Could not figure out blueprint name from: "${packageName}". ` +
                `Please install the addon blueprint via "ember generate <addon-name>" if necessary.`
            );
          }
        }),
      Promise.resolve()
    );
  }

  findDefaultBlueprintName(givenName, installDirectory) {
    let packageName = getPackageBaseName(givenName) || this.findLocalPackageName(givenName, installDirectory);
    if (!packageName) {
      return null;
    }

    let addon = this.project.findAddonByName(packageName);
    if (!addon) {
      throw new SilentError(`Install failed. Could not find addon with name: ${givenName}`);
    }

    let emberAddon = addon.pkg['ember-addon'];

    if (emberAddon && emberAddon.defaultBlueprint) {
      return emberAddon.defaultBlueprint;
    }

    return packageName;
  }

  findLocalPackageName(givenName, installDirectory) {
    let { type, fetchSpec } = npa(givenName, installDirectory);
    if (type !== 'directory') {
      return null;
    }

    try {
      return fs.readJsonSync(path.join(fetchSpec, 'package.json')).name;
    } catch (_err) {
      return null;
    }
  }
}

module.exports = AddonInstallTask;
