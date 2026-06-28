import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useT, t as translate } from '../../i18n';

function pad(n) { return n.toString().padStart(2, '0'); }

function formatRemaining(msLeft) {
  if (msLeft <= 0) return null;
  const totalSec = Math.floor(msLeft / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (totalSec >= 3600) {
    if (days > 0) return translate('ban.durDayHourMin', { d: days, h: hours, m: mins });
    return translate('ban.durHourMin', { h: hours, m: mins });
  }
  
  return `${pad(mins)}:${pad(secs)}`;
}

function WarningIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
      <line x1="12" y1="9" x2="12" y2="13"/>
      <line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  );
}

export default function BanBanner({ user }) {
  const t = useT();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!user?.is_banned) return null;

  const isPermanent = user.ban_is_permanent || !user.ban_expires_at;
  const reason = (user.ban_reason && String(user.ban_reason).trim()) || t('ban.noReason');

  let countdown = null;
  if (!isPermanent && user.ban_expires_at) {
    const expiresAt = new Date(user.ban_expires_at).getTime();
    countdown = formatRemaining(expiresAt - now);
  }

  return (
    <motion.div
      className="relative overflow-hidden bg-gradient-to-r from-red-950/92 via-red-800/92 to-red-950/92 border-b border-red-500/45 shadow-[0_4px_14px_rgba(220,38,38,0.22),inset_0_-1px_0_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] flex-shrink-0 z-[50] titlebar-no-drag"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
    >
      <div className="absolute inset-0 pointer-events-none opacity-[0.55] bg-[repeating-linear-gradient(180deg,rgba(0,0,0,0)_0px,rgba(0,0,0,0)_2px,rgba(0,0,0,0.08)_3px,rgba(0,0,0,0)_4px)]" />
      <div className="flex items-center gap-[18px] px-[18px] py-2 h-[38px] relative z-1">
        <div className="flex items-center gap-[9px] text-white flex-shrink-0">
          <WarningIcon />
          <span className="text-[12.5px] font-extrabold tracking-widest text-white [text-shadow:0_1px_0_rgba(0,0,0,0.35)]">{t('ban.accountBanned')}</span>
        </div>
        <div className="w-[1px] h-[18px] bg-white/22 flex-shrink-0" />
        <div className="flex-1 min-w-0 flex items-baseline gap-[6px]">
          <span className="text-[10.5px] font-bold tracking-wider uppercase text-white/62">{t('ban.reason')}</span>
          <span className="text-[12.5px] font-semibold text-white whitespace-nowrap overflow-hidden text-ellipsis">{reason}</span>
        </div>
        <div className="w-[1px] h-[18px] bg-white/22 flex-shrink-0" />
        <div className="flex-shrink-0 flex items-baseline gap-[6px]">
          {isPermanent ? (
            <span className="text-[12.5px] font-extrabold tracking-widest text-red-300 [text-shadow:0_0_8px_rgba(252,165,165,0.4)]">{t('ban.permanentBan')}</span>
          ) : countdown ? (
            <>
              <span className="text-[10.5px] font-bold tracking-wider uppercase text-white/62">{t('ban.timeLeft')}</span>
              <span className="text-[12.5px] font-semibold text-white whitespace-nowrap overflow-hidden text-ellipsis [font-variant-numeric:tabular-nums] text-amber-200 tracking-wide">{countdown}</span>
            </>
          ) : (
            <span className="text-[10.5px] font-bold tracking-wider uppercase text-white/62">{t('ban.expiring')}</span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
