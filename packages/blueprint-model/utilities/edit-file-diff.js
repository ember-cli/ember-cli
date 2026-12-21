'use strict';

const fs = require('fs');
const os = require('os');
const util = require('util');
const { applyPatch, createPatch } = require('diff');
const path = require('path');
const SilentError = require('silent-error');
const openEditor = require('./open-editor');
const hash = require('promise.hash.helper');

const readFile = util.promisify(fs.readFile);
const writeFile = util.promisify(fs.writeFile);

class EditFileDiff {
  constructor(options) {
    this.info = options.info;

    this.tmpDifferenceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-file-diff-'));
  }

  edit() {
    return hash({
      input: this.info.render(),
      output: readFile(this.info.outputPath),
    })
      .then(this.invokeEditor.bind(this))
      .then(this.applyPatch.bind(this))
      .finally(this.cleanUp.bind(this));
  }

  cleanUp() {
    fs.rmSync(this.tmpDifferenceDir, { recursive: true, force: true });
  }

  applyPatch(resultHash) {
    return hash({
      diffString: readFile(resultHash.diffPath),
      currentString: readFile(resultHash.outputPath),
    }).then((result) => {
      let appliedDiff = applyPatch(result.currentString.toString(), result.diffString.toString());

      if (!appliedDiff) {
        let message = 'Patch was not cleanly applied.';
        this.info.ui.writeLine(`${message} Please choose another action.`);
        throw new SilentError(message);
      }

      return writeFile(resultHash.outputPath, appliedDiff);
    });
  }

  invokeEditor(result) {
    let info = this.info;
    let diff = createPatch(info.outputPath, result.output.toString(), result.input);
    let diffPath = path.join(this.tmpDifferenceDir, 'currentDiff.diff');

    return writeFile(diffPath, diff)
      .then(() => openEditor(diffPath))
      .then(() => ({ outputPath: info.outputPath, diffPath }));
  }
}

module.exports = EditFileDiff;
