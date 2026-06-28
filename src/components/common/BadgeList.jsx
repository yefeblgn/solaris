import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';

const BASE = import.meta.env.BASE_URL ?? './';

function BadgeTooltip({ badge, pos }) {
  return createPortal(
    <motion.div
      className="fixed z-[9999] origin-bottom bg-overlay border border-stroke-strong rounded-[10px] p-2 px-3 min-w-[120px] max-w-[220px] shadow-[0_8px_28px_rgba(0,0,0,0.6)] pointer-events-none text-center"
      style={{ bottom: pos.bottom, left: pos.left }}
      initial={{ opacity: 0, y: 6, x: '-50%', scale: 0.92 }}
      animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
      exit={{ opacity: 0, y: 4, x: '-50%', scale: 0.94 }}
      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="text-[12.5px] font-bold text-ink/95 whitespace-nowrap">{badge.name}</div>
      {badge.description && (
        <div className="text-[11px] text-ink-mid mt-0.5 leading-normal">{badge.description}</div>
      )}
      <div className="absolute bottom-[-5px] left-1/2 -translate-x-1/2 rotate-45 w-2.5 height-2.5 w-[9px] h-[9px] bg-overlay border-r border-b border-stroke-strong" />
    </motion.div>,
    document.body,
  );
}

function BadgeIcon({ badge, size }) {
  const [pos, setPos] = useState(null);
  const ref = useRef(null);

  const handleEnter = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({
      bottom: window.innerHeight - r.top + 8,
      left: r.left + r.width / 2,
    });
  };

  return (
    <>
      <div
        ref={ref}
        className="flex items-center justify-center rounded-[4px] transition-transform duration-150 cursor-default shrink-0 hover:scale-[1.18]"
        style={{ width: size, height: size }}
        onMouseEnter={handleEnter}
        onMouseLeave={() => setPos(null)}
      >
        <img
          src={`${BASE}badges/${badge.image_filename}`}
          alt={badge.name}
          className="w-full h-full object-contain pointer-events-none select-none"
          draggable={false}
        />
      </div>
      <AnimatePresence>
        {pos && <BadgeTooltip badge={badge} pos={pos} />}
      </AnimatePresence>
    </>
  );
}

export default function BadgeList({ badges = [], size = 22 }) {
  if (!badges || badges.length === 0) return null;
  const sorted = [...badges].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {sorted.map(b => (
        <BadgeIcon key={b.slug} badge={b} size={size} />
      ))}
    </div>
  );
}
