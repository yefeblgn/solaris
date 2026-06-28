

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useServers } from '../../store/useServers';
import { useT } from '../../i18n';

export default function RequiredModsModal({ server, onClose }) {
  const t = useT();
  const refresh = useServers((s) => s.refresh);
  const [requiredMods, setRequiredMods] = useState(server.requiredMods || []);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(0);

  useEffect(() => {
    setRequiredMods(server.requiredMods || []);
  }, [server.id]);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await window.electronAPI?.modrinth?.search?.({
          type: 'mod', query: query.trim(), limit: 12, sort: 'relevance',
        });
        if (!cancelled) setResults(res?.hits || []);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query]);

  const existingIds = useMemo(
    () => new Set(requiredMods.map((m) => m.projectId)),
    [requiredMods]
  );

  const add = (hit) => {
    if (existingIds.has(hit.project_id)) return;
    setRequiredMods((cur) => [...cur, {
      projectId: hit.project_id,
      slug: hit.slug,
      title: hit.title,
      iconUrl: hit.icon_url || null,
    }]);
  };

  const remove = (projectId) => {
    setRequiredMods((cur) => cur.filter((m) => m.projectId !== projectId));
  };

  const save = async () => {
    setSaving(true);
    try {
      await window.electronAPI?.server?.setRequiredMods?.(server.id, requiredMods);
      setSavedAt(Date.now());
      refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-[6px] flex items-center justify-center p-8"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-[680px] max-w-[96vw] max-h-[86vh] bg-elevated border border-stroke-strong rounded-2xl flex flex-col overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 18 }}
      >
        <div className="flex items-center justify-between px-5.5 py-5 pb-3.5 border-b border-stroke gap-4 bg-surface">
          <div>
            <span className="block text-[10.5px] font-extrabold uppercase tracking-widest text-silver mb-1">{t('servers.reqMods.title')}</span>
            <h2 className="text-[17px] font-extrabold text-ink m-0">{server.name}</h2>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5.5 flex flex-col gap-5 bg-canvas">
          <div className="flex flex-col gap-2">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-ink-dim m-0">{t('servers.reqMods.listed', { n: requiredMods.length })}</h3>
            {requiredMods.length === 0 ? (
              <div className="p-6 text-center text-ink-dim text-[13px]">{t('servers.reqMods.none')}</div>
            ) : (
              <ul className="list-none flex flex-col gap-1.5 p-0 max-h-[230px] overflow-y-auto">
                {requiredMods.map((m) => (
                  <li key={m.projectId} className="flex items-center gap-2.5 p-2 bg-white/3 border border-stroke rounded-lg">
                    {m.iconUrl
                      ? <img src={m.iconUrl} alt="" className="w-8 h-8 rounded-md object-cover flex-shrink-0" />
                      : <div className="w-8 h-8 rounded-md object-cover flex-shrink-0 flex items-center justify-center bg-white/5 text-ink-dim font-bold text-[13px]">{(m.title || m.slug || '?').charAt(0)}</div>}
                    <div className="flex-1 min-w-0 flex flex-col">
                      <span className="text-ink text-[13px] font-semibold whitespace-nowrap overflow-hidden text-ellipsis">{m.title || m.slug}</span>
                      <span className="text-ink-dim text-[11px] font-mono">@{m.slug || m.projectId}</span>
                    </div>
                    <button className="h-8.5 px-4 rounded-lg border border-stroke bg-transparent text-ink-mid text-[13px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={() => remove(m.projectId)}>{t('servers.reqMods.remove')}</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-ink-dim m-0">{t('servers.reqMods.searchModrinth')}</h3>
            <input
              className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus"
              placeholder={t('servers.reqMods.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {searching && <div className="p-6 text-center text-ink-dim text-[13px]">{t('servers.reqMods.searching')}</div>}
            <ul className="list-none flex flex-col gap-1.5 p-0 max-h-[230px] overflow-y-auto">
              {results.map((hit) => (
                <li key={hit.project_id} className="flex items-center gap-2.5 p-2 bg-white/3 border border-stroke rounded-lg">
                  {hit.icon_url
                    ? <img src={hit.icon_url} alt="" className="w-8 h-8 rounded-md object-cover flex-shrink-0" />
                    : <div className="w-8 h-8 rounded-md object-cover flex-shrink-0 flex items-center justify-center bg-white/5 text-ink-dim font-bold text-[13px]">{(hit.title || '?').charAt(0)}</div>}
                  <div className="flex-1 min-w-0 flex flex-col">
                    <span className="text-ink text-[13px] font-semibold whitespace-nowrap overflow-hidden text-ellipsis">{hit.title}</span>
                    <span className="text-ink-dim text-[11px] font-mono">@{hit.slug}</span>
                  </div>
                  <button
                    className="h-8.5 px-4 rounded-lg border border-stroke bg-white/3 text-ink text-[13px] font-semibold cursor-pointer transition-colors hover:bg-hover disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={() => add(hit)}
                    disabled={existingIds.has(hit.project_id)}
                  >{existingIds.has(hit.project_id) ? t('servers.reqMods.added') : t('servers.reqMods.add')}</button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center gap-2 px-5.5 py-3.5 border-t border-stroke flex-shrink-0 bg-surface">
          <button className="h-8.5 px-4 rounded-lg border border-stroke bg-transparent text-ink-mid text-[13px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={onClose}>{t('servers.reqMods.close')}</button>
          <div style={{ flex: 1 }} />
          {savedAt > 0 && Date.now() - savedAt < 2000 && (
            <span className="text-[12px] text-online pr-2">{t('servers.reqMods.saved')}</span>
          )}
          <button className="h-8.5 px-4 rounded-lg border border-transparent bg-frost text-canvas text-[13px] font-bold cursor-pointer transition-colors hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed" onClick={save} disabled={saving}>
            {saving ? t('servers.reqMods.saving') : t('servers.reqMods.saveList')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
