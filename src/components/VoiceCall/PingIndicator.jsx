import { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { usePingStats } from '../../lib/webrtc/usePingStats';
import { useT } from '../../i18n';

function getPingQuality(ping) {
  if (ping == null) return 'unknown';
  if (ping < 50)  return 'great';
  if (ping < 150) return 'good';
  if (ping < 300) return 'medium';
  return 'poor';
}

const QUALITY_COLORS = {
  great:   '#22c55e',
  good:    '#eab308',
  medium:  '#f97316',
  poor:    '#ef4444',
  unknown: 'rgba(255,255,255,0.3)',
};

const QUALITY_BARS = { great: 4, good: 3, medium: 2, poor: 1, unknown: 0 };

const STATUS_LABEL_KEYS = {
  connected:    'voice.stConnected',
  reconnecting: 'voice.stReconnecting',
  connecting:   'voice.stConnecting',
  disconnected: 'voice.stDisconnected',
};

const STATUS_DOT_CLASS = {
  connected:    'bg-green-500',
  reconnecting: 'bg-orange-500 animate-[pulse_1s_infinite]',
  connecting:   'bg-white/30 animate-[pulse_1s_infinite]',
  disconnected: 'bg-red-500',
};

const BAR_HEIGHTS = {
  1: 'h-[25%]',
  2: 'h-[50%]',
  3: 'h-[75%]',
  4: 'h-[100%]',
};

function SignalBars({ filled, color }) {
  return (
    <div className="flex items-end gap-0.5 h-3.25 w-3.5" style={{ color }}>
      {[1, 2, 3, 4].map((n) => (
        <div
          key={n}
          className={`flex-1 rounded-[1.5px] bg-current transition-all duration-200 ${BAR_HEIGHTS[n]} ${n <= filled ? 'opacity-100' : 'opacity-20'}`}
        />
      ))}
    </div>
  );
}

function PingGraph({ history, color }) {
  const t = useT();
  const W = 208, H = 50;
  const valid = history.filter((v) => v != null && v >= 0);
  if (!valid.length) {
    return (
      <div className="h-[50px] flex items-center justify-center text-[10.5px] text-ink-dim">{t('voice.collecting')}</div>
    );
  }
  const maxVal = Math.max(300, ...valid);
  const pts = valid.map((v, i) => {
    const x = valid.length === 1 ? W / 2 : (i / (valid.length - 1)) * W;
    const y = H - Math.round((v / maxVal) * H);
    return [x, y];
  });

  const linePath = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x},${y}`).join(' ');
  const areaPath = `${linePath} L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z`;

  return (
    <svg className="block w-full h-[50px]" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
      <path d={areaPath} fill={`${color}26`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <text x={W - 2} y={10} textAnchor="end" className="text-[7px] fill-current text-ink-dim font-sans">{maxVal}</text>
      <text x={W - 2} y={H - 2} textAnchor="end" className="text-[7px] fill-current text-ink-dim font-sans">0</text>
    </svg>
  );
}

function PingTooltip({ anchorRef, ping, avgPing, packetLoss, connectionType, history, status }) {
  const t = useT();
  const quality = getPingQuality(ping);
  const color = QUALITY_COLORS[quality];
  const [style, setStyle] = useState({ top: -9999, left: -9999 });

  useEffect(() => {
    if (!anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    const TOOLTIP_H = 258;
    const TOOLTIP_W = 240;
    const above = rect.top > TOOLTIP_H + 12;
    const top = above ? rect.top - TOOLTIP_H - 8 : rect.bottom + 8;
    const left = Math.max(8, Math.min(window.innerWidth - TOOLTIP_W - 8, rect.right - TOOLTIP_W));
    setStyle({ top, left });
  }, [anchorRef]);

  const connLabel = connectionType === 'relay' ? t('voice.relay') : connectionType === 'direct' ? t('voice.direct') : '—';
  const statusLabel = t(STATUS_LABEL_KEYS[status] || STATUS_LABEL_KEYS.connecting);
  const dotClass = STATUS_DOT_CLASS[status] || STATUS_DOT_CLASS.connecting;

  return createPortal(
    <motion.div
      className="w-[240px] bg-overlay border border-stroke-strong rounded-xl p-[14px_14px_12px] z-[99999] pointer-events-none select-none shadow-[0_16px_48px_rgba(0,0,0,0.85)] font-sans"
      style={{ position: 'fixed', top: style.top, left: style.left }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.13 }}
    >
      <div className="text-[11.5px] font-bold text-ink uppercase tracking-wide mb-2.5">{t('voice.connDetails')}</div>

      <div className="bg-white/3 border border-stroke rounded-lg p-[6px_6px_4px] mb-2.5 overflow-hidden">
        <PingGraph history={history} color={color} />
      </div>

      <div className="flex justify-between items-center text-[11px] leading-[1.85] text-ink-mid">
        <span>{t('voice.avgPing')}</span>
        <strong className="text-ink font-semibold tabular-nums">{avgPing != null ? `${avgPing} ms` : '—'}</strong>
      </div>
      <div className="flex justify-between items-center text-[11px] leading-[1.85] text-ink-mid">
        <span>{t('voice.lastPing')}</span>
        <strong className="text-ink font-semibold tabular-nums">{ping != null ? `${ping} ms` : '—'}</strong>
      </div>
      <div className="flex justify-between items-center text-[11px] leading-[1.85] text-ink-mid">
        <span>{t('voice.packetLoss')}</span>
        <strong className="text-ink font-semibold tabular-nums">%{packetLoss.toFixed(1)}</strong>
      </div>

      <div className="h-px bg-stroke my-1.75" />

      <div className="flex justify-between items-center text-[11px] leading-[1.85] text-ink-mid">
        <span>{t('voice.connType')}</span>
        <strong className="text-ink font-semibold tabular-nums">{connLabel}</strong>
      </div>

      <div className="h-px bg-stroke my-1.75" />

      <div className="flex flex-col gap-1.25 mt-1.5">
        <div className="flex items-center gap-1.75 text-[10.5px] text-ink-mid">
          <span className={`w-1.75 h-1.75 rounded-full shrink-0 ${dotClass}`} />
          <span>{statusLabel}</span>
        </div>
        <div className="flex items-center gap-1.75 text-[10.5px] text-ink-mid">
          <span className="text-[11px]">🔒</span>
          <span>{t('voice.e2e')}</span>
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}

export default function PingIndicator({ mode }) {
  const { ping, avgPing, packetLoss, connectionType, history, status } = usePingStats(mode);
  const t = useT();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const quality = getPingQuality(ping);
  const filled = QUALITY_BARS[quality];
  const color = QUALITY_COLORS[quality];

  return (
    <div
      ref={rootRef}
      className="relative flex items-center justify-center w-7 h-7 rounded-[7px] cursor-default shrink-0 transition-colors duration-140 hover:bg-white/9"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={`${t('voice.connQuality')}${ping != null ? `: ${ping} ms` : ''}`}
    >
      <SignalBars filled={filled} color={color} />
      <AnimatePresence>
        {open && (
          <PingTooltip
            anchorRef={rootRef}
            ping={ping}
            avgPing={avgPing}
            packetLoss={packetLoss}
            connectionType={connectionType}
            history={history}
            status={status}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
