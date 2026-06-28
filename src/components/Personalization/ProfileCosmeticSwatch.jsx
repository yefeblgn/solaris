import { frameStyle, backgroundStyle, colorpackAccents } from '../../lib/profileCosmetics';

export default function ProfileCosmeticSwatch({ kind, style }) {
  if (kind === 'frame') {
    const glow = style?.glow || '#ff7a2b';
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div
          className="relative w-[56%] aspect-square rounded-[30%] bg-elevated flex items-center justify-center"
          style={frameStyle(style)}
        >
          {style?.level
            ? <span className="text-[13px] font-extrabold tabular-nums" style={{ color: glow }}>{style.level}</span>
            : <span className="w-[55%] h-[55%] rounded-[30%] bg-white/8" />}
        </div>
      </div>
    );
  }

  if (kind === 'background') {
    return <div className="w-full h-full" style={backgroundStyle(style)} />;
  }

  if (kind === 'colorpack') {
    const { accent, accent2 } = colorpackAccents(style);
    return (
      <div className="w-full h-full flex">
        <div className="flex-1" style={{ background: accent }} />
        <div className="flex-1" style={{ background: accent2 }} />
      </div>
    );
  }

  return null;
}
