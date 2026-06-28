import { api } from './client';

export const getModManifest = ({ mc = '1.21.1', loader = 'fabric' } = {}) =>
  api.get('/mods/manifest', { params: { mc, loader } }).then((r) => r.data);

export const validateBetaKey = (key) =>
  api.get('/mods/validate-beta-key', { params: { key } }).then((r) => r.data);

export const verifyBetaAccess = () =>
  api.get('/mods/verify-beta-access').then((r) => r.data);

export const redeemBetaKey = (key) =>
  api.post('/mods/redeem-beta-key', null, { params: { key } }).then((r) => r.data);

export const getClientBuilds = ({ mc = '1.21.1', betaKey } = {}) =>
  api.get('/mods/client-builds', { params: { mc, ...(betaKey ? { beta_key: betaKey } : {}) } }).then((r) => r.data);

