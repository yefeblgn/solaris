import { api } from './client';

export const listFriends = () => api.get('/friends').then((r) => r.data);
export const listRequests = () => api.get('/friends/requests').then((r) => r.data);

export const sendFriendRequest = async (targetUserId) => {
  try {
    const res = await api.post('/friends/requests', { target_user_id: targetUserId });
    const data = res?.data || {};
    const state = data.state || 'pending';
    return {
      ok: true,
      id: data.id || null,
      state,
      alreadyExists: state === 'accepted',
    };
  } catch (err) {
    const status = err?.response?.status;
    if (status === 409) {
      return { ok: true, id: null, state: 'pending', alreadyExists: true };
    }
    if (status === 403) {
      const e = new Error('blocked');
      e.code = 'blocked';
      throw e;
    }
    if (status === 404) {
      const e = new Error('not_found');
      e.code = 'not_found';
      throw e;
    }
    throw err;
  }
};

export const acceptFriendRequest = (id) =>
  api.post(`/friends/requests/${id}/accept`).then((r) => r.data);

export const declineFriendRequest = (id) =>
  api.delete(`/friends/requests/${id}`).then((r) => r.data);

export const unfriend = (userId, block = false) =>
  api.delete(`/friends/${userId}`, { params: { block } }).then((r) => r.data);

export const listMutuals = () => api.get('/discord/mutuals').then((r) => r.data);
