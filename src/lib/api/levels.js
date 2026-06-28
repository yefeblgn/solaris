import { api } from './client';

export const getMyLevel = () =>
  api.get('/levels/me').then((r) => r.data);

export const getLevelTrack = (start = 1, count = 50) =>
  api.get('/levels/track', { params: { start, count } }).then((r) => r.data);

export const claimLevelReward = (level) =>
  api.post('/levels/claim', { level }).then((r) => r.data);

export const claimAllLevelRewards = () =>
  api.post('/levels/claim-all').then((r) => r.data);
