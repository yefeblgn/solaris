'use strict';

const Store = require('electron-store');

const store = new Store({
  name: 'solaris-data',
  defaults: {
    user: null,
    minecraft: {
      nickname: null,
      fabricVersion: null,
      installedVersion: null,
    },
    settings: {
      maxRam: '4G',
      minRam: '1G',
      javaPath: null,
      resolution: '1600x900',
      fullscreen: false,
      betaBranch: 'public',
      betaKey: '',
    },
  },
});

module.exports = store;
