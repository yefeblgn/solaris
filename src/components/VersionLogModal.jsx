

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from '../icons/index';
import { springSmooth } from '../lib/motion';

const APP_VERSION = '2.4.3';

const EMBEDDED_LOG = [
  {
    version: '2.4.3',
    date: '2026-06-11',
    tag: 'kararlı',
    highlights: [
      'Görevler & Seviye sayfası baştan tasarlandı — kademe (tier) amblemi, XP barı ve yatay seviye ağacı.',
      'Seviye ödüllerinde "Tümünü Al" — biriken tüm ödüller tek tıkla.',
      'Çift ödül alma bug\'ı kapatıldı: claim artık sunucuda atomik, launcher + oyun içi panel aynı ödülü iki kez veremiyor.',
      'Günlük / haftalık / aylık görevlerde yenilenme geri sayımı.',
      'Seviye ödülü Suncoin verdiğinde cüzdan bakiyesi anında güncelleniyor.',
    ],
  },
  {
    version: '2.0.4',
    date: '2026-05-10',
    tag: 'kararlı',
    highlights: [
      'Arkadaş ekleme akışı baştan elden geçirildi — 409 yerine state-aware yanıt.',
      'Sohbet WS desync\'i çözüldü; kendi mesajım kendime unread sayılmıyor.',
      'Modrinth için yerel index — yüklendi durumu artık güvenilir, çift tıklama korunması var.',
      'Bildirim sesleri + sistem tepsisi bildirimleri eklendi.',
      'Mod Favorileri sekmesi.',
      'Çok profil yönetimi (offline nickname listesi).',
      'Profil panelinde "Son Oynanan Sunucular".',
    ],
  },
  {
    version: '2.0.2',
    date: '2026-04-22',
    tag: 'kararlı',
    highlights: [
      'Sistem tepsisi davranışı: kapatınca arka planda kalır.',
      'Bildirim bell drop-down arkadaşlık isteklerini eylemiyle gösterir.',
      'Auto-updater [mandatory] bayrağı destekler.',
    ],
  },
  {
    version: '2.0.1',
    date: '2026-04-08',
    tag: 'kararlı',
    highlights: [
      'Lunar Client-tarzı UI revizyonu.',
      'Pencere arkaplanı transparent + 10px köşe.',
      'Discord OAuth PKCE backend tarafında.',
    ],
  },
  {
    version: '2.0.0',
    date: '2026-03-12',
    tag: 'major',
    highlights: [
      'MineciXLauncher → Solaris Launcher rebrand & %APPDATA% migrasyonu.',
      'FastAPI backend + WebSocket presence/chat.',
      'Modrinth tarayıcı (mod / resourcepack / shader).',
    ],
  },
];

export default function VersionLogModal({ open, onClose }) {
  const [items, setItems] = useState(EMBEDDED_LOG);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('https://example.com/changelog.json', {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && Array.isArray(json) && json.length) setItems(json);
      } catch {  }
    })();
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[700] bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <div className="pointer-events-none fixed inset-0 z-[701] flex items-center justify-center p-8">
        <motion.div
          className="pointer-events-auto flex max-h-[75vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-stroke bg-overlay shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
          initial={{ opacity: 0, scale: 0.94, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 18 }}
          transition={springSmooth}
        >
          <div className="flex items-start justify-between border-b border-stroke p-5">
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Solaris Launcher</span>
              <h2 className="font-display text-[16px] font-bold text-ink">Sürüm Notları</h2>
              <span className="text-[11px] text-ink-dim">Yüklü sürüm: v{APP_VERSION}</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Kapat"
              className="flex h-7 w-7 items-center justify-center rounded-md text-ink-dim transition-colors hover:bg-hover hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex flex-col gap-5 overflow-y-auto p-5">
            {items.map((entry) => (
              <section key={entry.version}>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-bold text-ink">v{entry.version}</span>
                  {entry.tag && (
                    <span className="rounded-full border border-stroke px-2 py-px text-[9px] font-bold uppercase tracking-wide text-ink-dim">
                      {entry.tag}
                    </span>
                  )}
                  {entry.date && <span className="text-[10.5px] text-ink-faint">{entry.date}</span>}
                </div>
                <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 marker:text-ink-faint">
                  {(entry.highlights || []).map((h, i) => (
                    <li key={i} className="text-[12px] leading-relaxed text-ink-mid">{h}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
