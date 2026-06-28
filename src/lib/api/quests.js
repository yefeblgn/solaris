import { api } from './client';

export const getMyQuests = () =>
  api.get('/quests/me').then((r) => r.data);

export const getCommunityQuest = () =>
  api.get('/quests/community').then((r) => r.data);

export const claimQuest = (questId) =>
  api.post(`/quests/${questId}/claim`).then((r) => r.data);
