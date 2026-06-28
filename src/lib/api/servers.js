import { api } from './client';

export const discoverServers = (q = '') =>
  api.get('/servers/discover', { params: q ? { q } : undefined }).then((r) => r.data);

export const createTunnel = (payload) =>
  api.post('/servers/tunnel', payload).then((r) => r.data);

export const listMyTunnels = () =>
  api.get('/servers/tunnel').then((r) => r.data);

export const deleteTunnel = (tunnelId) =>
  api.delete(`/servers/tunnel/${tunnelId}`).then((r) => r.data);

export const tunnelHeartbeat = (tunnelId) =>
  api.post(`/servers/tunnel/${tunnelId}/heartbeat`).then((r) => r.data);
