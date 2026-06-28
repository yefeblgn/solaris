import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Check, ChevronDown } from '../../icons/index';
import { LANGUAGES, LANG_META, useI18n, useT } from '../../i18n';

export default function LanguagePicker({ variant = 'compact', align = 'end' }) {
  const t = useT();
  const lang = useI18n((s) => s.lang);
  const auto = useI18n((s) => s.auto);
  const setLang = useI18n((s) => s.setLang);
  const resetAuto = useI18n((s) => s.resetAuto);

  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 240 });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const MENU_W = 240;

  const computePos = useCallback(() => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    const width = variant === 'panel' ? r.width : MENU_W;
    let left = align === 'end' ? r.right - width : r.left;
    
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    setPos({ top: r.bottom + 8, left, width });
  }, [align, variant]);

  const toggle = () => {
    if (!open) computePos();
    setOpen((v) => !v);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (triggerRef.current?.contains(e.target)) return;
      if (menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onReflow = () => computePos();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onReflow);
      window.removeEventListener('scroll', onReflow, true);
    };
  }, [open, computePos]);

  const meta = LANG_META[lang];
  const pick = (code) => { setLang(code); setOpen(false); };
  const pickAuto = () => { resetAuto(); setOpen(false); };

  const Menu = createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={menuRef}
          role="listbox"
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.14, ease: [0.4, 0, 0.2, 1] }}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: Math.max(pos.width, MENU_W) }}
          className="z-[10050] max-h-[320px] overflow-y-auto rounded-xl border border-stroke-strong bg-elevated p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
        >
          {}
          <button
            type="button"
            onClick={pickAuto}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-hover ${auto ? 'text-ink' : 'text-ink-mid'}`}
          >
            <Globe size={15} className="shrink-0 text-ink-dim" />
            <span className="flex-1 leading-tight">
              <span className="block font-semibold">{t('lang.auto')}</span>
              <span className="block text-[10.5px] text-ink-faint">{t('lang.autoDesc')}</span>
            </span>
            {auto && <Check size={15} className="shrink-0 text-frost" />}
          </button>

          <div className="my-1 h-px bg-stroke" />

          {LANGUAGES.map((l) => {
            const active = !auto && l.code === lang;
            return (
              <button
                key={l.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => pick(l.code)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-hover ${active ? 'bg-frost-soft text-ink font-semibold' : 'text-ink-mid'}`}
              >
                <span className="shrink-0 text-[16px] leading-none">{l.flag}</span>
                <span className="flex-1 leading-tight">
                  <span className="block">{l.native}</span>
                  <span className="block text-[10.5px] text-ink-faint">{l.english}</span>
                </span>
                {active && <Check size={15} className="shrink-0 text-frost" />}
              </button>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );

  if (variant === 'panel') {
    return (
      <>
        <button
          ref={triggerRef}
          type="button"
          onClick={toggle}
          className="flex w-full items-center gap-3 rounded-lg border border-stroke bg-elevated px-3.5 py-2.5 text-left transition-colors hover:border-stroke-strong"
        >
          <span className="text-[18px] leading-none">{auto ? '🌐' : meta?.flag}</span>
          <span className="flex-1 leading-tight">
            <span className="block text-[13px] font-semibold text-ink">{auto ? t('lang.auto') : meta?.native}</span>
            <span className="block text-[11px] text-ink-dim">{auto ? t('lang.autoDesc') : meta?.english}</span>
          </span>
          <ChevronDown size={16} className={`shrink-0 text-ink-dim transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {Menu}
      </>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-label={t('lang.pick')}
        title={t('lang.title')}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-stroke bg-elevated/70 px-2.5 text-[12px] font-medium text-ink-mid backdrop-blur transition-colors hover:border-stroke-strong hover:text-ink"
      >
        <Globe size={14} />
        <span>{auto ? '🌐' : meta?.flag}</span>
        <span className="hidden sm:inline">{auto ? t('lang.auto') : meta?.native}</span>
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {Menu}
    </>
  );
}
