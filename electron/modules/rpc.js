'use strict';

const { ipcMain } = require('electron');

const RPC_CLIENT_ID = '1503086617416695983';

let rpc = null;
let connected = false;
let connectPromise = null;
let mainWindow = null;
let reconnectTimer = null;
let reconnectDelay = 5000;   
let intentionalDisconnect = false;
let rpcRegistered = false;

let pendingJoin = null; 

function getPendingJoin() {
  if (!pendingJoin) return null;
  if (Date.now() > pendingJoin.expiresAt) { pendingJoin = null; return null; }
  return { host: pendingJoin.host, port: pendingJoin.port };
}

function clearPendingJoin() {
  pendingJoin = null;
}

function setMainWindow(win) {
  mainWindow = win;
}

function isConfigured() {
  return !!RPC_CLIENT_ID;
}

function scheduleReconnect() {
  if (intentionalDisconnect || reconnectTimer) return;
  console.log(`[RPC] Reconnecting in ${reconnectDelay / 1000}s…`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect().catch(() => {});
  }, reconnectDelay);
  
  reconnectDelay = Math.min(reconnectDelay * 2, 60000);
}

async function connect() {
  if (!isConfigured()) return;
  if (connected) return;
  if (connectPromise) return connectPromise;

  intentionalDisconnect = false;

  connectPromise = (async () => {
    try {
      const DiscordRPC = require('discord-rpc');
      if (!rpcRegistered) {
        DiscordRPC.register(RPC_CLIENT_ID);
        rpcRegistered = true;
      }
      rpc = new DiscordRPC.Client({ transport: 'ipc' });

      await rpc.login({ clientId: RPC_CLIENT_ID });
      connected = true;
      reconnectDelay = 5000; 
      console.log('[RPC] Connected');

      rpc.subscribe('ACTIVITY_JOIN', ({ secret }) => {
        console.log('[RPC] ACTIVITY_JOIN secret:', secret);
        try {
          
          const [host, rawPort] = secret.split(':');
          const port = rawPort ? parseInt(rawPort, 10) : 25565;
          
          pendingJoin = { host, port, expiresAt: Date.now() + 5 * 60 * 1000 };
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            if (!mainWindow.isVisible()) mainWindow.show();
            mainWindow.focus();
            mainWindow.webContents.send('rpc:joinGame', { host, port });
          }
        } catch (err) {
          console.warn('[RPC] ACTIVITY_JOIN parse error:', err.message);
        }
      }).catch((err) => {
        console.warn('[RPC] ACTIVITY_JOIN subscribe failed:', err.message);
      });

      rpc.subscribe('ACTIVITY_JOIN_REQUEST', (request) => {
        console.log('[RPC] ACTIVITY_JOIN_REQUEST from', request?.user?.username);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('rpc:joinRequest', {
            userId:   request?.user?.id,
            username: request?.user?.username,
            avatar:   request?.user?.avatar,
          });
        }
      }).catch((err) => {
        console.warn('[RPC] ACTIVITY_JOIN_REQUEST subscribe failed:', err.message);
      });

      rpc.on('disconnected', () => {
        console.log('[RPC] Disconnected');
        connected = false;
        rpc = null;
        connectPromise = null;
        scheduleReconnect();
      });
    } catch (err) {
      console.warn('[RPC] Connect failed:', err.message);
      rpc = null;
      connected = false;
      connectPromise = null;
      scheduleReconnect();
    }
  })();

  return connectPromise;
}

async function setActivity(activity) {
  if (!isConfigured()) return;
  if (!connected) await connect();
  if (!connected || !rpc) return;
  try {
    await rpc.setActivity(activity);
  } catch (err) {
    console.warn('[RPC] setActivity failed:', err.message);
  }
}

async function clearActivity() {
  if (!connected || !rpc) return;
  try {
    await rpc.clearActivity();
  } catch (err) {
    console.warn('[RPC] clearActivity failed:', err.message);
  }
}

async function disconnect() {
  intentionalDisconnect = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (!rpc) return;
  try {
    await rpc.destroy();
  } catch {}
  rpc = null;
  connected = false;
  connectPromise = null;
  console.log('[RPC] Disconnected');
}

function registerIpc() {
  ipcMain.on('rpc:setActivity', (_, activity) => {
    setActivity(activity || {}).catch(() => {});
  });

  ipcMain.on('rpc:clear', () => {
    clearActivity().catch(() => {});
  });

  ipcMain.handle('rpc:getPendingJoin', () => getPendingJoin());
  ipcMain.handle('rpc:clearPendingJoin', () => { clearPendingJoin(); return true; });
}

module.exports = { connect, disconnect, setActivity, clearActivity, registerIpc, setMainWindow, getPendingJoin, clearPendingJoin };
