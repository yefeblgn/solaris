import { api, setTokens, clearTokens } from './client';

export async function exchangeDiscordCode({ code, redirectUri, codeVerifier, device }) {
  const res = await api.post('/auth/discord/exchange', {
    code,
    redirect_uri: redirectUri,
    code_verifier: codeVerifier,
    device,
  });
  const { access, refresh, user } = res.data;
  await setTokens(access, refresh);
  return { user };
}

export async function emailRegister({ username, email, password }) {
  const res = await api.post('/auth/register', { username, email, password });
  const { access, refresh, user } = res.data;
  await setTokens(access, refresh);
  return { user };
}

export async function emailLogin({ email, password }) {
  const res = await api.post('/auth/login/email', { email, password });
  const { access, refresh, user } = res.data;
  await setTokens(access, refresh);
  return { user };
}

export async function oauthExchange({ provider, code, redirectUri, codeVerifier, device, linkToCurrent = false }) {
  const res = await api.post('/auth/oauth/exchange', {
    provider,
    code,
    redirect_uri: redirectUri,
    code_verifier: codeVerifier,
    device,
    link_to_current: linkToCurrent,
  });
  const { access, refresh, user } = res.data;
  if (!linkToCurrent) await setTokens(access, refresh);
  return { access, refresh, user };
}

export async function logout() {
  try {
    const refresh = (await window.electronAPI?.secureStore?.get?.('auth.refresh')) || null;
    if (refresh) await api.post('/auth/logout', { refresh });
  } catch {}
  await clearTokens();
}
