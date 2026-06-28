import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { BUILTIN_NEWS } from '../../data/news';
import { springSmooth } from '../../lib/motion';
import { useT, getLanguage } from '../../i18n';

function formatDate(iso) {
  try { return new Date(iso).toLocaleDateString(getLanguage(), { year: 'numeric', month: 'long', day: 'numeric' }); }
  catch { return iso; }
}

function TagChip({ tag, className = '' }) {
  if (!tag) return null;
  return (
    <span className={`w-fit rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-ink-mid ${className}`}>
      {tag}
    </span>
  );
}

export default function NewsPage() {
  const t = useT();
  const [selected, setSelected] = useState(null);

  return (
    <div className="flex-1 overflow-y-auto px-6 pb-6">
      <div className="flex flex-col gap-0.5 pb-5 pt-2">
        <h2 className="font-display text-[18px] font-bold tracking-tight text-ink">{t('news.title')}</h2>
        <span className="text-[12px] text-ink-dim">{t('news.subtitle')}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {BUILTIN_NEWS.map((item, i) => (
          <motion.button
            key={item.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.2 }}
            onClick={() => setSelected(item)}
            whileHover={{ y: -3 }}
            className="group flex flex-col overflow-hidden rounded-xl border border-stroke bg-elevated text-left transition-colors hover:border-stroke-strong"
          >
            {item.image && (
              <div className="h-32 w-full overflow-hidden">
                <div
                  className="h-full w-full bg-cover bg-center transition-transform duration-300 group-hover:scale-105"
                  style={{ backgroundImage: `url(${item.image})` }}
                />
              </div>
            )}
            <div className="flex flex-1 flex-col gap-1.5 p-3.5">
              <TagChip tag={item.tag} />
              <span className="text-[13px] font-bold leading-snug text-ink">{item.title}</span>
              <span className="text-[10.5px] text-ink-faint">{formatDate(item.date)}</span>
              <p className="line-clamp-2 text-[11.5px] leading-relaxed text-ink-dim">
                {item.body?.split('\n')[0]}
              </p>
            </div>
          </motion.button>
        ))}
      </div>

      {createPortal(
        <AnimatePresence>
          {selected && (
            <>
              <motion.div
                className="fixed inset-0 z-[600] bg-black/60 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelected(null)}
              />
              <div className="pointer-events-none fixed inset-0 z-[601] flex items-center justify-center p-8">
                <motion.div
                  className="pointer-events-auto flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-stroke bg-overlay shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
                  initial={{ opacity: 0, scale: 0.94, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 20 }}
                  transition={springSmooth}
                >
                  <div className="flex items-start justify-between gap-4 border-b border-stroke p-5">
                    <div className="flex flex-col gap-1.5">
                      <TagChip tag={selected.tag} />
                      <h2 className="font-display text-[16px] font-bold leading-snug text-ink">{selected.title}</h2>
                      <span className="text-[11px] text-ink-faint">{formatDate(selected.date)}</span>
                    </div>
                    <button
                      onClick={() => setSelected(null)}
                      aria-label={t('common.close')}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-dim transition-colors hover:bg-hover hover:text-ink"
                    >
                      <svg width="11" height="11" viewBox="0 0 12 12">
                        <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                      </svg>
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 overflow-y-auto p-5">
                    {selected.body?.split('\n').map((line, idx) => (
                      <p
                        key={idx}
                        className={line.startsWith('•')
                          ? 'pl-2 text-[12.5px] leading-relaxed text-ink-mid'
                          : 'text-[12.5px] leading-relaxed text-ink-mid'}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </motion.div>
              </div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
