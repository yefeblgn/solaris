import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { springSmooth } from '../lib/motion';
import { useT } from '../i18n';

const NICK_REGEX = /^[a-zA-Z0-9_]{3,16}$/;

export default function NicknameModal({ currentNick = '', onSave, onClose }) {
  const t = useT();
  const [value, setValue] = useState(currentNick);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const validate = (v) => {
    if (!v.trim()) return t('misc.nickname.errEmpty');
    if (v.length < 3)  return t('misc.nickname.errMin');
    if (v.length > 16) return t('misc.nickname.errMax');
    if (!NICK_REGEX.test(v)) return t('misc.nickname.errChars');
    return '';
  };

  const handleChange = (e) => {
    const v = e.target.value;
    setValue(v);
    if (error) setError(validate(v));
  };

  const handleSave = async () => {
    const err = validate(value);
    if (err) { setError(err); return; }

    setSaving(true);
    await onSave(value.trim());
    setSaving(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSave();
    if (e.key === 'Escape') onClose();
  };

  const isValid = !validate(value);

  const content = (
    <motion.div
      className="fixed inset-0 z-[700] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className="w-full max-w-sm rounded-2xl border border-stroke bg-overlay p-5 shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
        initial={{ opacity: 0, y: 24, scale: 0.93 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.95 }}
        transition={springSmooth}
        onClick={(e) => e.stopPropagation()}
      >
        {}
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-frost-soft text-ink">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="font-display text-[14.5px] font-bold text-ink">{t('misc.nickname.title')}</h3>
            <p className="text-[11.5px] text-ink-dim">
              {currentNick ? t('misc.nickname.update') : t('misc.nickname.choose')}
            </p>
          </div>

          <motion.button
            onClick={onClose}
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-dim transition-colors hover:bg-hover hover:text-ink"
          >
            ✕
          </motion.button>
        </div>

        {}
        <div className="mt-4 flex flex-col gap-1.5">
          <div className={[
            'flex items-center gap-1.5 rounded-lg border bg-elevated px-3 transition-colors',
            error ? 'border-danger/50' : isValid && value ? 'border-online/40' : 'border-stroke focus-within:border-stroke-focus',
          ].join(' ')}>
            <span className="text-[13px] font-semibold text-ink-faint">@</span>
            <input
              ref={inputRef}
              className="w-full bg-transparent py-2.5 text-[13.5px] font-medium text-ink outline-none placeholder:text-ink-faint"
              type="text"
              value={value}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder={t('misc.nickname.placeholder')}
              maxLength={16}
              spellCheck={false}
              autoComplete="off"
            />
            <span className="shrink-0 font-mono text-[10px] tabular-nums text-ink-faint">{value.length}/16</span>
          </div>

          <AnimatePresence mode="wait">
            {error ? (
              <motion.p
                key="err"
                className="text-[11px] font-medium text-danger"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                ⚠ {error}
              </motion.p>
            ) : isValid && value ? (
              <motion.p
                key="ok"
                className="text-[11px] font-medium text-online"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                ✓ {t('misc.nickname.valid')}
              </motion.p>
            ) : (
              <motion.p
                key="hint"
                className="text-[11px] text-ink-faint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {t('misc.nickname.hint')}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {}
        <div className="mt-4 flex items-center justify-end gap-2">
          <motion.button
            onClick={onClose}
            whileTap={{ scale: 0.97 }}
            className="h-9 rounded-lg border border-stroke px-4 text-[12.5px] font-semibold text-ink-mid transition-colors hover:border-stroke-strong hover:text-ink"
          >
            {t('common.cancel')}
          </motion.button>

          <motion.button
            onClick={handleSave}
            disabled={!isValid || saving}
            whileTap={isValid && !saving ? { scale: 0.97 } : {}}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-frost px-5 text-[12.5px] font-bold text-canvas transition-colors hover:bg-white disabled:opacity-50"
          >
            {saving ? (
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <>
                <span>{t('misc.nickname.saveAndPlay')}</span>
                <span>→</span>
              </>
            )}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );

  return createPortal(content, document.body);
}
