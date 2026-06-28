import { useState } from 'react';

const DISCORD_DEFAULT = 'https://cdn.discordapp.com/embed/avatars/0.png';
const STEVE_HEAD = 'https://mc-heads.net/avatar/Steve/32';

function buildSrcs(username, discordSrc) {
  const srcs = [];
  if (username) srcs.push(`https://mc-heads.net/avatar/${encodeURIComponent(username)}/32`);
  if (discordSrc) srcs.push(discordSrc);
  srcs.push(STEVE_HEAD);
  srcs.push(DISCORD_DEFAULT);
  return srcs;
}

const SQUIRCLE_RATIO = 0.3;

export default function Avatar({ src, username, alt = '', size = 36, className = '', round = false }) {
  const srcs = buildSrcs(username, src);
  const [idx, setIdx] = useState(0);

  const currentSrc = srcs[idx] || DISCORD_DEFAULT;
  const radius = round ? '50%' : Math.round(size * SQUIRCLE_RATIO);

  return (
    <img
      className={`object-cover shrink-0 block bg-white/5 ${className}`}
      style={{ width: size, height: size, minWidth: size, minHeight: size, borderRadius: radius }}
      src={currentSrc}
      alt={alt}
      onError={() => setIdx(i => Math.min(i + 1, srcs.length - 1))}
    />
  );
}
