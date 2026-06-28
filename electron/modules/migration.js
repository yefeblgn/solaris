'use strict';

const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const V2_OLD_GAME_DIR = 'MineciXLauncher';
const V2_NEW_GAME_DIR = 'BLGNLauncher';
const V2_OLD_STORE    = 'minecix-data';
const V2_NEW_STORE    = 'blgn-data';
const V2_FLAG         = '.blgn-migration-v2.json';

const V3_OLD_GAME_DIR = 'BLGNLauncher';
const V3_NEW_GAME_DIR = 'SolarisLauncher';
const V3_OLD_STORE    = 'blgn-data';
const V3_NEW_STORE    = 'solaris-data';
const V3_FLAG         = '.solaris-migration-v3.json';

function moveDir(src, dest) {
  try {
    fs.renameSync(src, dest);
    return { moved: true, method: 'rename' };
  } catch (err) {
    if (err.code !== 'EXDEV' && err.code !== 'EPERM' && err.code !== 'EACCES') {
      throw err;
    }
  }
  copyDirRecursive(src, dest);
  fs.rmSync(src, { recursive: true, force: true });
  return { moved: true, method: 'copy' };
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else if (entry.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(s), d);
    else fs.copyFileSync(s, d);
  }
}

function migrateStoreFile(userDataDir, oldName, newName) {
  const oldFile = path.join(userDataDir, `${oldName}.json`);
  const newFile = path.join(userDataDir, `${newName}.json`);

  if (!fs.existsSync(oldFile)) return { migrated: false, reason: 'no-old-file' };
  if (fs.existsSync(newFile)) return { migrated: false, reason: 'new-already-exists' };

  fs.copyFileSync(oldFile, newFile);
  try { fs.unlinkSync(oldFile); } catch {}
  return { migrated: true };
}

function runDirMigration(appData, oldName, newName) {
  const oldDir = path.join(appData, oldName);
  const newDir = path.join(appData, newName);
  if (fs.existsSync(oldDir) && !fs.existsSync(newDir)) {
    const r = moveDir(oldDir, newDir);
    console.log(`[Migration] Game dir ${r.method}: ${oldDir} → ${newDir}`);
    return r;
  } else if (fs.existsSync(oldDir) && fs.existsSync(newDir)) {
    console.warn(`[Migration] Both ${oldName} and ${newName} exist; leaving old in place`);
    return { moved: false, reason: 'both-exist' };
  }
  return { moved: false, reason: 'no-old-dir' };
}

async function runMineciXToBLGNMigration() {
  const appData  = app.getPath('appData');
  const userData = app.getPath('userData');
  const flagPath = path.join(userData, V2_FLAG);

  if (fs.existsSync(flagPath)) return { skipped: true, reason: 'already-done' };

  const result = { skipped: false, gameDir: { moved: false }, store: { migrated: false }, errors: [] };

  try {
    result.gameDir = runDirMigration(appData, V2_OLD_GAME_DIR, V2_NEW_GAME_DIR);
  } catch (err) {
    console.error('[Migration v2] Game dir move failed:', err.message);
    result.errors.push({ phase: 'gameDir', message: err.message });
  }

  try {
    result.store = migrateStoreFile(userData, V2_OLD_STORE, V2_NEW_STORE);
    if (result.store.migrated) console.log('[Migration v2] Store JSON migrated to blgn-data');
  } catch (err) {
    console.error('[Migration v2] Store migration failed:', err.message);
    result.errors.push({ phase: 'store', message: err.message });
  }

  try {
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(flagPath, JSON.stringify({ done: true, at: new Date().toISOString(), result }, null, 2));
  } catch (err) {
    console.warn('[Migration v2] Could not write flag:', err.message);
  }

  return result;
}

async function runBLGNToSolarisMigration() {
  const appData  = app.getPath('appData');
  const userData = app.getPath('userData');
  const flagPath = path.join(userData, V3_FLAG);

  if (fs.existsSync(flagPath)) return { skipped: true, reason: 'already-done' };

  const result = { skipped: false, gameDir: { moved: false }, store: { migrated: false }, errors: [] };

  try {
    result.gameDir = runDirMigration(appData, V3_OLD_GAME_DIR, V3_NEW_GAME_DIR);
  } catch (err) {
    console.error('[Migration v3] Game dir move failed:', err.message);
    result.errors.push({ phase: 'gameDir', message: err.message });
  }

  try {
    result.store = migrateStoreFile(userData, V3_OLD_STORE, V3_NEW_STORE);
    if (result.store.migrated) console.log('[Migration v3] Store JSON migrated to solaris-data');
  } catch (err) {
    console.error('[Migration v3] Store migration failed:', err.message);
    result.errors.push({ phase: 'store', message: err.message });
  }

  try {
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(flagPath, JSON.stringify({ done: true, at: new Date().toISOString(), result }, null, 2));
  } catch (err) {
    console.warn('[Migration v3] Could not write flag:', err.message);
  }

  return result;
}

module.exports = { runMineciXToBLGNMigration, runBLGNToSolarisMigration };
