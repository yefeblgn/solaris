import { api, API_BASE } from './client';
import { getBundledCosmeticAsset } from '../cosmeticAssets';

const STATIC_BASE = API_BASE.replace(/\/api\/v\d+\/?$/, '') + '/static/cosmetics';

export function resolveTextureUrl(textureUrl) {
  if (!textureUrl) return null;
  const lower = textureUrl.toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('blob:') || lower.startsWith('data:')) {
    return textureUrl;
  }
  
  const clean = textureUrl.replace(/^\/+/, '');

  const bundled = getBundledCosmeticAsset(clean);
  if (bundled) return bundled;
  return `${STATIC_BASE}/${clean}`;
}

function normalizeItem(item) {
  if (!item) return item;

  let model = item.model_url;
  if (!model && item.texture_url && (item.kind === 'wing' || item.kind === 'hat')) {
    const rel = item.texture_url.replace(/^\/+/, '').replace(/\.(png|jpe?g|gif)$/i, '.bbmodel');
    if (getBundledCosmeticAsset(rel)) model = rel;
  }
  return {
    ...item,
    texture_url: resolveTextureUrl(item.texture_url),
    model_url:   model ? resolveTextureUrl(model) : null,
    sound_url:   item.sound_url ? resolveTextureUrl(item.sound_url) : null,
    animation_urls: Array.isArray(item.animation_urls)
      ? item.animation_urls.map(resolveTextureUrl)
      : [],
  };
}

export const listCosmeticCatalog = () =>
  api.get('/cosmetics/catalog').then((r) => (r.data?.items ?? []).map(normalizeItem));

export const getMyCosmetics = () =>
  api.get('/cosmetics/me').then((r) => r.data);

export const getSolarisPass = () =>
  api.get('/cosmetics/pass').then((r) => {
    const d = r.data;
    if (d && d.items) {
      d.items = d.items.map(normalizeItem);
    }
    return d;
  });

export const getWardrobe = () =>
  api.get('/cosmetics/wardrobe').then((r) => {
    const d = r.data;
    if (d?.by_kind) {
      const out = {};
      for (const [k, arr] of Object.entries(d.by_kind)) {
        out[k] = arr.map(normalizeItem);
      }
      return { ...d, by_kind: out };
    }
    return d;
  });

export const buyCosmetic = (slug) =>
  api.post('/cosmetics/buy', { slug }).then((r) => r.data);

export const rentCosmetic = (slug, period) =>
  api.post('/cosmetics/rent', { slug, period }).then((r) => r.data);

export const equipCosmetic = (kind, slug) =>
  api
    .patch('/cosmetics/me', { equipped: { [kind]: slug ?? null } })
    .then((r) => r.data);

export const setEmoteWheel = (slugs) =>
  api
    .patch('/cosmetics/me', { equipped_emote_slugs: slugs })
    .then((r) => r.data);

export const equipCape = (slug) =>
  api
    .patch('/cosmetics/me', { equipped_cape_slug: slug ?? null })
    .then((r) => r.data);

export const lookupCosmetics = (uuids) =>
  api.post('/cosmetics/lookup', { uuids }).then((r) => r.data);
