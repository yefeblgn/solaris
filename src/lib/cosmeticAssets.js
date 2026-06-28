

const images = import.meta.glob('../assets/cosmetic-assets/**/*.{png,jpg,jpeg,gif}', {
  eager: true,
  query: '?inline',
  import: 'default',
});
const bbmodels = import.meta.glob('../assets/cosmetic-assets/**/*.bbmodel', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const sounds = import.meta.glob('../assets/cosmetic-assets/**/*.ogg', {
  eager: true,
  query: '?inline',
  import: 'default',
});

const BY_PATH = {};
for (const [p, dataUrl] of Object.entries(images)) {
  const key = p.split('/cosmetic-assets/')[1];
  if (key) BY_PATH[key] = dataUrl;            
}
for (const [p, dataUrl] of Object.entries(sounds)) {
  const key = p.split('/cosmetic-assets/')[1];
  if (key) BY_PATH[key] = dataUrl;            
}
for (const [p, raw] of Object.entries(bbmodels)) {
  const key = p.split('/cosmetic-assets/')[1];
  if (key) {
    const blob = new Blob([raw], { type: 'application/json' });
    BY_PATH[key] = URL.createObjectURL(blob); 
  }
}

export function getBundledCosmeticAsset(relPath) {
  if (!relPath) return null;
  const clean = relPath.replace(/^\/+/, '');
  return BY_PATH[clean] || null;
}
