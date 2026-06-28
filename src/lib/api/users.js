import { api } from './client';

export const getMe = () => api.get('/users/me').then((r) => r.data);
export const patchMe = (patch) => api.patch('/users/me', patch).then((r) => r.data);
export const changeUsername = (newUsername) =>
  api.post('/users/me/username', { new_username: newUsername }).then((r) => r.data);
export const getUser = (id) => api.get(`/users/${id}`).then((r) => r.data);
export const listLauncherUsers = ({ cursor = null, limit = 50, filter = null } = {}) => {
  const params = {};
  if (cursor) params.cursor = cursor;
  if (limit) params.limit = limit;
  if (filter) params.filter = filter;
  return api.get('/launcher-users', { params }).then((r) => r.data);
};

export const getBadges = () => api.get('/badges').then(r => r.data);

export const unlinkMicrosoft = () => api.delete('/users/me/microsoft');
export const unlinkGoogle    = () => api.delete('/users/me/google');

export const uploadBanner = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post('/users/me/banner', fd).then((r) => r.data);
};
export const resetBanner = () => api.delete('/users/me/banner').then((r) => r.data);
