'use strict';

const { Tray, Menu, nativeImage, app } = require('electron');
const path = require('path');
const i18n = require('./i18n');

let tray = null;
let offLang = null;

function createTray(mainWindow) {
  if (tray) return tray;

  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'assets', 'solarisicon.ico')
    : path.join(__dirname, '..', '..', 'assets', 'solarisicon.ico');

  const img = nativeImage.createFromPath(iconPath);
  tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 }));
  tray.setToolTip('Solaris Launcher');

  const showMain = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.focus();
  };

  const navigateTo = (tab) => {
    showMain();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send('tray:navigate', tab);
  };

  const buildMenu = () => Menu.buildFromTemplate([
    { label: i18n.t('tray.home'),     click: () => navigateTo('home') },
    { label: i18n.t('tray.servers'),  click: () => navigateTo('servers') },
    { label: i18n.t('tray.mods'),     click: () => navigateTo('mods') },
    { label: i18n.t('tray.versions'), click: () => navigateTo('versions') },
    { label: i18n.t('tray.news'),     click: () => navigateTo('news') },
    {
      label: i18n.t('tray.settings'),
      click: () => {
        showMain();
        if (!mainWindow || mainWindow.isDestroyed()) return;
        mainWindow.webContents.send('tray:openSettings');
      },
    },
    { type: 'separator' },
    {
      label: i18n.t('tray.quit'),
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(buildMenu());
  tray.on('click', showMain);
  tray.on('double-click', showMain);

  offLang = i18n.onChange(() => {
    if (tray && !tray.isDestroyed()) tray.setContextMenu(buildMenu());
  });

  return tray;
}

function destroyTray() {
  if (offLang) { offLang(); offLang = null; }
  if (tray && !tray.isDestroyed()) {
    tray.destroy();
  }
  tray = null;
}

function getTray() {
  return tray;
}

module.exports = { createTray, destroyTray, getTray };
