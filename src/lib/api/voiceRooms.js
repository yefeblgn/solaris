import { api } from './client';

export const joinRoom  = (groupId) => api.post(`/voice/groups/${groupId}/join`).then((r) => r.data);
export const leaveRoom = (groupId) => api.post(`/voice/groups/${groupId}/leave`).then((r) => r.data);
export const getRoom   = (groupId) => api.get(`/voice/groups/${groupId}/room`).then((r) => r.data);
