import { API_BASE } from './api/client';

const modules = import.meta.glob('../assets/cosmetic-previews/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

const PREVIEW_BY_SLUG = {};
for (const [path, url] of Object.entries(modules)) {
  const slug = path.split('/').pop().replace(/\.png$/i, '');
  PREVIEW_BY_SLUG[slug] = url;
}

export function getCosmeticPreview(slug) {
  return slug ? PREVIEW_BY_SLUG[slug] || null : null;
}

export function resolveCosmeticPreview(item) {
  if (!item) return null;
  if (item.flags?.icon_url) {
    const iconUrl = item.flags.icon_url;
    if (iconUrl.startsWith('http://') || iconUrl.startsWith('https://')) {
      return iconUrl;
    }
    const serverUrl = API_BASE.split('/api/')[0];
    return `${serverUrl}/${iconUrl.replace(/^\/+/, '')}`;
  }
  return item.slug ? PREVIEW_BY_SLUG[item.slug] || null : null;
}

export default PREVIEW_BY_SLUG;
