'use strict';
// Where things live. Normally everything is in the project folder.
// In the packaged app (NaughtyList.exe) the game files are built in, and the files you
// edit (family.json, settings.txt, the music folder) sit next to the exe.

const fs = require('fs');
const path = require('path');

const IS_APP = !!process.pkg;
const BUNDLE = path.join(__dirname, '..');
const HOME = process.env.NL_HOME || (IS_APP ? path.dirname(process.execPath) : BUNDLE);

// A file next to the exe wins; otherwise use the built-in copy
const userOrBundled = (name) => {
  const mine = path.join(HOME, name);
  return fs.existsSync(mine) ? mine : path.join(BUNDLE, name);
};

module.exports = {
  IS_APP,
  BUNDLE,
  HOME,
  PUBLIC: path.join(BUNDLE, 'public'),
  CONTENT: path.join(BUNDLE, 'content'),
  MUSIC: path.join(HOME, 'music'),
  TTS_CACHE: path.join(HOME, '.tts-cache'),
  familyFile: () => process.env.FAMILY_FILE || userOrBundled('family.json'),
  // settings.txt is easier to make in Notepad than .env; both work
  settingsFiles: () => ['.env', 'settings.txt', '.env.txt'].map((f) => path.join(HOME, f)),
};
