import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Download, ExternalLink, X, Filter, Heart } from '../../icons/index';
import { useFavorites } from '../../store/useFavorites';
import { useProfiles } from '../../store/useProfiles';
import { useUI } from '../../store/useUI';
import ModInstallModal from './ModInstallModal';
import { springSnappy } from '../../lib/motion';
import { useT, t as translate } from '../../i18n';

const SOURCES = [
  { id: 'curseforge', label: 'CurseForge', logo: './curseforge.png' },
  { id: 'modrinth',   label: 'Modrinth',   logo: './modrinth.png'   },
];

const TYPE_OPTIONS = [
  { id: 'mod',          labelKey: 'mods.type.mod'          },
  { id: 'resourcepack', labelKey: 'mods.type.resourcepack' },
  { id: 'shader',       labelKey: 'mods.type.shader'       },
  { id: 'favorites',    labelKey: 'mods.type.favorites'    },
];

const SORT_OPTIONS = [
  { id: 'relevance', labelKey: 'mods.sort.relevance' },
  { id: 'downloads', labelKey: 'mods.sort.downloads' },
  { id: 'follows',   labelKey: 'mods.sort.follows'   },
  { id: 'newest',    labelKey: 'mods.sort.newest'    },
  { id: 'updated',   labelKey: 'mods.sort.updated'   },
];

const LOADERS_BY_TYPE = {
  mod:          ['fabric', 'forge', 'neoforge', 'quilt'],
  resourcepack: ['minecraft'],
  shader:       ['iris', 'optifine', 'vanilla'],
};

const MR_CATS = {
  mod: [
    { id: 'adventure',      nameKey: 'mods.cat.adventure'     },
    { id: 'decoration',     nameKey: 'mods.cat.decoration'    },
    { id: 'equipment',      nameKey: 'mods.cat.equipment'     },
    { id: 'food',           nameKey: 'mods.cat.food'          },
    { id: 'game-mechanics', nameKey: 'mods.cat.gameMechanics' },
    { id: 'library',        name: 'Library'                   },
    { id: 'magic',          nameKey: 'mods.cat.magic'         },
    { id: 'optimization',   nameKey: 'mods.cat.optimization'  },
    { id: 'storage',        nameKey: 'mods.cat.storage'       },
    { id: 'technology',     nameKey: 'mods.cat.technology'    },
    { id: 'utility',        nameKey: 'mods.cat.utility'       },
    { id: 'worldgen',       nameKey: 'mods.cat.worldgen'      },
  ],
  resourcepack: [
    { id: '16x',       name: '16x'      },
    { id: '32x',       name: '32x'      },
    { id: '64x',       name: '64x'      },
    { id: 'realistic', nameKey: 'mods.cat.realistic'  },
    { id: 'simplistic',nameKey: 'mods.cat.simplistic' },
  ],
  shader: [
    { id: 'realistic',   nameKey: 'mods.cat.realistic' },
    { id: 'vanilla-like',name: 'Vanilla'               },
    { id: 'high',        nameKey: 'mods.cat.high'      },
    { id: 'low',         nameKey: 'mods.cat.low'       },
  ],
};

const CF_CATS = {
  mod: [
    { id: '409',  nameKey: 'mods.cat.advRpg'      },
    { id: '407',  nameKey: 'mods.cat.automation'  },
    { id: '412',  nameKey: 'mods.cat.cosmetic'    },
    { id: '413',  nameKey: 'mods.cat.food'        },
    { id: '416',  nameKey: 'mods.cat.apiLib'      },
    { id: '408',  nameKey: 'mods.cat.magic'       },
    { id: '435',  nameKey: 'mods.cat.misc'        },
    { id: '415',  nameKey: 'mods.cat.serverUtil'  },
    { id: '414',  nameKey: 'mods.cat.storage'     },
    { id: '406',  nameKey: 'mods.cat.weaponArmor' },
    { id: '417',  nameKey: 'mods.cat.worldgen'    },
    { id: '4486', nameKey: 'mods.cat.decoration'  },
  ],
  resourcepack: [
    { id: '393', name: '16x'      },
    { id: '394', name: '32x'      },
    { id: '395', name: '64x'      },
    { id: '396', name: '128x+'    },
    { id: '397', nameKey: 'mods.cat.realistic'  },
    { id: '398', nameKey: 'mods.cat.simplistic' },
  ],
  shader: [
    { id: '6553', name: 'Iris'    },
    { id: '6554', name: 'OptiFine'},
  ],
};

function getCats(source, type) {
  return source === 'curseforge' ? (CF_CATS[type] || []) : (MR_CATS[type] || []);
}

function getCFUrl(type, slug) {
  const section = type === 'resourcepack' ? 'texture-packs'
    : type === 'shader' ? 'customization' : 'mc-mods';
  return `https://www.curseforge.com/minecraft/${section}/${slug}`;
}

function formatNum(n) {
  if (!n) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
}

function timeAgo(iso) {
  if (!iso) return '';
  const secs = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (secs < 60)    return translate('mods.secAgo', { n: secs });
  if (secs < 3600)  return translate('mods.minAgo', { n: Math.floor(secs / 60) });
  if (secs < 86400) return translate('mods.hourAgo', { n: Math.floor(secs / 3600) });
  return translate('mods.dayAgo', { n: Math.floor(secs / 86400) });
}

const PAGE_SIZE = 20;

function Spinner() {
  return <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}

function SourceToggle({ source, onChange }) {
  return (
    <div className="flex shrink-0 rounded-full bg-white/5 p-0.5">
      {SOURCES.map(s => (
        <button
          key={s.id}
          onClick={() => onChange(s.id)}
          className={[
            'relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-colors',
            source === s.id ? 'text-ink' : 'text-ink-dim hover:text-ink-mid',
          ].join(' ')}
        >
          {source === s.id && (
            <motion.span
              layoutId="mb-source-pill"
              transition={springSnappy}
              className="absolute inset-0 rounded-full bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_4px_rgba(0,0,0,0.4)]"
            />
          )}
          <img src={s.logo} alt={s.label} className="relative z-10 h-3.5 w-3.5 object-contain" />
          <span className="relative z-10">{s.label}</span>
        </button>
      ))}
    </div>
  );
}

function FilterChip({ active, onClick, children }) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.94 }}
      className={[
        'rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-colors duration-150',
        active
          ? 'bg-frost font-semibold text-canvas'
          : 'bg-white/5 text-ink-mid hover:bg-white/9 hover:text-ink',
      ].join(' ')}
    >
      {children}
    </motion.button>
  );
}

function FilterSidebar({ source, type, selectedCats, setSelectedCats, selectedLoaders, setSelectedLoaders, activeVersion }) {
  const t = useT();
  const [showAllCats, setShowAllCats] = useState(false);
  const cats    = getCats(source, type);
  const loaders = LOADERS_BY_TYPE[type] || [];
  const visibleCats = showAllCats ? cats : cats.slice(0, 8);

  const toggleCat    = id => setSelectedCats(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  const toggleLoader = id => setSelectedLoaders(prev => prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]);

  return (
    <aside className="flex w-[210px] flex-col gap-5 overflow-y-auto py-1 pl-6 pr-3">
      <div className="flex flex-col gap-2">
        <h4 className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{t('mods.categories')}</h4>
        <div className="flex flex-wrap gap-1.5">
          {visibleCats.map(cat => (
            <FilterChip key={cat.id} active={selectedCats.includes(cat.id)} onClick={() => toggleCat(cat.id)}>
              {cat.nameKey ? t(cat.nameKey) : cat.name}
            </FilterChip>
          ))}
          {cats.length > 8 && (
            <button
              onClick={() => setShowAllCats(v => !v)}
              className="rounded-full px-2 py-1 text-[11px] font-medium text-ink-dim transition-colors hover:text-ink"
            >
              {showAllCats ? t('mods.showLess') : t('mods.showMore', { n: cats.length - 8 })}
            </button>
          )}
        </div>
      </div>

      {loaders.length > 0 && source === 'modrinth' && (
        <div className="flex flex-col gap-2">
          <h4 className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{t('mods.loaders')}</h4>
          <div className="flex flex-wrap gap-1.5">
            {loaders.map(l => (
              <FilterChip key={l} active={selectedLoaders.includes(l)} onClick={() => toggleLoader(l)}>
                {l}
              </FilterChip>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h4 className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{t('mods.gameVersion')}</h4>
        <div className="self-start rounded-full bg-white/5 px-3 py-1 font-mono text-[12px] font-semibold text-ink">
          {activeVersion}
        </div>
      </div>
    </aside>
  );
}

function ModCard({ hit, type, source, isInstalled, isBusy, onInstall, onRemove }) {
  const t = useT();
  const [imgErr, setImgErr] = useState(false);
  const isFavorite = useFavorites(s => s.isFavorite(hit.project_id));
  const toggleFav  = useFavorites(s => s.toggle);
  const iconUrl    = hit.icon_url && !imgErr ? hit.icon_url : null;

  const externalUrl = source === 'curseforge'
    ? getCFUrl(type, hit.slug || hit.project_id)
    : `https://modrinth.com/${type === 'mod' ? 'mod' : type === 'resourcepack' ? 'resourcepack' : 'shader'}/${hit.slug}`;

  const iconBtn = 'flex h-6.5 w-6.5 items-center justify-center rounded-full text-ink-dim transition-colors hover:bg-white/8 hover:text-ink';

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      className={[
        'group sheen mb-2.5 flex items-center gap-3.5 rounded-2xl p-3 pr-3.5 transition-colors duration-200',
        'bg-[linear-gradient(180deg,rgba(255,255,255,0.045)_0%,rgba(255,255,255,0.018)_100%)]',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
        isInstalled
          ? 'ring-1 ring-white/18'
          : 'hover:bg-white/[0.025] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_8px_24px_rgba(0,0,0,0.35)]',
      ].join(' ')}
    >
      <div className="relative h-14 w-14 shrink-0">
        <div className="h-full w-full overflow-hidden rounded-[17px] bg-overlay">
          {iconUrl
            ? <img src={iconUrl} alt={hit.title} onError={() => setImgErr(true)} draggable={false} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            : <div className="flex h-full w-full items-center justify-center text-[20px] font-bold text-ink-dim">{hit.title?.charAt(0)?.toUpperCase()}</div>}
        </div>
        {isInstalled && (
          <span className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-online text-canvas shadow-[0_0_0_2px_var(--color-canvas)]">
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-[13.5px] font-bold text-ink">{hit.title}</span>
          <div className="flex shrink-0 items-center gap-2.5 text-[10.5px] text-ink-dim">
            <span className="flex items-center gap-1"><Download size={10} />{formatNum(hit.downloads)}</span>
            <span>{timeAgo(hit.date_modified)}</span>
          </div>
        </div>
        <p className="line-clamp-1 text-[11.5px] leading-relaxed text-ink-mid">{hit.description}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {hit.author && (
            <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-semibold text-ink-mid">{hit.author}</span>
          )}
          {(hit.categories || []).slice(0, 2).map(c => (
            <span key={c} className="rounded-full bg-white/4 px-2 py-0.5 text-[10px] capitalize text-ink-dim">{c}</span>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <div className={`flex items-center gap-0.5 transition-opacity duration-150 ${isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
          <button
            onClick={() => toggleFav(hit)}
            aria-label={isFavorite ? t('mods.favRemove') : t('mods.favAdd')}
            className={`${iconBtn} ${isFavorite ? 'text-ink' : ''}`}
          >
            <Heart size={12} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            onClick={() => window.electronAPI?.shell?.openExternal?.(externalUrl)}
            aria-label={source === 'curseforge' ? t('mods.viewOnCF') : t('mods.viewOnMR')}
            className={iconBtn}
          >
            <ExternalLink size={12} />
          </button>
        </div>
        {isInstalled
          ? (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => onRemove(hit)}
              disabled={isBusy}
              className="flex h-7.5 min-w-[88px] items-center justify-center gap-1.5 rounded-full bg-danger/12 px-3.5 text-[11.5px] font-semibold text-danger transition-colors hover:bg-danger/22 disabled:opacity-50"
            >
              {isBusy ? <Spinner /> : <><X size={12} /><span>{t('mods.remove')}</span></>}
            </motion.button>
          ) : (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => onInstall(hit)}
              disabled={isBusy}
              className="flex h-7.5 min-w-[88px] items-center justify-center gap-1.5 rounded-full bg-frost px-3.5 text-[11.5px] font-bold text-canvas shadow-[0_2px_12px_rgba(255,255,255,0.12)] transition-all hover:bg-white hover:shadow-[0_2px_18px_rgba(255,255,255,0.22)] disabled:opacity-50"
            >
              {isBusy ? <Spinner /> : <><Download size={12} /><span>{t('mods.installAction')}</span></>}
            </motion.button>
          )
        }
      </div>
    </motion.div>
  );
}

function EmptyState({ title, sub }) {
  return (
    <div className="flex flex-col items-center gap-1.5 py-16 text-center">
      <span className="text-[13px] font-semibold text-ink-mid">{title}</span>
      <p className="max-w-xs text-[11.5px] leading-relaxed text-ink-dim">{sub}</p>
    </div>
  );
}

function FavoritesTab({ source }) {
  const t = useT();
  const favList      = useFavorites(s => s.list());
  const [installed,  setInstalled]  = useState([]);
  const [installTarget, setInstallTarget] = useState(null);

  const api = window.electronAPI?.[source];
  const reload = () => {
    if (!api?.listInstalled) {
      setInstalled([]);
      return;
    }
    api.listInstalled('mod')
      .then(l => setInstalled(Array.isArray(l) ? l : []))
      .catch(() => setInstalled([]));
  };
  useEffect(() => { reload(); }, [source]);

  const isInstalled = (f) => installed.some(i => i.project_id === f.id || i.slug === f.slug);

  const handleInstall = (fav) => {
    setInstallTarget({
      hit: { project_id: fav.id, slug: fav.slug, title: fav.title, icon_url: fav.iconUrl, game_versions: [], loaders: [], source },
      type: 'mod',
      source,
    });
  };

  const handleRemove = async (fav) => {
    try {
      const inst = installed.find(i => i.project_id === fav.id || i.slug === fav.slug);
      if (inst) await api?.uninstall?.({ filename: inst.filename, type: 'mod' });
      await reload();
    } catch {}
  };

  if (favList.length === 0) {
    return <EmptyState title={t('mods.noFavs')} sub={t('mods.noFavsSub')} />;
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto px-6 pb-4">
        {favList.map(fav => (
          <ModCard
            key={fav.id}
            hit={{ project_id: fav.id, slug: fav.slug, title: fav.title, icon_url: fav.iconUrl, author: fav.author, downloads: 0, description: '', categories: [] }}
            type="mod"
            source={source}
            isInstalled={isInstalled(fav)}
            isBusy={false}
            onInstall={() => handleInstall(fav)}
            onRemove={() => handleRemove(fav)}
          />
        ))}
      </div>
      <AnimatePresence>
        {installTarget && (
          <ModInstallModal
            key="fav-install-modal"
            hit={installTarget.hit}
            type={installTarget.type}
            source={installTarget.source}
            onClose={() => setInstallTarget(null)}
            onInstalled={() => { reload(); setInstallTarget(null); }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

export default function ModsBrowser({ initialType = 'mod', onProgressChange }) {
  const t = useT();
  const hydratedFavs = useFavorites(s => s.hydrated);
  const hydrateFavs  = useFavorites(s => s.hydrate);

  const profiles        = useProfiles(s => s.profiles);
  const activeProfileId = useProfiles(s => s.activeProfileId);
  const hydrateProfiles = useProfiles(s => s.hydrate);
  const activeProfile   = profiles.find(p => p.id === activeProfileId) || profiles[0];
  const profileLoader   = (activeProfile?.loader || 'fabric').toLowerCase();
  const profileMcVersion = activeProfile?.mcVersion || '1.21.1';

  useEffect(() => { if (!hydratedFavs) hydrateFavs(); }, [hydratedFavs, hydrateFavs]);
  useEffect(() => { if (profiles.length === 0) hydrateProfiles(); }, []);

  const typeOptions = profileLoader === 'vanilla'
    ? TYPE_OPTIONS.filter(t => t.id !== 'mod')
    : TYPE_OPTIONS;

  const safeInitialType = profileLoader === 'vanilla' && initialType === 'mod' ? 'resourcepack' : initialType;

  const [source,      setSource]      = useState('curseforge');
  const [type,        setType]        = useState(safeInitialType);
  const [query,       setQuery]       = useState('');
  const [sort,        setSort]        = useState('downloads');
  const [results,     setResults]     = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore,     setHasMore]     = useState(false);
  const [offset,      setOffset]      = useState(0);
  const [installed,   setInstalled]   = useState([]);
  const [busyIds,     setBusyIds]     = useState(new Set());
  const [selCats,     setSelCats]     = useState([]);
  const [selLoaders,  setSelLoaders]  = useState(() => profileLoader === 'vanilla' ? [] : [profileLoader]);
  const [showFilter,  setShowFilter]  = useState(true);
  const [installTarget, setInstallTarget] = useState(null);

  useEffect(() => {
    setSelLoaders(profileLoader === 'vanilla' ? [] : [profileLoader]);
    if (profileLoader === 'vanilla' && type === 'mod') setType('resourcepack');
  }, [profileLoader]);

  useEffect(() => {
    useUI.getState().setRpcDetails({ source, type });
  }, [source, type]);

  const debounce = useRef(null);

  const api = window.electronAPI?.[source];

  const loadInstalled = useCallback(async () => {
    try {
      
      const mrPromise = window.electronAPI?.modrinth?.listInstalled
        ? window.electronAPI.modrinth.listInstalled(type).catch(() => [])
        : Promise.resolve([]);
      const cfPromise = window.electronAPI?.curseforge?.listInstalled
        ? window.electronAPI.curseforge.listInstalled(type).catch(() => [])
        : Promise.resolve([]);

      const [mrList, cfList] = await Promise.all([mrPromise, cfPromise]);
      const safeMrList = Array.isArray(mrList) ? mrList : [];
      const safeCfList = Array.isArray(cfList) ? cfList : [];
      setInstalled([...safeMrList, ...safeCfList]);
    } catch {}
  }, [type]);

  useEffect(() => { loadInstalled(); }, [loadInstalled]);

  const doSearch = useCallback(async (q, t, s, cats, loaders, ver, off, append) => {
    if (append) setLoadingMore(true); else setLoading(true);
    try {
      const currentApi = window.electronAPI?.[source];
      const opts = {
        query: q, type: t, sort: s,
        categories: cats.length ? cats : undefined,
        loaders:    loaders.length ? loaders : undefined,
        mcVersion:  ver,
        limit:      PAGE_SIZE,
        offset:     off,
      };
      const res  = await currentApi?.search?.(opts);
      const hits = res?.hits || [];
      if (append) setResults(prev => [...prev, ...hits]);
      else        setResults(hits);
      setHasMore(hits.length === PAGE_SIZE);
    } catch {
      if (!append) setResults([]);
      setHasMore(false);
    } finally {
      if (append) setLoadingMore(false); else setLoading(false);
    }
  }, [source]);

  useEffect(() => {
    if (type === 'favorites') return;
    setLoading(true);
    setHasMore(false);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      doSearch(query, type, sort, selCats, selLoaders, profileMcVersion, 0, false);
    }, 400);
    return () => clearTimeout(debounce.current);
  }, [query, type, sort, selCats, selLoaders, profileMcVersion, source, doSearch]);

  const handleLoadMore = useCallback(() => {
    const next = offset + PAGE_SIZE;
    setOffset(next);
    doSearch(query, type, sort, selCats, selLoaders, profileMcVersion, next, true);
  }, [query, type, sort, selCats, selLoaders, profileMcVersion, offset, source, doSearch]);

  const isInstalled = (hit) => installed.some(i =>
    i && hit && (
      i.project_id === hit.project_id ||
      i.slug === hit.slug ||
      (i.slug && hit.slug && i.slug.toLowerCase() === hit.slug.toLowerCase())
    )
  );
  const isBusy = (hit) => hit && busyIds.has(hit.slug || hit.project_id);
  const addBusy    = id => setBusyIds(prev => new Set([...prev, id]));
  const removeBusy = id => setBusyIds(prev => { const s = new Set(prev); s.delete(id); return s; });

  const handleInstall = (hit) => setInstallTarget({ hit: { ...hit, source }, type, source });

  const handleRemove = async (hit) => {
    const key = hit.slug || hit.project_id;
    addBusy(key);
    try {
      const inst = installed.find(i => i.project_id === hit.project_id || i.slug === hit.slug);
      if (inst) await api?.uninstall?.({ filename: inst.filename, type });
      await loadInstalled();
    } catch {}
    finally { removeBusy(key); }
  };

  const handleSourceChange = (s) => {
    setSource(s);
    setResults([]);
    setOffset(0);
    setHasMore(false);
    setSelCats([]);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-6 py-3">
        <div className="flex items-center gap-1">
          {typeOptions.map(opt => (
            <button
              key={opt.id}
              onClick={() => { setType(opt.id); setResults([]); setOffset(0); setHasMore(false); setSelCats([]); }}
              className={[
                'relative rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors',
                type === opt.id ? 'text-ink' : 'text-ink-dim hover:text-ink-mid',
              ].join(' ')}
            >
              {type === opt.id && (
                <motion.span layoutId="mb-type-pill" transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-frost-soft shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" />
              )}
              <span className="relative z-10">{t(opt.labelKey)}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {type !== 'favorites' && (
            <SourceToggle source={source} onChange={handleSourceChange} />
          )}

          <div className="relative w-64">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              className="w-full rounded-full bg-white/5 py-2 pl-9.5 pr-4 text-[12.5px] text-ink outline-none transition-colors placeholder:text-ink-faint hover:bg-white/7 focus:bg-white/8 focus:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              placeholder={source === 'curseforge' ? t('mods.searchCF') : t('mods.searchMR')}
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>

          {type !== 'favorites' && (
            <select
              value={sort}
              onChange={e => setSort(e.target.value)}
              className="h-[34px] cursor-pointer rounded-full bg-white/5 px-3 text-[12px] font-medium text-ink-mid outline-none transition-colors hover:bg-white/8 hover:text-ink"
            >
              {SORT_OPTIONS.map(o => <option key={o.id} value={o.id} className="bg-elevated text-ink">{t(o.labelKey)}</option>)}
            </select>
          )}

          <button
            onClick={() => setShowFilter(v => !v)}
            aria-label={t('mods.filters')}
            className={[
              'flex h-[34px] w-[34px] items-center justify-center rounded-full transition-colors',
              showFilter
                ? 'bg-frost text-canvas'
                : 'bg-white/5 text-ink-dim hover:bg-white/8 hover:text-ink',
            ].join(' ')}
          >
            <Filter size={14} />
          </button>
        </div>
      </div>

      {}
      {type === 'favorites' && (
        <div className="flex min-h-0 flex-1 flex-col pt-1">
          <FavoritesTab source={source} onProgressChange={onProgressChange} />
        </div>
      )}

      {}
      {type !== 'favorites' && (
        <div className="flex min-h-0 flex-1">
          <AnimatePresence initial={false}>
            {showFilter && (
              <motion.div
                key="filter"
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 200 }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
                className="shrink-0 overflow-hidden"
              >
                <FilterSidebar
                  source={source}
                  type={type}
                  selectedCats={selCats}      setSelectedCats={setSelCats}
                  selectedLoaders={selLoaders} setSelectedLoaders={setSelLoaders}
                  activeVersion={profileMcVersion}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex-1 overflow-y-auto px-6 pb-4">
            {loading && (
              <div className="flex flex-col gap-2.5">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-[88px] animate-pulse rounded-2xl bg-white/[0.035]" style={{ animationDelay: `${i * 0.08}s` }} />
                ))}
              </div>
            )}
            {!loading && results.length === 0 && (
              <EmptyState title={t('mods.noResults')} sub={t('mods.noResultsSub')} />
            )}
            {!loading && (
              <motion.div
                initial="hidden"
                animate="visible"
                variants={{ visible: { transition: { staggerChildren: 0.035 } } }}
              >
                {results.map(hit => (
                  <motion.div
                    key={hit.project_id}
                    variants={{
                      hidden:  { opacity: 0, y: 14, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 26 } },
                    }}
                  >
                    <ModCard
                      hit={hit}
                      type={type}
                      source={source}
                      isInstalled={isInstalled(hit)}
                      isBusy={isBusy(hit)}
                      onInstall={handleInstall}
                      onRemove={handleRemove}
                    />
                  </motion.div>
                ))}
              </motion.div>
            )}

            {!loading && hasMore && (
              <div className="flex justify-center py-4">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="flex h-9 items-center justify-center rounded-full bg-white/6 px-6 text-[12.5px] font-semibold text-ink-mid transition-colors hover:bg-white/10 hover:text-ink disabled:opacity-50"
                >
                  {loadingMore ? <Spinner /> : t('mods.loadMore')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {}
      <AnimatePresence>
        {installTarget && (
          <ModInstallModal
            key="main-install-modal"
            hit={installTarget.hit}
            type={installTarget.type}
            source={installTarget.source}
            onClose={() => setInstallTarget(null)}
            onInstalled={() => { loadInstalled(); setInstallTarget(null); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
