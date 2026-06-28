'use strict';

const http = require('http');
const crypto = require('crypto');

let server = null;
let token = null;
let port = 0;
let frpcManager = null;

function _send(res, code, obj) {
  const body = JSON.stringify(obj ?? {});
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function _readJson(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 1_000_000) { req.destroy(); resolve({}); } 
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

async function _route(req, res) {
  
  const auth = req.headers['authorization'] || '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const ok = token && provided &&
    provided.length === token.length &&
    crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(token));
  if (!ok) return _send(res, 401, { error: 'UNAUTHORIZED' });

  const url = new URL(req.url, 'http://127.0.0.1');
  const pathName = url.pathname;

  try {
    if (req.method === 'GET' && pathName === '/ping') {
      return _send(res, 200, { ok: true, frpcAvailable: frpcManager.isAvailable() });
    }

    if (req.method === 'POST' && pathName === '/frpc/ensure') {
      try {
        await frpcManager.ensureDefenderExclusions().catch(() => {});
        const dest = await frpcManager.downloadFrpc();
        return _send(res, 200, { success: true, path: dest });
      } catch (err) {
        return _send(res, 200, { success: false, error: err.message, code: err.code || 'SL-4002' });
      }
    }

    if (req.method === 'POST' && pathName === '/tunnel/start') {
      const body = await _readJson(req);
      if (!body.tunnel || !body.localPort) return _send(res, 400, { error: 'MISSING_FIELDS' });
      const id = String(body.id || `world-${Date.now()}`);
      const r = await frpcManager.startTunnel(
        { serverId: id, tunnel: body.tunnel, localPort: Number(body.localPort) },
        () => {}, 
      );
      return _send(res, 200, { ...r, id });
    }

    if (req.method === 'POST' && pathName === '/tunnel/stop') {
      const body = await _readJson(req);
      const r = await frpcManager.stopTunnel(String(body.id || ''));
      return _send(res, 200, r);
    }

    if (req.method === 'GET' && pathName === '/tunnel/status') {
      const id = url.searchParams.get('id') || '';
      return _send(res, 200, frpcManager.tunnelStatus(id));
    }

    return _send(res, 404, { error: 'NOT_FOUND' });
  } catch (err) {
    return _send(res, 500, { error: err.message });
  }
}

function start(deps = {}) {
  if (server && port && token) return info();
  frpcManager = deps.frpcManager || require('./frpcManager');
  token = crypto.randomBytes(24).toString('hex');
  try {
    server = http.createServer((req, res) => { _route(req, res).catch(() => _send(res, 500, {})); });
    server.on('error', (e) => { try { require('electron')?.app; } catch {} console.warn('[modBridge] server error:', e.message); });
    server.listen(0, '127.0.0.1', () => {
      port = server.address()?.port || 0;
      console.log('[modBridge] listening on 127.0.0.1:' + port);
    });
    return info();
  } catch (err) {
    console.warn('[modBridge] failed to start:', err.message);
    server = null; port = 0; token = null;
    return null;
  }
}

function stop() {
  try { server?.close(); } catch {}
  server = null; port = 0; token = null;
}

function info() {
  if (!server || !port || !token) return null;
  return { host: '127.0.0.1', port, token };
}

module.exports = { start, stop, info };
