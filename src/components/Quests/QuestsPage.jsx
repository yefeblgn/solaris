import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getMyLevel, getLevelTrack, claimLevelReward, claimAllLevelRewards } from '../../lib/api/levels';
import { getMyQuests, claimQuest } from '../../lib/api/quests';
import { on } from '../../lib/ws/socket';
import { useUI } from '../../store/useUI';
import { springGentle, pageVariants, tap } from '../../lib/motion';
import { Trophy, Gift, Users, Clock, Check, Lock, ChevronLeft, ChevronRight, Zap, Loader2 } from '../../icons/index';
import { useT, t as translate } from '../../i18n';

const TIERS = [
  { min: 1,   nameKey: 'quests.tier.bronze',   color: '#b08d57' },
  { min: 10,  nameKey: 'quests.tier.silver',   color: '#c9c9d2' },
  { min: 25,  nameKey: 'quests.tier.gold',     color: '#e3b341' },
  { min: 50,  nameKey: 'quests.tier.platinum', color: '#8bd5dd' },
  { min: 100, nameKey: 'quests.tier.diamond',  color: '#8aa9f9' },
  { min: 150, nameKey: 'quests.tier.master',   color: '#c084fc' },
  { min: 200, nameKey: 'quests.tier.legend',   color: '#f47174' },
];
const tierFor = (level) => TIERS.reduce((acc, t) => (level >= t.min ? t : acc), TIERS[0]);
const nextTierFor = (level) => TIERS.find((t) => t.min > level) || null;

function nextResetMs(scope) {
  const d = new Date();
  if (scope === 'daily') {
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  }
  if (scope === 'weekly') {
    const add = ((8 - d.getUTCDay()) % 7) || 7; 
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + add);
  }
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}
function fmtLeft(ms) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const dd = Math.floor(totalMin / 1440);
  const hh = Math.floor((totalMin % 1440) / 60);
  const mm = totalMin % 60;
  if (dd > 0) return translate('quests.leftDayHour', { d: dd, h: hh });
  if (hh > 0) return translate('quests.leftHourMin', { h: hh, m: mm });
  return translate('quests.leftMin', { m: mm });
}

function SuncoinIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="qsc-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="url(#qsc-grad)" />
      <text x="12" y="16.5" textAnchor="middle" fontSize="13" fill="#7c2d12" fontWeight="900" fontFamily="system-ui">S</text>
    </svg>
  );
}

function rewardLabel(r) {
  if (r.type === 'suncoin') return `${r.amount} SC`;
  return r.name || r.slug;
}

function rewardSummary(rewards) {
  const cosmetic = rewards.find((r) => r.type === 'cosmetic');
  if (cosmetic) {
    if (cosmetic.kind === 'frame') return translate('quests.frame');
    if (cosmetic.kind === 'colorpack') return translate('quests.colorpack');
    if (cosmetic.kind === 'background') return translate('quests.background');
    return cosmetic.name || translate('quests.cosmetic');
  }
  const sc = rewards.filter((r) => r.type === 'suncoin').reduce((a, r) => a + r.amount, 0);
  return `${sc} SC`;
}

function RewardChip({ reward }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/6 text-[10.5px] font-semibold text-ink-mid whitespace-nowrap">
      {reward.type === 'suncoin' ? <SuncoinIcon size={11} /> : <Gift size={11} />}
      {rewardLabel(reward)}
    </span>
  );
}

function XpBar({ value, max, height = 8, fill }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="relative w-full rounded-full bg-white/6 overflow-hidden" style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: fill || 'linear-gradient(90deg, #8e8e98, #f4f4f6)' }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={springGentle}
      />
    </div>
  );
}

function TierEmblem({ level, size = 76 }) {
  const tier = tierFor(level);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 76 76" fill="none">
        <polygon
          points="38,3 69,20.5 69,55.5 38,73 7,55.5 7,20.5"
          fill="rgba(255,255,255,0.03)"
          stroke={tier.color} strokeWidth="2" strokeLinejoin="round"
          style={{ filter: `drop-shadow(0 0 10px ${tier.color}40)` }}
        />
        <polygon
          points="38,10 63,24 63,52 38,66 13,52 13,24"
          fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-display font-extrabold text-ink tabular-nums"
        style={{ fontSize: level >= 1000 ? size * 0.22 : level >= 100 ? size * 0.26 : size * 0.32 }}
      >
        {level}
      </span>
    </div>
  );
}

function TierStrip({ level }) {
  const t = useT();
  const current = tierFor(level);
  return (
    <div className="flex items-start">
      {TIERS.map((tier, i) => {
        const reached = level >= tier.min;
        const isCurrent = current === tier;
        return (
          <Fragment key={tier.nameKey}>
            {i > 0 && (
              <div className={`flex-1 h-px mt-[5px] ${reached ? 'bg-stroke-strong' : 'bg-stroke'}`} />
            )}
            <div className="flex flex-col items-center gap-1.5 px-1.5">
              <div
                className="w-2.5 h-2.5 rotate-45 rounded-[2px] border transition-colors"
                style={isCurrent
                  ? { background: tier.color, borderColor: tier.color, boxShadow: `0 0 8px ${tier.color}66` }
                  : reached
                    ? { background: 'rgba(255,255,255,0.35)', borderColor: 'transparent' }
                    : { background: 'transparent', borderColor: 'rgba(255,255,255,0.18)' }}
              />
              <div className="flex flex-col items-center">
                <span
                  className={`text-[10.5px] font-bold leading-tight ${isCurrent ? '' : reached ? 'text-ink-mid' : 'text-ink-faint'}`}
                  style={isCurrent ? { color: tier.color } : undefined}
                >
                  {t(tier.nameKey)}
                </span>
                <span className="text-[9.5px] text-ink-faint tabular-nums">{t('quests.lvAbbr', { n: tier.min })}</span>
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

function LevelHero({ level }) {
  const t = useT();
  const tier = tierFor(level.level);
  const next = nextTierFor(level.level);
  const cap = level.daily_passive_cap ?? 240;
  return (
    <section className="rounded-2xl border border-stroke bg-surface p-6 flex flex-col gap-6">
      <div className="flex items-center gap-5">
        <TierEmblem level={level.level} />
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display text-[15px] font-bold text-ink tracking-wide whitespace-nowrap">
                {t('quests.level', { n: level.level })}
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border"
                style={{ color: tier.color, borderColor: `${tier.color}55`, background: `${tier.color}14` }}
              >
                {t(tier.nameKey)}
              </span>
            </div>
            <span className="text-[11.5px] text-ink-dim tabular-nums whitespace-nowrap">
              {level.lp_into_level.toLocaleString()} / {level.lp_needed.toLocaleString()} LP
              <span className="text-ink-faint"> {t('quests.toNextLevel', { n: level.level + 1 })}</span>
            </span>
          </div>
          <XpBar value={level.lp_into_level} max={level.lp_needed} height={10} />
          <div className="flex items-center gap-5 text-[11px] text-ink-dim">
            <span className="inline-flex items-center gap-1.5">
              <Trophy size={12} /> {t('quests.total')} <strong className="text-ink-mid font-semibold tabular-nums">{level.total_lp.toLocaleString()} LP</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Zap size={12} /> {t('quests.dailyPassive')}
              <strong className="text-ink-mid font-semibold tabular-nums">{level.daily_passive_lp} / {cap}</strong>
            </span>
            <div className="w-20 hidden sm:block"><XpBar value={level.daily_passive_lp} max={cap} height={4} /></div>
          </div>
        </div>
        {next && (
          <div className="hidden xl:flex flex-col items-end gap-1 shrink-0 pl-6 border-l border-stroke self-stretch justify-center">
            <span className="text-[9.5px] uppercase tracking-[0.14em] text-ink-faint font-semibold">{t('quests.nextTier')}</span>
            <span className="text-[14px] font-display font-bold" style={{ color: next.color }}>{t(next.nameKey)}</span>
            <span className="text-[11px] text-ink-dim tabular-nums">{t('quests.levelsLeft', { n: next.min - level.level })}</span>
          </div>
        )}
      </div>
      <TierStrip level={level.level} />
    </section>
  );
}

function TrackNode({ item, isCurrent, busy, onClaim, nodeRef }) {
  const t = useT();
  const claimed = item.reached && !item.claimable;
  const milestone = item.level % 10 === 0;
  const major = item.level % 100 === 0;
  const size = major ? 60 : milestone ? 52 : 42;
  const tier = tierFor(item.level);

  const base = 'relative flex items-center justify-center rounded-xl border transition-colors';
  let cls; let style = { width: size, height: size };
  if (item.claimable) {
    cls = `${base} border-stroke-focus bg-frost-soft cursor-pointer hover:bg-white/15`;
    style = { ...style, boxShadow: '0 0 14px rgba(255,255,255,0.10)' };
  } else if (claimed) {
    cls = `${base} border-stroke bg-white/3 opacity-70`;
  } else if (isCurrent) {
    cls = `${base} bg-elevated`;
    style = { ...style, borderColor: `${tier.color}88`, boxShadow: `0 0 10px ${tier.color}33` };
  } else {
    cls = `${base} border-stroke bg-elevated opacity-45`;
  }

  return (
    <div ref={nodeRef} className="flex flex-col items-center gap-1.5 shrink-0 w-[72px]">
      <motion.button
        type="button"
        className={cls}
        style={style}
        whileTap={item.claimable ? tap : undefined}
        onClick={item.claimable ? onClaim : undefined}
        disabled={!item.claimable || busy}
      >
        {milestone ? (
          major
            ? <Trophy size={major ? 20 : 16} style={{ color: tier.color }} />
            : <Gift size={16} className={claimed ? 'text-ink-dim' : 'text-silver'} />
        ) : (
          <span className={`font-display font-bold tabular-nums text-[13px] ${claimed ? 'text-ink-dim' : 'text-ink'}`}>
            {item.level}
          </span>
        )}
        {claimed && (
          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-elevated border border-stroke-strong flex items-center justify-center">
            <Check size={9} className="text-online" />
          </span>
        )}
        {!item.reached && milestone && (
          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-elevated border border-stroke flex items-center justify-center">
            <Lock size={9} className="text-ink-faint" />
          </span>
        )}
      </motion.button>
      <div className="flex flex-col items-center leading-tight">
        {milestone && <span className={`text-[9.5px] tabular-nums font-semibold ${claimed ? 'text-ink-faint' : 'text-ink-dim'}`}>{t('quests.lvShort', { n: item.level })}</span>}
        <span className={`text-[9.5px] text-center ${item.claimable ? 'text-ink font-bold' : 'text-ink-faint'}`}>
          {item.claimable ? (busy ? '…' : t('quests.claim')) : rewardSummary(item.rewards)}
        </span>
      </div>
    </div>
  );
}

function RewardTrack({ track, currentLevel, claimableCount, busyKey, onClaimLevel, onClaimAll }) {
  const t = useT();
  const railRef = useRef(null);
  const currentRef = useRef(null);

  useEffect(() => {
    const rail = railRef.current;
    const node = currentRef.current;
    if (!rail || !node) return;
    rail.scrollLeft = node.offsetLeft - rail.clientWidth / 2 + node.clientWidth / 2;
  }, [track?.current_level]);

  const scrollBy = (dir) => {
    railRef.current?.scrollBy({ left: dir * railRef.current.clientWidth * 0.7, behavior: 'smooth' });
  };

  if (!track?.items?.length) return null;

  return (
    <section className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="m-0 font-display text-[12px] font-bold tracking-[0.14em] text-ink-mid uppercase">{t('quests.levelTree')}</h2>
          <span className="text-[10.5px] text-ink-faint">{t('quests.levelTreeDesc')}</span>
        </div>
        <div className="flex items-center gap-2">
          {claimableCount > 0 && (
            <motion.button
              type="button"
              whileTap={tap}
              className="px-3 py-1.5 rounded-lg bg-frost text-canvas text-[11.5px] font-bold border-none whitespace-nowrap disabled:opacity-60"
              onClick={onClaimAll}
              disabled={busyKey !== null}
            >
              {busyKey === 'claim-all'
                ? <span className="inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" /> {t('quests.claiming')}</span>
                : t('quests.claimAll', { n: claimableCount })}
            </motion.button>
          )}
          <button type="button" className="w-7 h-7 rounded-lg border border-stroke bg-elevated text-ink-mid hover:bg-overlay flex items-center justify-center" onClick={() => scrollBy(-1)}>
            <ChevronLeft size={14} />
          </button>
          <button type="button" className="w-7 h-7 rounded-lg border border-stroke bg-elevated text-ink-mid hover:bg-overlay flex items-center justify-center" onClick={() => scrollBy(1)}>
            <ChevronRight size={14} />
          </button>
        </div>
      </header>

      <div className="rounded-2xl border border-stroke bg-surface px-4 py-4">
        <div ref={railRef} className="flex items-start overflow-x-auto scroll-smooth">
          {track.items.map((item, i) => (
            <Fragment key={item.level}>
              {i > 0 && (
                <div className={`shrink-0 w-5 h-px mt-[26px] ${item.reached ? 'bg-stroke-strong' : 'bg-stroke'}`} />
              )}
              <TrackNode
                item={item}
                isCurrent={item.level === currentLevel}
                busy={busyKey === `level-${item.level}` || busyKey === 'claim-all'}
                onClaim={() => onClaimLevel(item.level)}
                nodeRef={item.level === currentLevel ? currentRef : undefined}
              />
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

function QuestCard({ quest, busy, onClaim }) {
  const t = useT();
  const isCommunity = quest.scope === 'monthly_community';
  const done = quest.completed
    || (isCommunity && quest.community_completed && quest.progress >= (quest.min_contribution ?? 0));
  const progressValue = isCommunity ? (quest.community_total ?? 0) : quest.progress;
  const progressMax = quest.target;
  const pct = progressMax > 0 ? Math.min(100, (progressValue / progressMax) * 100) : 0;

  return (
    <div className={`flex flex-col gap-3 p-4 rounded-xl border transition-colors ${
      quest.claimed ? 'border-stroke bg-elevated opacity-55'
      : done ? 'border-online/25 bg-elevated'
      : 'border-stroke bg-elevated'
    }`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[13px] font-bold text-ink leading-tight">{quest.title}</span>
          <span className="text-[11.5px] text-ink-dim leading-relaxed">{quest.description}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {quest.lp_reward > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/6 text-[10.5px] font-bold text-silver tabular-nums">
              +{quest.lp_reward} LP
            </span>
          )}
          {quest.suncoin_reward > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/6 text-[10.5px] font-bold text-ink-mid tabular-nums">
              <SuncoinIcon size={11} /> {quest.suncoin_reward}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1">
          <XpBar
            value={progressValue}
            max={progressMax}
            height={6}
            fill={done ? 'var(--color-online)' : undefined}
          />
        </div>
        <span className="text-[11px] text-ink-dim tabular-nums shrink-0">
          {progressValue.toLocaleString()} / {progressMax.toLocaleString()}
          <span className="text-ink-faint"> · %{Math.floor(pct)}</span>
        </span>
        {quest.claimed ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-dim shrink-0">
            <Check size={12} className="text-online" /> {t('quests.claimed')}
          </span>
        ) : done ? (
          <motion.button
            type="button"
            whileTap={tap}
            className="shrink-0 px-3 py-1.5 rounded-lg border border-online/30 bg-online/15 text-online text-[11.5px] font-bold hover:bg-online/25 transition-colors disabled:opacity-60"
            onClick={onClaim}
            disabled={busy}
          >
            {busy ? '…' : t('quests.claimReward')}
          </motion.button>
        ) : null}
      </div>

      {isCommunity && (
        <div className="flex items-center gap-4 text-[10.5px] text-ink-dim border-t border-stroke pt-2.5">
          <span className="inline-flex items-center gap-1"><Users size={11} /> {t('quests.participants', { n: quest.participants ?? 0 })}</span>
          <span>
            {t('quests.yourContribution')} <strong className="text-ink-mid tabular-nums">{quest.progress.toLocaleString()}</strong>
            <span className="text-ink-faint"> · {t('quests.minForReward', { n: quest.min_contribution })}</span>
          </span>
        </div>
      )}
    </div>
  );
}

function QuestSection({ title, icon: Icon, resetLabel, children }) {
  const t = useT();
  return (
    <section className="flex flex-col gap-2.5">
      <header className="flex items-center justify-between">
        <h2 className="m-0 font-display text-[12px] font-bold tracking-[0.14em] text-ink-mid uppercase inline-flex items-center gap-1.5">
          {Icon && <Icon size={13} />} {title}
        </h2>
        {resetLabel && (
          <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-faint tabular-nums">
            <Clock size={11} /> {t('quests.renews', { label: resetLabel })}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

export default function QuestsPage() {
  const t = useT();
  const addToast = useUI((s) => s.addToast);
  const [level, setLevel] = useState(null);
  const [track, setTrack] = useState(null);
  const [quests, setQuests] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState(null);
  const busyRef = useRef(false);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    const [lv, q] = await Promise.all([getMyLevel().catch(() => null), getMyQuests().catch(() => null)]);
    if (lv) {
      setLevel(lv);
      const start = Math.max(1, lv.level - 3);
      getLevelTrack(start, 30).then(setTrack).catch(() => {});
    }
    if (q) setQuests(q);
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const offs = [on('level.up', refresh), on('quest.completed', refresh)];
    return () => offs.forEach((f) => { try { f(); } catch {} });
  }, [refresh]);

  const guarded = useCallback(async (key, fn) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyKey(key);
    try { await fn(); } finally {
      busyRef.current = false;
      setBusyKey(null);
      refresh();
    }
  }, [refresh]);

  const handleClaimLevel = (lv) => guarded(`level-${lv}`, async () => {
    try {
      const res = await claimLevelReward(lv);
      const names = (res.granted || []).map(rewardLabel).join(', ');
      addToast({ type: 'success', message: t('quests.toastLevelClaimed', { lv, names }) });
    } catch (err) {
      const d = err?.response?.data?.detail;
      addToast({ type: 'error', message: d === 'already_claimed' ? t('quests.alreadyClaimed') : t('quests.claimFailed') });
    }
  });

  const handleClaimAll = () => guarded('claim-all', async () => {
    try {
      const res = await claimAllLevelRewards();
      const n = (res.claimed_levels || []).length;
      const sc = (res.granted || []).filter((r) => r.type === 'suncoin').reduce((a, r) => a + r.amount, 0);
      const cosmetics = (res.granted || []).filter((r) => r.type === 'cosmetic').length;
      const parts = [sc > 0 ? `${sc} SC` : null, cosmetics > 0 ? t('quests.nCosmetics', { n: cosmetics }) : null].filter(Boolean).join(' + ');
      addToast({
        type: 'success',
        message: n > 0 ? t('quests.toastNLevels', { n, parts: parts ? `: ${parts}` : '' }) : t('quests.noNewRewards'),
      });
    } catch {
      addToast({ type: 'error', message: t('quests.allClaimFailed') });
    }
  });

  const handleClaimQuest = (quest) => guarded(`quest-${quest.id}`, async () => {
    try {
      const res = await claimQuest(quest.id);
      const g = res?.granted || {};
      const parts = [g.lp ? `${g.lp} LP` : null, g.suncoins ? `${g.suncoins} SC` : null].filter(Boolean).join(' + ');
      addToast({ type: 'success', message: t('quests.toastQuestClaimed', { parts: parts ? `: ${parts}` : '' }) });
    } catch (err) {
      const d = err?.response?.data?.detail;
      addToast({
        type: 'error',
        message: d === 'community_target_not_reached' ? t('quests.communityNotReached')
              : d === 'contribution_too_low' ? t('quests.contributionTooLow')
              : d === 'already_claimed' ? t('quests.alreadyClaimed')
              : t('quests.claimFailed'),
      });
    }
  });

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-ink-dim text-[13px] gap-2.5">
        <Loader2 size={16} className="animate-spin" /> {t('quests.loading')}
      </div>
    );
  }

  const claimableCount = level?.claimable?.length ?? 0;
  const daily = quests?.daily ?? [];
  const weekly = quests?.weekly ?? [];

  return (
    <motion.div
      variants={pageVariants} initial="initial" animate="animate"
      className="flex flex-col flex-1 min-h-0 overflow-y-auto p-[22px_24px_28px] gap-6 font-sans"
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-display text-[19px] font-bold tracking-wide text-ink">{t('quests.title')}</h1>
          <p className="m-0 mt-1 text-[12.5px] text-ink-dim">
            {t('quests.desc')}
          </p>
        </div>
      </div>

      {level && <LevelHero level={level} />}

      <RewardTrack
        track={track}
        currentLevel={level?.level ?? 1}
        claimableCount={claimableCount}
        busyKey={busyKey}
        onClaimLevel={handleClaimLevel}
        onClaimAll={handleClaimAll}
      />

      {quests?.community && (
        <QuestSection title={t('quests.monthlyCommunity')} icon={Users} resetLabel={fmtLeft(nextResetMs('monthly') - now)}>
          <QuestCard
            quest={quests.community}
            busy={busyKey === `quest-${quests.community.id}`}
            onClaim={() => handleClaimQuest(quests.community)}
          />
        </QuestSection>
      )}

      <QuestSection title={t('quests.dailyQuests')} icon={Clock} resetLabel={fmtLeft(nextResetMs('daily') - now)}>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
          <AnimatePresence>
            {daily.map((q) => (
              <motion.div key={q.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                <QuestCard quest={q} busy={busyKey === `quest-${q.id}`} onClaim={() => handleClaimQuest(q)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        {daily.length === 0 && <span className="text-[12px] text-ink-dim">{t('quests.noDailyQuests')}</span>}
      </QuestSection>

      <QuestSection title={t('quests.weeklyQuests')} icon={Trophy} resetLabel={fmtLeft(nextResetMs('weekly') - now)}>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
          {weekly.map((q) => (
            <QuestCard key={q.id} quest={q} busy={busyKey === `quest-${q.id}`} onClaim={() => handleClaimQuest(q)} />
          ))}
        </div>
        {weekly.length === 0 && <span className="text-[12px] text-ink-dim">{t('quests.noWeeklyQuests')}</span>}
      </QuestSection>
    </motion.div>
  );
}
