'use strict';

const crypto = require('crypto');
const { BrowserWindow } = require('electron');
const axios = require('axios');

const MS_REDIRECT_URI = 'http://localhost:7634/callback';

function base64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generatePKCE() {
  const verifier = base64url(crypto.randomBytes(32));
  const challenge = base64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

async function startMicrosoftLogin(clientId, tenantId = 'consumers') {
  const { verifier, challenge } = generatePKCE();
  const state = crypto.randomBytes(16).toString('hex');

  const authUrl = new URL(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize`
  );
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', MS_REDIRECT_URI);
  authUrl.searchParams.set('scope', 'XboxLive.signin offline_access');
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('prompt', 'select_account');

  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      width: 480, height: 680, modal: false, autoHideMenuBar: true,
      title: 'Microsoft ile Giriş',
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    win.loadURL(authUrl.toString());
    let handled = false;

    function handleUrl(url) {
      if (!url.startsWith(MS_REDIRECT_URI)) return;
      if (handled) return;
      handled = true;
      const params = new URL(url).searchParams;
      const code = params.get('code');
      const err  = params.get('error');
      if (params.get('state') !== state) reject(new Error('state_mismatch'));
      else if (err)  reject(new Error(`OAUTH_ERROR:${err}`));
      else if (code) resolve({ code, redirectUri: MS_REDIRECT_URI, codeVerifier: verifier });
      else           reject(new Error('NO_CODE'));
      setImmediate(() => { if (!win.isDestroyed()) win.destroy(); });
    }

    win.webContents.on('will-redirect', (_e, url) => handleUrl(url));
    win.webContents.on('did-navigate',  (_e, url) => handleUrl(url));
    win.webContents.on('will-navigate', (_e, url) => handleUrl(url));
    win.on('closed', () => { if (!handled) reject(new Error('user_cancelled')); });
  });
}

const MC_CLIENT_ID = '00000000402b5328';
const MC_REDIRECT  = 'https://login.live.com/oauth20_desktop.srf';
const MC_TOKEN_URL = 'https://login.live.com/oauth20_token.srf';

async function _exchangeMsCode(code) {
  const res = await axios.post(
    MC_TOKEN_URL,
    new URLSearchParams({
      client_id:    MC_CLIENT_ID,
      code,
      grant_type:   'authorization_code',
      redirect_uri: MC_REDIRECT,
    }).toString(),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 15000,
      validateStatus: () => true }
  );
  if (res.status !== 200) {
    const detail = res.data?.error_description || res.data?.error || res.status;
    throw new Error(`ms_token_failed:${detail}`);
  }
  return res.data; 
}

async function _msToXbox(msAccessToken) {
  const res = await axios.post(
    'https://user.auth.xboxlive.com/user/authenticate',
    {
      Properties: {
        AuthMethod: 'RPS',
        SiteName:   'user.auth.xboxlive.com',
        RpsTicket:  `d=${msAccessToken}`,
      },
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType:    'JWT',
    },
    { headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      timeout: 15000, validateStatus: () => true }
  );
  if (res.status !== 200) throw new Error(`xbl_auth_failed:${res.status}`);
  return {
    xblToken: res.data.Token,
    userHash: res.data.DisplayClaims.xui[0].uhs,
  };
}

async function _xboxToXsts(xblToken) {
  const res = await axios.post(
    'https://xsts.auth.xboxlive.com/xsts/authorize',
    {
      Properties: { SandboxId: 'RETAIL', UserTokens: [xblToken] },
      RelyingParty: 'rp://api.minecraftservices.com/',
      TokenType: 'JWT',
    },
    { headers: { Accept: 'application/json' }, timeout: 15000, validateStatus: () => true }
  );
  if (res.status === 401) {
    const xerr = res.data?.XErr;
    if (xerr === 2148916233) throw new Error('no_xbox_account');
    throw new Error(`xsts_failed:${xerr}`);
  }
  if (res.status !== 200) throw new Error(`xsts_http:${res.status}`);
  return res.data.Token;
}

async function _xstsToMinecraft(xstsToken, userHash) {
  const res = await axios.post(
    'https://api.minecraftservices.com/authentication/login_with_xbox',
    { identityToken: `XBL3.0 x=${userHash};${xstsToken}` },
    { headers: { Accept: 'application/json' }, timeout: 15000, validateStatus: () => true }
  );
  if (res.status === 404) throw new Error('no_minecraft_license');
  if (res.status !== 200) throw new Error(`mc_auth_http:${res.status}`);
  return res.data.access_token;
}

async function _getMcProfile(mcToken) {
  const res = await axios.get(
    'https://api.minecraftservices.com/minecraft/profile',
    { headers: { Authorization: `Bearer ${mcToken}` }, timeout: 15000, validateStatus: () => true }
  );
  if (res.status === 404) throw new Error('no_minecraft_license');
  if (res.status !== 200) throw new Error(`mc_profile_http:${res.status}`);
  return res.data; 
}

async function startMinecraftLink() {
  const authUrl = new URL('https://login.live.com/oauth20_authorize.srf');
  authUrl.searchParams.set('client_id',     MC_CLIENT_ID);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri',  MC_REDIRECT);
  authUrl.searchParams.set('scope',         'XboxLive.signin offline_access');
  authUrl.searchParams.set('display',       'touch');
  authUrl.searchParams.set('prompt',        'select_account');

  const code = await new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      width: 500, height: 700, autoHideMenuBar: true,
      title: 'Minecraft ile Giriş Yap',
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    win.loadURL(authUrl.toString());
    let handled = false;

    function handleUrl(url) {
      if (!url.startsWith(MC_REDIRECT)) return;
      if (handled) return;
      handled = true;
      const params = new URL(url).searchParams;
      const c   = params.get('code');
      const err = params.get('error');
      if (err) reject(new Error(`oauth_error:${err}`));
      else if (c) resolve(c);
      else reject(new Error('no_code'));
      setImmediate(() => { if (!win.isDestroyed()) win.destroy(); });
    }

    win.webContents.on('will-redirect', (_e, url) => handleUrl(url));
    win.webContents.on('did-navigate',  (_e, url) => handleUrl(url));
    win.webContents.on('will-navigate', (_e, url) => handleUrl(url));
    win.on('closed', () => { if (!handled) reject(new Error('user_cancelled')); });
  });

  const msTokens = await _exchangeMsCode(code);
  const msAccess  = msTokens.access_token;
  const msRefresh = msTokens.refresh_token;

  const { xblToken, userHash } = await _msToXbox(msAccess);
  const xstsToken = await _xboxToXsts(xblToken);
  const mcToken   = await _xstsToMinecraft(xstsToken, userHash);

  const profile = await _getMcProfile(mcToken);

  return {
    msRefreshToken: msRefresh,
    mcAccessToken:  mcToken,
    mcUuid:         profile.id,
    mcUsername:     profile.name,
  };
}

module.exports = { startMicrosoftLogin, startMinecraftLink };
