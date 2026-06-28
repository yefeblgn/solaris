

export function hexA(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n) || h.length !== 6) return hex;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function frameStyle(style) {
  const glow = style?.glow || '#ff7a2b';
  return {
    boxShadow: `0 0 0 2.5px ${glow}, 0 0 14px ${hexA(glow, 0.55)}, 0 0 32px ${hexA(glow, 0.22)}`,
  };
}

export function backgroundStyle(style) {
  const g = Array.isArray(style?.gradient) && style.gradient.length >= 2
    ? style.gradient
    : ['#0d0814', '#2a1245'];
  return { background: `linear-gradient(135deg, ${g[0]} 0%, ${g[1]} 100%)` };
}

export function colorpackAccents(style) {
  return {
    accent:  style?.accent  || '#ff7a2b',
    accent2: style?.accent2 || '#ffc285',
  };
}
