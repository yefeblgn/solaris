import { api } from './client';

export const getWallet = () =>
  api.get('/wallet/me').then((r) => r.data);

export const createCheckout = (packageId, creatorCode) =>
  api.post('/wallet/checkout', { package_id: packageId, creator_code: creatorCode || null }).then((r) => r.data);

export const getTransactions = () =>
  api.get('/wallet/me').then((r) => r.data.transactions ?? []);

export const redeemGiftCode = (code) =>
  api.post('/wallet/redeem-gift-code', { code }).then((r) => r.data);
