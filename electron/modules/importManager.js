'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const GAME_DIR = path.join(os.homedir(), 'AppData', 'Roaming', 'SolarisLauncher');

const LAUNCHERS = [
  {
    id: 'lunar',
    name: 'Lunar Client',

    dirs: [
      path.join(os.homedir(), '.lunarclient', 'offline', 'multiver'),
      path.join(os.homedir(), '.lunarclient', 'offline', '1.21', '.minecraft'),
      path.join(os.homedir(), '.lunarclient', 'offline', '1.20', '.minecraft'),
      path.join(os.homedir(), '.lunarclient', 'offline', '1.19', '.minecraft'),
      path.join(os.homedir(), '.lunarclient', 'offline', '1.16', '.minecraft'),
      path.join(os.homedir(), '.lunarclient', 'offline', '1.8', '.minecraft'),
    ],
  },
  {
    id: 'badlion',
    name: 'Badlion Client',
    dirs: [
      path.join(os.homedir(), 'AppData', 'Roaming', '.blclient', 'minecraft'),
    ],
  },
  {
    id: 'feather',
    name: 'Feather Client',
    dirs: [
      path.join(os.homedir(), 'AppData', 'Roaming', 'FeatherClient'),
      path.join(os.homedir(), 'AppData', 'Roaming', '.feather'),
      path.join(os.homedir(), '.feather', 'data', 'minecraft'),
    ],
  },
  {
    id: 'tlauncher',
    name: 'TLauncher',
    dirs: [
      path.join(os.homedir(), 'AppData', 'Roaming', '.minecraft'),
    ],
  },
];

const IMPORT_ITEMS = ['options', 'config', 'mods', 'resourcepacks', 'shaderpacks'];

function exists(p) {
  try { fs.accessSync(p); return true; } catch { return false; }
}

function findLauncherDir(launcher) {
  for (const d of launcher.dirs) {
    if (exists(d)) return d;
  }
  return null;
}

function getAvailable(launcherDir) {
  const result = {};
  result.options = exists(path.join(launcherDir, 'options.txt'));
  result.config = exists(path.join(launcherDir, 'config'));
  result.mods = exists(path.join(launcherDir, 'mods'));
  result.resourcepacks = exists(path.join(launcherDir, 'resourcepacks'));
  result.shaderpacks = exists(path.join(launcherDir, 'shaderpacks'));
  return result;
}

function copyItem(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyItem(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function mergeDir(srcDir, destDir) {
  if (!exists(srcDir)) return { copied: 0, skipped: 0 };
  fs.mkdirSync(destDir, { recursive: true });
  let copied = 0, skipped = 0;
  for (const entry of fs.readdirSync(srcDir)) {
    const src = path.join(srcDir, entry);
    const dest = path.join(destDir, entry);
    if (exists(dest)) { skipped++; continue; }
    try { copyItem(src, dest); copied++; } catch { skipped++; }
  }
  return { copied, skipped };
}

function detect() {
  return LAUNCHERS.map(launcher => {
    const dir = findLauncherDir(launcher);
    return {
      id: launcher.id,
      name: launcher.name,
      dir,
      found: !!dir,
      available: dir ? getAvailable(dir) : {},
    };
  });
}

function importFrom(launcherId, selections) {
  const launcher = LAUNCHERS.find(l => l.id === launcherId);
  if (!launcher) throw new Error(`Unknown launcher: ${launcherId}`);

  const srcDir = findLauncherDir(launcher);
  if (!srcDir) throw new Error(`${launcher.name} not found`);

  const results = {};

  if (selections.options && exists(path.join(srcDir, 'options.txt'))) {
    const dest = path.join(GAME_DIR, 'options.txt');
    try {
      fs.mkdirSync(GAME_DIR, { recursive: true });
      fs.copyFileSync(path.join(srcDir, 'options.txt'), dest);
      results.options = { ok: true };
    } catch (e) {
      results.options = { ok: false, error: e.message };
    }
  }

  for (const dir of ['config', 'mods', 'resourcepacks', 'shaderpacks']) {
    if (!selections[dir]) continue;
    const src = path.join(srcDir, dir);
    const dest = path.join(GAME_DIR, dir);
    if (!exists(src)) { results[dir] = { ok: false, error: 'not found' }; continue; }
    try {
      const { copied, skipped } = mergeDir(src, dest);
      results[dir] = { ok: true, copied, skipped };
    } catch (e) {
      results[dir] = { ok: false, error: e.message };
    }
  }

  return results;
}

module.exports = { detect, importFrom, IMPORT_ITEMS };
