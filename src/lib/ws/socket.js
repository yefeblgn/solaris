
import { WS_URL, getAccessToken } from '../api/client';

const HEARTBEAT_MS = 30_000;
const MAX_BACKOFF_MS = 30_000;

let ws = null;
let backoff = 1000;
let heartbeatTimer = null;
let manualClose = false;
const handlers = new Map();
let connectedAt = null;
let currentHeartbeatState = 'online';
let heartbeatExtra = {};

export function setHeartbeatState(state) {
  currentHeartbeatState = state;
}

export function setHeartbeatPayload(extra) {
  heartbeatExtra = extra || {};
}

export function on(type, handler) {
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type).add(handler);
  return () => handlers.get(type)?.delete(handler);
}

function dispatch(envelope) {
  if (!envelope || typeof envelope !== 'object') return;
  const set = handlers.get(envelope.type);
  if (!set) return;
  for (const h of set) {
    try { h(envelope.payload, envelope); } catch (err) { console.warn('[ws]', envelope.type, err); }
  }
}

function clearHeartbeat() {
  if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
}

function scheduleHeartbeat() {
  clearHeartbeat();
  heartbeatTimer = setInterval(() => {
    send({ type: 'presence.heartbeat', payload: { state: currentHeartbeatState, source: 'launcher', ...heartbeatExtra } });
  }, HEARTBEAT_MS);
}

export function send(envelope) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return false;
  try { ws.send(JSON.stringify(envelope)); return true; }
  catch { return false; }
}

export function isConnected() {
  return ws && ws.readyState === WebSocket.OPEN;
}

function open() {
  const token = getAccessToken();
  if (!token) return;
  manualClose = false;
  const url = `${WS_URL}?token=${encodeURIComponent(token)}`;
  try {
    ws = new WebSocket(url);
  } catch (err) {
    console.warn('[ws] construct failed', err);
    scheduleReconnect();
    return;
  }

  ws.onopen = () => {
    backoff = 1000;
    connectedAt = Date.now();
    scheduleHeartbeat();
    dispatch({ type: 'ws.open', payload: {} });
  };
  ws.onmessage = (ev) => {
    try { dispatch(JSON.parse(ev.data)); } catch {}
  };
  ws.onclose = () => {
    clearHeartbeat();
    dispatch({ type: 'ws.close', payload: {} });
    if (!manualClose) scheduleReconnect();
  };
  ws.onerror = () => { try { ws.close(); } catch {} };
}

function scheduleReconnect() {
  setTimeout(() => {
    backoff = Math.min(backoff * 1.7, MAX_BACKOFF_MS);
    open();
  }, backoff);
}

export function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  open();
}

export function disconnect() {
  manualClose = true;
  clearHeartbeat();
  if (ws) { try { ws.close(); } catch {} }
  ws = null;
}

export function reconnectNow() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  backoff = 1000;
  open();
}
