import { api } from './client';

export const listGroups = () => api.get('/groups').then((r) => r.data);
export const getGroup = (groupId) => api.get(`/groups/${groupId}`).then((r) => r.data);

export const createGroup = (name, memberIds = []) =>
  api.post('/groups', { name, member_ids: memberIds }).then((r) => r.data);

export const patchGroup = (groupId, patch) =>
  api.patch(`/groups/${groupId}`, patch).then((r) => r.data);

export const deleteGroup = (groupId) =>
  api.delete(`/groups/${groupId}`).then((r) => r.data);

export const addMembers = (groupId, userIds) =>
  api.post(`/groups/${groupId}/members`, { user_ids: userIds }).then((r) => r.data);

export const removeMember = (groupId, userId) =>
  api.delete(`/groups/${groupId}/members/${userId}`).then((r) => r.data);

export const transferOwnership = (groupId, newOwnerId) =>
  api.post(`/groups/${groupId}/transfer`, { new_owner_id: newOwnerId }).then((r) => r.data);

export const listMessages = (groupId, { before = null, limit = 50 } = {}) => {
  const params = { limit };
  if (before) params.before = before;
  return api.get(`/groups/${groupId}/messages`, { params }).then((r) => r.data);
};

export const sendMessage = (groupId, body) =>
  api.post(`/groups/${groupId}/messages`, { body }).then((r) => r.data);

export const markRead = (groupId) =>
  api.post(`/groups/${groupId}/read`).then((r) => r.data);
