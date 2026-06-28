import { api } from './client';

export const listThreads = () => api.get('/chat/threads').then((r) => r.data);
export const listMessages = (threadId, { before = null, limit = 50 } = {}) => {
  const params = { limit };
  if (before) params.before = before;
  return api.get(`/chat/threads/${threadId}/messages`, { params }).then((r) => r.data);
};
export const sendMessage = (peerId, body) =>
  api.post(`/chat/threads/${peerId}/messages`, { body }).then((r) => r.data);
export const markRead = (threadId, messageId) =>
  api.post(`/chat/threads/${threadId}/read`, { message_id: messageId }).then((r) => r.data);
