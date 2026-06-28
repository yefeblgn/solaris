import { api } from './client';
import { resolveTextureUrl } from './cosmetics';

function normalizeCosmetic(c) {
  if (!c) return c;
  return { ...c, texture_url: resolveTextureUrl(c.texture_url) };
}

export const getUsers = (params) => api.get('/admin/users', { params }).then(r => r.data);
export const getUser = (id) => api.get(`/admin/users/${id}`).then(r => r.data);

export const banUser = (id, data) => api.post(`/admin/users/${id}/ban`, data).then(r => r.data);
export const unbanUser = (id) => api.delete(`/admin/users/${id}/ban`).then(r => r.data);
export const deleteUser = (id) => api.delete(`/admin/users/${id}`).then(r => r.data);
export const setRole = (id, role) => api.post(`/admin/users/${id}/role`, { role }).then(r => r.data);

export const grantBadge = (id, badge_slug) =>
  api.post(`/admin/users/${id}/badges`, { badge_slug }).then(r => r.data);
export const revokeBadge = (id, badge_slug) =>
  api.delete(`/admin/users/${id}/badges/${badge_slug}`).then(r => r.data);

export const grantPlus = (id, duration_days) =>
  api.post(`/admin/users/${id}/plus`, { duration_days }).then(r => r.data);
export const revokePlus = (id) => api.delete(`/admin/users/${id}/plus`).then(r => r.data);

export const getBadgeDefs = () => api.get('/admin/badges').then(r => r.data);
export const createBadgeDef = (data) => api.post('/admin/badges', data).then(r => r.data);
export const deleteBadgeDef = (slug) => api.delete(`/admin/badges/${slug}`).then(r => r.data);

export const grantSuncoins = (id, amount, reason) =>
  api.post(`/admin/users/${id}/suncoins`, { amount, reason }).then(r => r.data);
export const getUserSuncoins = (id) =>
  api.get(`/admin/users/${id}/suncoins`).then(r => r.data);
export const grantCosmetic = (id, slug) =>
  api.post(`/admin/users/${id}/cosmetics`, { slug }).then(r => r.data);
export const revokeCosmetic = (id, slug) =>
  api.delete(`/admin/users/${id}/cosmetics/${slug}`).then(r => r.data);
export const getUserCosmetics = (id) =>
  api.get(`/admin/users/${id}/cosmetics`).then(r => r.data);

export const adminGetCosmetics = (params) =>
  api.get('/admin/cosmetics', { params }).then(r => ({
    ...r.data,
    items: (r.data?.items ?? []).map(normalizeCosmetic),
  }));
export const adminCreateCosmetic = (data) => api.post('/admin/cosmetics', data).then(r => normalizeCosmetic(r.data));
export const adminUpdateCosmetic = (slug, data) => api.patch(`/admin/cosmetics/${slug}`, data).then(r => normalizeCosmetic(r.data));
export const adminDeleteCosmetic = (slug) => api.delete(`/admin/cosmetics/${slug}`).then(r => r.data);
export const adminCosmeticsStats = () => api.get('/admin/cosmetics/stats').then(r => r.data);
export const adminBulkToggleCosmetics = (slugs, enabled) =>
  api.post('/admin/cosmetics/bulk-toggle', { slugs, enabled }).then(r => r.data);

export const listBetaKeys = () => api.get('/admin/beta-keys').then(r => r.data);
export const generateBetaKeys = (data) => api.post('/admin/beta-keys', data).then(r => r.data);
export const deleteBetaKey = (id) => api.delete(`/admin/beta-keys/${id}`).then(r => r.data);
export const listStaticJars = () => api.get('/admin/static-jars').then(r => r.data);

export const listCreatorCodes = () => api.get('/admin/creator-codes').then(r => r.data);
export const createCreatorCode = (data) => api.post('/admin/creator-codes', data).then(r => r.data);
export const deleteCreatorCode = (id) => api.delete(`/admin/creator-codes/${id}`).then(r => r.data);

export const listGiftCodes = () => api.get('/admin/gift-codes').then(r => r.data);
export const createGiftCode = (data) => api.post('/admin/gift-codes', data).then(r => r.data);
export const deleteGiftCode = (id) => api.delete(`/admin/gift-codes/${id}`).then(r => r.data);
