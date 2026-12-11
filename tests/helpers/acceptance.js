'use strict';

const path = require('path');
// eslint-disable-next-line n/no-unpublished-require
const tmp = require('tmp-promise');
const { execa } = require('execa');

const runCommand = require('./run-command');

let runCommandOptions = {
  // Note: We must override the default logOnFailure logging, because we are
  // not inside a test.
  log() {
    return; // no output for initial application build
  },
};

function applyCommand(command, name /*, ...flags*/) {
  let flags = [].slice.call(arguments, 2, arguments.length);
  let binaryPath = path.resolve(path.join(__dirname, '..', '..', 'bin', 'ember'));
  let args = [binaryPath, command, name, '--watcher=node', '--skip-git', runCommandOptions];

  flags.forEach(function (flag) {
    args.splice(2, 0, flag);
  });

  return runCommand.apply(undefined, args);
}

/**
 *
 * @param {string} projectName
 * @param {string} options.command defaults to new
 * @returns {Promise<{ result: string, path: string, cleanup: () => void }>} an object containing command result, path, and a cleanup function;
 */
async function createAndInstallTestTargets(projectName, options) {
  let outputDir = await tmp.dir({ unsafeCleanup: true });

  let command = options?.command ?? 'new';

  let result = await applyCommand(command, projectName, '--skip-npm', `--directory=${outputDir.path}`);

  // we need to link these packages before we try to run pnpm install so it always uses the current version of ember-cli and the sub-packages
  for (let pkg of ['.', 'packages/app-blueprint', 'packages/addon-blueprint']) {
    await execa('pnpm', ['link', path.join(__dirname, `../../${pkg}`)], {
      preferLocal: true,
      cwd: outputDir.path,
    });
  }

  await execa('pnpm', ['install', '--prefer-offline'], {
    preferLocal: true,
    cwd: outputDir.path,
  });

  return {
    result,
    cleanup: outputDir.cleanup,
    path: outputDir.path,
  };
}

module.exports = {
  createAndInstallTestTargets,
};
