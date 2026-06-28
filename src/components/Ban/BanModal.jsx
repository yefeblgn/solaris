import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useT, t as translate, getLanguage } from '../../i18n';

function dismissKey(userId, banStartIso) {

  return `ban.modal.dismissed.${userId}.${banStartIso || 'perma'}`;
}

function formatDate(iso) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString(getLanguage(), {
      day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch { return iso; }
}

function remainingText(iso) {
  if (!iso) return null;
  const left = new Date(iso).getTime() - Date.now();
  if (left <= 0) return null;
  const totalSec = Math.floor(left / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return translate('ban.leftDayHour', { d: days, h: hours });
  if (hours > 0) return translate('ban.leftHourMin', { h: hours, m: mins });
  return translate('ban.leftMin', { m: mins });
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="56" height="56">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      <line x1="12" y1="8" x2="12" y2="13"/>
      <line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}

export default function BanModal({ user, onClose }) {
  const t = useT();
  const [dontShow, setDontShow] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user?.is_banned || !user?.id) return;
    const key = dismissKey(user.id, user.ban_expires_at || (user.ban_is_permanent ? 'perma' : 'unknown'));
    try {
      if (localStorage.getItem(key) === '1') {
        setOpen(false);
        return;
      }
    } catch {}
    setOpen(true);
  }, [user?.is_banned, user?.id, user?.ban_expires_at, user?.ban_is_permanent]);

  if (!user?.is_banned) return null;

  const handleClose = () => {
    if (dontShow) {
      try {
        const key = dismissKey(user.id, user.ban_expires_at || (user.ban_is_permanent ? 'perma' : 'unknown'));
        localStorage.setItem(key, '1');
      } catch {}
    }
    setOpen(false);
    onClose?.();
  };

  const isPermanent = user.ban_is_permanent || !user.ban_expires_at;
  const reason = (user.ban_reason && String(user.ban_reason).trim()) || t('ban.noReason');
  const expireFmt = !isPermanent ? formatDate(user.ban_expires_at) : null;
  const remaining = !isPermanent ? remainingText(user.ban_expires_at) : null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[9500] bg-black/78 backdrop-blur-[6px] flex items-center justify-center p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="w-[420px] max-w-full bg-elevated border border-danger/35 rounded-[18px] p-[30px_28px_22px] shadow-[0_24px_80px_rgba(0,0,0,0.65)] flex flex-col items-center text-center"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <div className="flex items-center justify-center w-24 h-24 rounded-full bg-radial from-danger/18 to-transparent text-danger mb-3.5">
              <ShieldIcon />
            </div>
            <h2 className="text-[20px] font-extrabold text-ink mb-2 tracking-wide">{t('ban.modalTitle')}</h2>
            <p className="text-[13px] leading-relaxed text-ink-mid mb-5 max-w-[360px]">
              {t('ban.modalDesc')}
            </p>

            <div className="w-full bg-white/2.5 border border-stroke rounded-xl p-[12px_14px] flex flex-col gap-2 mb-4">
              <div className="flex flex-col gap-0.5 text-left">
                <span className="text-[10.5px] font-bold tracking-wider uppercase text-ink-dim">{t('ban.reason')}</span>
                <span className="text-[13px] font-semibold text-ink">{reason}</span>
              </div>
              <div className="flex flex-col gap-0.5 text-left">
                <span className="text-[10.5px] font-bold tracking-wider uppercase text-ink-dim">{t('ban.duration')}</span>
                {isPermanent ? (
                  <span className="text-[13px] font-semibold text-danger">{t('ban.permanentBanLong')}</span>
                ) : (
                  <span className="text-[13px] font-semibold text-ink">
                    {expireFmt}
                    {remaining && <span className="font-medium text-ink-dim"> · {remaining}</span>}
                  </span>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-[12px] text-ink-mid cursor-pointer mb-4 select-none hover:text-ink">
              <input
                type="checkbox"
                className="w-3.5 h-3.5 accent-danger cursor-pointer"
                checked={dontShow}
                onChange={(e) => setDontShow(e.target.checked)}
              />
              <span>{t('ban.dontShowAgain')}</span>
            </label>

            <button className="w-full bg-danger/85 text-ink border-none rounded-md py-2.75 px-4 text-[13.5px] font-semibold cursor-pointer transition-colors hover:bg-danger" onClick={handleClose}>
              {t('ban.understood')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
