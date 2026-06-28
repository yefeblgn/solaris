import { api } from './client';

export const getMyPresence = () => api.get('/presence/me').then((r) => r.data);
export const setMyPresence = (state, { mc_version = null, server = null } = {}) =>
  api.put('/presence/me', { state, mc_version, server }).then((r) => r.data);
