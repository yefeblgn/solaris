import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { listCosmeticCatalog, buyCosmetic, getMyCosmetics, equipCosmetic, rentCosmetic, getSolarisPass } from '../../lib/api/cosmetics';
import { useWallet } from '../../store/useWallet';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import { useGameProfiles } from '../../store/useGameProfiles';
import { buildSkinUrl } from '../../lib/skinUrl';
import SkinViewer3D from './SkinViewer3D';
import Wing3DPreview from './Wing3DPreview';
import AnimPreview from './AnimPreview';
import { getCosmeticPreview, resolveCosmeticPreview } from '../../lib/cosmeticPreviews';
import { useT, t as i18nT } from '../../i18n';

const ANIM_SUBTABS = [
  { id: 'join_anim',  labelKey: 'personalization.wardrobe.sub.join' },
  { id: 'leave_anim', labelKey: 'personalization.wardrobe.sub.leave' },
  { id: 'kill_anim',  labelKey: 'personalization.wardrobe.sub.kill' },
  { id: 'death_anim', labelKey: 'personalization.wardrobe.sub.death' },
];
const ANIM_KINDS = ANIM_SUBTABS.map((s) => s.id);
const isAnimKind = (k) => ANIM_KINDS.includes(k);

const PACKAGES = [
  {
    id: 'starter',
    coins: 500,
    price: '$1.99',
    priceCents: 199,
    descKey: 'personalization.store.pkg.starterDesc',
    popular: false,
  },
  {
    id: 'popular',
    coins: 1200,
    price: '$3.99',
    priceCents: 399,
    descKey: 'personalization.store.pkg.popularDesc',
    bonusKey: 'personalization.store.pkg.bonus20',
    popular: true,
  },
  {
    id: 'mega',
    coins: 3000,
    price: '$7.99',
    priceCents: 799,
    descKey: 'personalization.store.pkg.megaDesc',
    bonusKey: 'personalization.store.pkg.bonus50',
    popular: false,
  },
];

const RARITY_ORDER = ['legendary', 'epic', 'ender', 'rare', 'common'];
const rarityLabel = (r) => i18nT(`personalization.store.rarity.${r || 'common'}`);
const RARITY_COLORS = {
  common:    '#9ca3af',
  rare:      '#4ade80',
  ender:     '#fb923c',
  epic:      '#c084fc',
  legendary: '#fbbf24',
};
const RARITY_BG = {
  common:    'rgba(156,163,175,0.10)',
  rare:      'rgba(74,222,128,0.10)',
  ender:     'rgba(251,146,60,0.12)',
  epic:      'rgba(192,132,252,0.12)',
  legendary: 'linear-gradient(135deg, rgba(251,191,36,0.18), rgba(251,146,60,0.14))',
};
const RARITY_GLOW = {
  common:    'rgba(156,163,175,0.12)',
  rare:      'rgba(74,222,128,0.16)',
  ender:     'rgba(251,146,60,0.18)',
  epic:      'rgba(192,132,252,0.18)',
  legendary: 'rgba(251,191,36,0.22)',
};

const KIND_TABS = [
  { id: 'all',    labelKey: 'personalization.store.kinds.all' },
  { id: 'cape',   labelKey: 'personalization.store.kinds.cape' },
  { id: 'hat',    labelKey: 'personalization.store.kinds.hat' },
  { id: 'wing',   labelKey: 'personalization.store.kinds.wing' },
  { id: 'pet',    labelKey: 'personalization.store.kinds.pet' },
  { id: 'effect', labelKey: 'personalization.store.kinds.effect' },
  { id: 'emote',  labelKey: 'personalization.store.kinds.emote' },
  { id: 'spray',  labelKey: 'personalization.store.kinds.spray' },
  { id: 'anim',   labelKey: 'personalization.store.kinds.anim', group: true },
];

const kindLabel = (kind) => i18nT(`personalization.store.kindLabel.${kind}`);

const RENT_PERIODS = [
  { id: 'daily',   labelKey: 'personalization.store.rent.daily',   days: 1 },
  { id: 'weekly',  labelKey: 'personalization.store.rent.weekly',  days: 7 },
  { id: 'monthly', labelKey: 'personalization.store.rent.monthly', days: 30 },
];

function formatRemaining(expiresAt) {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return null;
  const totalMin = Math.floor(ms / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  const u = (k) => i18nT(`personalization.store.unit.${k}`);
  if (d > 0) return `${d}${u('d')} ${h}${u('h')}`;
  if (h > 0) return `${h}${u('h')} ${m}${u('m')}`;
  return `${m}${u('m')}`;
}

function SuncoinIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="sc-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="url(#sc-grad)" />
      <circle cx="12" cy="12" r="9" fill="none" stroke="#92400e" strokeWidth="0.5" opacity="0.5" />
      <text x="12" y="16.5" textAnchor="middle" fontSize="13" fill="#7c2d12" fontWeight="900" fontFamily="system-ui">S</text>
    </svg>
  );
}

function CheckIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function LockIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  );
}

function XIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}

function ShieldIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

function BoltIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
    </svg>
  );
}

const RARITY_MAP = {
  common:    'bg-neutral-500/10 text-neutral-400 border-neutral-500/25',
  rare:      'bg-green-500/10 text-green-400 border-green-500/25',
  ender:     'bg-orange-500/12 text-orange-400 border-orange-500/25',
  epic:      'bg-purple-500/12 text-purple-400 border-purple-500/25',
  legendary: 'bg-gradient-to-br from-amber-500/18 to-orange-500/14 text-amber-400 border-amber-500/25',
};

const MODAL_BORDER_MAP = {
  common:    'border-neutral-500/35',
  rare:      'border-green-500/35',
  ender:     'border-orange-500/35',
  epic:      'border-purple-500/35',
  legendary: 'border-amber-500/35',
};

const MODAL_GLOW_MAP = {
  common:    'bg-[radial-gradient(ellipse_at_50%_30%,rgba(156,163,175,0.12)_0%,transparent_65%)]',
  rare:      'bg-[radial-gradient(ellipse_at_50%_30%,rgba(74,222,128,0.16)_0%,transparent_65%)]',
  ender:     'bg-[radial-gradient(ellipse_at_50%_30%,rgba(251,146,60,0.18)_0%,transparent_65%)]',
  epic:      'bg-[radial-gradient(ellipse_at_50%_30%,rgba(192,132,252,0.18)_0%,transparent_65%)]',
  legendary: 'bg-[radial-gradient(ellipse_at_50%_30%,rgba(251,191,36,0.22)_0%,transparent_65%)]',
};

const RARITY_CARD_CLASSES = {
  common:    'hover:border-neutral-500/50 hover:bg-neutral-500/[0.02]',
  rare:      'hover:border-green-500/50 hover:bg-green-500/[0.02]',
  ender:     'hover:border-orange-500/50 hover:bg-orange-500/[0.02]',
  epic:      'hover:border-purple-500/50 hover:bg-purple-500/[0.02]',
  legendary: 'hover:border-amber-500/50 hover:bg-amber-500/[0.02]',
};

const RARITY_CARD_GLOW = {
  common:    'from-transparent to-neutral-500/20',
  rare:      'from-transparent to-green-500/20',
  ender:     'from-transparent to-orange-500/20',
  epic:      'from-transparent to-purple-500/20',
  legendary: 'from-transparent to-amber-500/20',
};

function RarityBadge({ rarity }) {
  const label = rarityLabel(rarity);
  const classes = RARITY_MAP[rarity] || RARITY_MAP.common;
  return (
    <span className={`inline-flex align-self-start px-2 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wider uppercase border ${classes}`}>
      {label}
    </span>
  );
}

function ItemDetailModal({ item, isOwned, balance, onClose, onBuy, onEquip, onRent, rentalExpiresAt, busy, userSkinUrl, userSlim }) {
  const t = useT();
  if (!item) return null;
  const remaining = balance - item.price_suncoins;
  const canAfford = remaining >= 0;
  const rarity = item.rarity || 'common';
  const isSpray = item.kind === 'spray';
  const isFreeSpray = isSpray && !!item.flags?.free;
  const rentalPrices = item.flags?.rental || {};
  const rentRemaining = rentalExpiresAt ? formatRemaining(rentalExpiresAt) : null;

  const previewCapeUrl = item.kind === 'cape' ? item.texture_url : null;
  const isWing = item.kind === 'wing';
  const isAnim = isAnimKind(item.kind);

  const itemPreview = resolveCosmeticPreview(item);

  return (
    <motion.div
      className="fixed inset-0 z-[800] bg-black/70 backdrop-blur-md flex items-center justify-center p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className={`relative w-[760px] max-w-full max-h-[96vh] md:max-h-[90vh] bg-surface border rounded-xl overflow-hidden shadow-[0_30px_80px_rgba(0,0,0,0.7)] grid grid-cols-1 md:grid-cols-2 ${MODAL_BORDER_MAP[rarity] || MODAL_BORDER_MAP.common}`}
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        <button className="absolute top-3 right-3 z-10 w-7.5 h-7.5 rounded-full bg-black/45 border border-white/10 text-ink-mid cursor-pointer flex items-center justify-center transition-colors duration-130 hover:bg-red-500/22 hover:text-red-400 hover:border-red-500/40" onClick={onClose}><XIcon size={16} /></button>

        {}
        <div className={`flex flex-col items-center justify-center p-[22px_18px] gap-4 border-b md:border-b-0 md:border-r border-stroke bg-surface ${MODAL_GLOW_MAP[rarity] || MODAL_GLOW_MAP.common}`}>
          <div className="w-[260px] h-[310px] shrink-0 flex items-center justify-center">
            {isAnim ? (
              item.model_url ? (
                <AnimPreview item={item} userSkinUrl={userSkinUrl} size={280} />
              ) : (
                <img className="max-w-full max-h-full object-contain [image-rendering:auto] [filter:drop-shadow(0_8px_22px_rgba(0,0,0,0.5))]" src={item.texture_url} alt={item.display_name || item.slug} />
              )
            ) : isSpray ? (
              <img className="max-w-[86%] max-h-[86%] [image-rendering:pixelated] [filter:drop-shadow(0_8px_22px_rgba(0,0,0,0.5))]" src={itemPreview || item.texture_url} alt={item.display_name || item.slug} />
            ) : itemPreview ? (
              <img className="max-w-full max-h-full object-contain [image-rendering:auto] [filter:drop-shadow(0_8px_22px_rgba(0,0,0,0.5))]" src={itemPreview} alt={item.display_name || item.slug} />
            ) : isWing ? (
              <Wing3DPreview modelUrl={item.model_url} textureUrl={item.texture_url} autoRotate size={280} />
            ) : (
              <SkinViewer3D
                skinUrl={userSkinUrl}
                capeUrl={previewCapeUrl}
                capeFrameUrls={item.kind === 'cape' && item.animation_urls?.length > 1 ? item.animation_urls : null}
                hatModelUrl={item.kind === 'hat' ? item.model_url : null}
                petModelUrl={item.kind === 'pet' ? item.model_url : null}
                petSoundUrl={item.kind === 'pet' ? item.sound_url : null}
                slim={!!userSlim}
              />
            )}
          </div>
          <div className="flex flex-col gap-1 text-center max-w-[240px] p-[10px_14px] rounded-lg bg-white/3 border border-stroke">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-silver">{isFreeSpray ? t('personalization.store.freeGet') : isSpray ? t('personalization.store.onRentGet') : t('personalization.store.onBuyGet')}</span>
            <span className="text-[11.5px] font-medium leading-relaxed text-ink-mid">
              {isSpray
                ? t('personalization.store.sprayDesc')
                : t('personalization.store.boughtDesc')}
            </span>
          </div>
        </div>

        {}
        <div className="p-[26px_24px] flex flex-col gap-3.5 overflow-y-auto">
          <div className="flex items-center gap-2">
            <RarityBadge rarity={rarity} />
            <span className="text-[10.5px] text-ink-dim font-bold uppercase tracking-wider">
              {kindLabel(item.kind) || item.kind}
            </span>
          </div>
          <h2 className="m-0 text-2xl font-extrabold leading-tight text-ink tracking-tight font-display">{item.display_name || item.slug}</h2>
          <p className="m-0 text-[11px] text-ink-dim font-mono">#{item.slug}</p>

          {isFreeSpray ? (
            <div className="mt-1 flex flex-col gap-2.5">
              <div className="flex items-center gap-2 p-[12px_14px] rounded-lg bg-green-500/10 border border-green-500/22 text-green-400 text-[12.5px] font-semibold">
                <CheckIcon size={16} /> {t('personalization.store.freeSprayBanner')}
              </div>
              <p className="m-0 text-[11px] text-ink-dim leading-relaxed">
                {t('personalization.store.freeSprayNote')}
              </p>
            </div>
          ) : isSpray ? (
            <div className="mt-1 flex flex-col gap-2.5">
              <div className="p-3 rounded-lg bg-elevated border border-stroke flex justify-between items-center">
                <span className="text-xs text-ink-dim font-semibold">{t('personalization.store.currentBalance')}</span>
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink tabular-nums">
                  <SuncoinIcon size={14} /> {balance.toLocaleString()}
                </span>
              </div>
              {rentRemaining && (
                <div className="flex items-center gap-2 p-[10px_14px] rounded bg-green-500/10 border border-green-500/22 text-green-400 text-[12.5px] font-semibold">
                  <CheckIcon size={16} /> {t('personalization.store.rentedRemaining', { time: rentRemaining })}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                {RENT_PERIODS.map((p) => {
                  const price = rentalPrices[p.id];
                  if (price == null) return null;
                  const affordable = balance >= price;
                  return (
                    <button
                      key={p.id}
                      className={`flex flex-col items-center gap-1.5 p-[14px_8px] rounded-lg border text-center transition-all duration-130 ${affordable ? 'border-stroke bg-elevated cursor-pointer hover:border-stroke-focus hover:bg-white/4 hover:-translate-y-0.5' : 'border-red-500/20 bg-red-500/5 cursor-not-allowed opacity-70'}`}
                      onClick={() => affordable && onRent(item, p.id)}
                      disabled={busy || !affordable}
                    >
                      <span className="text-[12.5px] font-extrabold text-ink">{t(p.labelKey)}</span>
                      <span className="text-[10px] text-ink-dim font-semibold">{t('personalization.store.daysN', { n: p.days })}</span>
                      <span className={`inline-flex items-center gap-1 text-sm font-extrabold tabular-nums ${affordable ? 'text-silver' : 'text-red-400'}`}>
                        <SuncoinIcon size={13} /> {Number(price).toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="m-0 text-[11px] text-ink-dim leading-relaxed">
                {t('personalization.store.sprayOnlyRent')}{busy ? t('personalization.store.processing') : t('personalization.store.sprayRentExtend')}
              </p>
            </div>
          ) : (
          <div className="mt-1 p-3.5 rounded-lg bg-elevated border border-stroke flex flex-col gap-2.5">
            <div className="flex justify-between items-center">
              <span className="text-xs text-ink-dim font-semibold">{t('personalization.store.currentBalance')}</span>
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink tabular-nums">
                <SuncoinIcon size={14} /> {balance.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-xs text-ink-dim font-semibold">{t('personalization.store.itemPrice')}</span>
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-silver tabular-nums">
                <SuncoinIcon size={14} /> {item.price_suncoins.toLocaleString()}
              </span>
            </div>
            <div className="h-px bg-stroke my-0.5" />
            <div className="flex justify-between items-center">
              <span className="text-xs text-ink-dim font-semibold">{t('personalization.store.afterTx')}</span>
              <span className={`inline-flex items-center gap-1.5 text-sm font-extrabold tabular-nums ${!canAfford ? 'text-red-400' : 'text-green-400'}`}>
                <SuncoinIcon size={14} /> {Math.max(0, remaining).toLocaleString()}
              </span>
            </div>
          </div>
          )}

          {isSpray ? null : isOwned ? (
            <div className="flex flex-col gap-2 mt-auto">
              <div className="flex items-center gap-2 p-[10px_14px] rounded bg-green-500/10 border border-green-500/22 text-green-400 text-[12.5px] font-semibold">
                <CheckIcon size={16} /> {t('personalization.store.alreadyOwnedBanner')}
              </div>
              <button
                className="p-[13px_20px] rounded-lg border-none text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 transition-all duration-130 tracking-wide bg-gradient-to-br from-green-500 to-green-700 text-white shadow-[0_6px_22px_rgba(34,197,94,0.3)] hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-65 disabled:cursor-not-allowed"
                onClick={() => onEquip(item)}
                disabled={busy}
              >
                {t('personalization.store.equipNow')}
              </button>
            </div>
          ) : !canAfford ? (
            <button
              className="mt-auto p-[13px_20px] rounded-lg bg-red-500/10 text-red-400 border border-red-500/25 cursor-not-allowed text-sm font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-65"
              disabled
            >
              <LockIcon size={14} />
              {t('personalization.store.insufficientBtn')}
            </button>
          ) : (
            <button
              className="mt-auto p-[13px_20px] rounded-lg border-none text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 transition-all duration-130 tracking-wide bg-gradient-to-br from-[#fafafa] via-[#c9c9d1] to-[#a1a1ab] text-neutral-950 shadow-[0_6px_22px_rgba(255,255,255,0.08)] hover:-translate-y-0.5 hover:shadow-[0_8px_28px_rgba(255,255,255,0.14)] hover:brightness-105 disabled:opacity-65 disabled:cursor-not-allowed"
              onClick={() => onBuy(item)}
              disabled={busy}
            >
              {busy ? t('personalization.store.buying') : (
                <>
                  <SuncoinIcon size={16} />
                  {t('personalization.store.buy')} · {item.price_suncoins.toLocaleString()}
                </>
              )}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

function PackagesModal({ onClose, onCheckout, checkoutLoading, currentBalance }) {
  const t = useT();
  const [creatorCode, setCreatorCode] = useState('');
  
  const starter = PACKAGES.find((p) => p.id === 'starter');
  const baselinePerCoin = starter ? starter.priceCents / starter.coins : null;

  return (
    <motion.div
      className="fixed inset-0 z-[800] bg-black/70 backdrop-blur-md flex items-center justify-center p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="relative w-[640px] max-w-full max-h-[90vh] overflow-hidden flex flex-col bg-surface border border-stroke rounded-xl shadow-[0_30px_80px_rgba(0,0,0,0.7)]"
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <button className="absolute top-3 right-3 z-10 w-7.5 h-7.5 rounded-full bg-black/45 border border-white/10 text-ink-mid cursor-pointer flex items-center justify-center transition-colors duration-130 hover:bg-red-500/22 hover:text-red-400 hover:border-red-500/40" onClick={onClose}><XIcon size={16} /></button>

        <div className="relative p-[26px_28px_18px] bg-gradient-to-b from-white/3 to-transparent border-b border-stroke">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-widest text-silver uppercase mb-1.5">
            <SuncoinIcon size={12} /> {t('personalization.store.suncoinStore')}
          </div>
          <h2 className="m-0 text-2xl font-extrabold tracking-tight text-ink font-display">{t('personalization.store.addSuncoin')}</h2>
          <p className="m-0 mt-1.5 text-xs text-ink-dim leading-relaxed font-sans">
            {t('personalization.store.pickPackage')}
            {typeof currentBalance === 'number' && (
              <> {t('personalization.store.currentBalanceInline')} <strong className="text-silver">{currentBalance.toLocaleString()}</strong>.</>
            )}
          </p>
        </div>

        <div className="p-[22px_24px_20px] overflow-y-auto flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PACKAGES.map((pkg) => {
              const isLoading = checkoutLoading === pkg.id;
              const pricePerCoin = pkg.priceCents / pkg.coins;
              const rate = (pkg.coins / (pkg.priceCents / 100)).toFixed(0);
              const savings = baselinePerCoin
                ? Math.max(0, Math.round((1 - pricePerCoin / baselinePerCoin) * 100))
                : 0;
              return (
                <motion.button
                  key={pkg.id}
                  className={`group relative flex flex-col gap-2.5 p-[18px_14px_16px] rounded-lg bg-elevated border border-stroke cursor-pointer transition-all duration-150 color-inherit text-center font-sans overflow-visible hover:border-stroke-focus hover:bg-white/3 disabled:opacity-65 disabled:cursor-wait ${pkg.popular ? 'border-stroke-focus bg-gradient-to-b from-white/6 to-white/2 shadow-[0_0_24px_rgba(255,255,255,0.06)] hover:border-white/30' : ''}`}
                  onClick={() => onCheckout(pkg.id, creatorCode)}
                  disabled={!!checkoutLoading}
                  whileHover={!checkoutLoading ? { y: -3 } : {}}
                  whileTap={!checkoutLoading ? { scale: 0.97 } : {}}
                >
                  {pkg.popular && <span className="absolute top-[-10px] left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-gradient-to-br from-[#fafafa] via-[#c9c9d1] to-[#a1a1ab] text-neutral-950 text-[10px] font-extrabold tracking-wider uppercase whitespace-nowrap shadow-[0_4px_12px_rgba(255,255,255,0.2)]">★ {t('personalization.store.pkg.popular')}</span>}

                  <div className="flex items-center justify-center my-1 mx-auto [filter:drop-shadow(0_2px_8px_rgba(255,255,255,0.15))]">
                    <SuncoinIcon size={42} />
                  </div>

                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-2xl font-extrabold text-silver tracking-tight tabular-nums">{pkg.coins.toLocaleString()}</span>
                    <span className="text-[9.5px] text-ink-dim tracking-widest uppercase font-bold">{t('personalization.store.suncoin')}</span>
                  </div>

                  {savings > 0 && pkg.bonusKey ? (
                    <span className="inline-block mx-auto px-2 py-0.5 rounded-full text-[10px] font-bold text-green-400 bg-green-500/12 border border-green-500/22 tracking-wider">{t(pkg.bonusKey)}</span>
                  ) : <span style={{ height: 18 }} />}

                  <div className="h-px bg-stroke my-0.5" />

                  <span className="text-sm font-extrabold text-ink tabular-nums">{pkg.price}</span>
                  <span className="text-[10.5px] text-ink-dim -mt-0.5">{t('personalization.store.coinPerDollar', { rate })}</span>

                  <div className="mt-0.5 p-[8px_10px] rounded-lg bg-white/6 text-silver text-[11.5px] font-bold tracking-wider uppercase border border-stroke transition-colors duration-130 group-hover:bg-gradient-to-br group-hover:from-[#fafafa] group-hover:via-[#c9c9d1] group-hover:to-[#a1a1ab] group-hover:text-neutral-950 group-hover:border-transparent">
                    {isLoading ? t('personalization.store.opening') : t('personalization.store.buy')}
                  </div>
                </motion.button>
              );
            })}
          </div>

          {}
          <div className="flex flex-col gap-1.5 p-3.5 rounded-lg bg-surface/5 border border-stroke">
            <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase">{t('personalization.store.creatorCodeLabel')}</label>
            <input
              type="text"
              placeholder={t('personalization.store.creatorCodePlaceholder')}
              value={creatorCode}
              onChange={(e) => setCreatorCode(e.target.value.toUpperCase())}
              className="w-full h-9 px-3 rounded-lg bg-canvas border border-stroke text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-frost focus:ring-1 focus:ring-frost transition-all"
            />
            <p className="text-[10px] text-ink-faint leading-normal m-0 mt-0.5">
              {t('personalization.store.creatorCodeHint')}
            </p>
          </div>

          <div className="flex flex-col gap-1.5 p-3 rounded bg-elevated border border-stroke">
            <div className="flex items-center gap-2 text-[11.5px] text-ink-dim leading-relaxed font-sans">
              <ShieldIcon size={13} />
              <span>{t('personalization.store.paySecure')}</span>
            </div>
            <div className="flex items-center gap-2 text-[11.5px] text-ink-dim leading-relaxed font-sans">
              <BoltIcon size={13} />
              <span>{t('personalization.store.payInstant')}</span>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function CosmeticsStore() {
  const t = useT();
  const addToast = useUI((s) => s.addToast);
  const { user } = useAuth();
  const { balance, checkout, loadBalance } = useWallet();

  const [catalog, setCatalog]     = useState([]);
  const [owned, setOwned]         = useState(new Set());
  const [rentals, setRentals]     = useState({});  
  const [loading, setLoading]     = useState(true);
  const [busy, setBusy]           = useState(false);
  const [filterKind, setFilterKind] = useState('all');
  const [filterRarity, setFilterRarity] = useState('all');
  const [search, setSearch]       = useState('');
  const [selected, setSelected]   = useState(null);
  const [packagesOpen, setPackagesOpen] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const [solarisPass, setSolarisPass] = useState(null);
  const [passTimeLeft, setPassTimeLeft] = useState('');

  const activeNickname = useGameProfiles((s) => s.activeNickname);
  const profiles       = useGameProfiles((s) => s.profiles);

  const userSkinUrl = useMemo(() => {
    const activeProfile = profiles.find((p) => p.nickname === activeNickname);
    let resolvedUuid = null;
    let resolvedUsername = null;
    let resolvedFallback = activeNickname;

    if (activeProfile) {
      if (activeProfile.isPremium) {
        resolvedUuid = activeProfile.mcUuid || user?.minecraft_uuid;
        resolvedUsername = activeProfile.nickname;
      } else {
        resolvedFallback = activeProfile.nickname;
      }
    } else if (activeNickname) {
      if (user?.minecraft_linked && activeNickname === user?.minecraft_username) {
        resolvedUuid = user?.minecraft_uuid;
        resolvedUsername = user?.minecraft_username;
      } else {
        resolvedFallback = activeNickname;
      }
    }

    return user?.hd_skin_url || buildSkinUrl({
      uuid: resolvedUuid,
      username: resolvedUsername,
      fallbackUsername: resolvedFallback,
    });
  }, [user?.hd_skin_url, user?.minecraft_uuid, user?.minecraft_username, user?.minecraft_linked, activeNickname, profiles]);

  const [userSlim, setUserSlim] = useState(false);
  useEffect(() => {
    if (!userSkinUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width; canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const pixel = ctx.getImageData(54, 20, 1, 1).data;
        setUserSlim(pixel[3] === 0);
      } catch { setUserSlim(false); }
    };
    img.onerror = () => setUserSlim(false);
    img.src = userSkinUrl;
  }, [userSkinUrl]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      listCosmeticCatalog(),
      getMyCosmetics().catch(() => ({})),
      getSolarisPass().catch(() => null)
    ])
      .then(([items, me, pass]) => {
        if (cancelled) return;

        const isFrameOnly = (i) =>
          /_frame\d+$/i.test(i.slug || '') ||
          /_frame\d+\.png$/i.test(i.texture_url || '');

        setCatalog(items.filter((i) => i.price_suncoins >= 0 && !isFrameOnly(i) && !i.flags?.reward_only));
        setOwned(new Set((me?.owned_cosmetics ?? []).map((c) => c.slug)));
        const r = {};
        for (const it of me?.rentals ?? []) r[it.slug] = it.expires_at;
        setRentals(r);
        setSolarisPass(pass);
        setLoading(false);
      })
      .catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!solarisPass?.expires_at) return;
    const updateTime = () => {
      const ms = new Date(solarisPass.expires_at).getTime() - Date.now();
      if (ms <= 0) {
        setPassTimeLeft(t('personalization.store.passExpired'));
        return;
      }
      const totalMin = Math.floor(ms / 60000);
      const d = Math.floor(totalMin / 1440);
      const h = Math.floor((totalMin % 1440) / 60);
      const m = totalMin % 60;
      if (d > 0) setPassTimeLeft(t('personalization.store.timeLeftDH', { d, h }));
      else if (h > 0) setPassTimeLeft(t('personalization.store.timeLeftHM', { h, m }));
      else setPassTimeLeft(t('personalization.store.timeLeftM', { m }));
    };
    updateTime();
    const timer = setInterval(updateTime, 60000);
    return () => clearInterval(timer);
  }, [solarisPass]);

  const passSlugs = useMemo(() => new Set(solarisPass?.items?.map(i => i.slug) || []), [solarisPass]);

  useEffect(() => { loadBalance(); }, []);

  const handleBuy = async (item) => {
    if (balance < item.price_suncoins) {
      addToast({ type: 'error', message: t('personalization.store.insufficientToast') });
      setPackagesOpen(true);
      return;
    }
    setBusy(true);
    try {
      await buyCosmetic(item.slug);
      setOwned((prev) => new Set([...prev, item.slug]));
      await loadBalance();
      addToast({ type: 'success', message: t('personalization.store.boughtToast', { name: item.display_name || item.slug }) });
    } catch (err) {
      const detail = err?.response?.data?.detail;
      addToast({
        type: 'error',
        message: detail === 'already_owned' ? t('personalization.store.alreadyOwnedToast')
              : detail === 'insufficient_suncoins' ? t('personalization.store.insufficientToast')
              : t('personalization.store.buyFailedToast'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRent = async (item, period) => {
    setBusy(true);
    try {
      const res = await rentCosmetic(item.slug, period);
      const r = {};
      for (const it of res?.rentals ?? []) r[it.slug] = it.expires_at;
      setRentals(r);
      await loadBalance();
      addToast({ type: 'success', message: t('personalization.store.rentedToast', { name: item.display_name || item.slug }) });
    } catch (err) {
      const detail = err?.response?.data?.detail;
      addToast({
        type: 'error',
        message: detail === 'insufficient_suncoins' ? t('personalization.store.insufficientToast')
              : detail === 'not_rentable' ? t('personalization.store.notRentableToast')
              : t('personalization.store.rentFailedToast'),
      });
      if (detail === 'insufficient_suncoins') setPackagesOpen(true);
    } finally {
      setBusy(false);
    }
  };

  const handleEquip = async (item) => {
    setBusy(true);
    try {
      await equipCosmetic(item.kind, item.slug);
      addToast({ type: 'success', message: t('personalization.store.equippedToast') });
      setSelected(null);
    } catch {
      addToast({ type: 'error', message: t('personalization.store.equipFailedToast') });
    } finally {
      setBusy(false);
    }
  };

  const handleCheckout = async (pkgId, creatorCode) => {
    setCheckoutLoading(pkgId);
    try {
      await checkout(pkgId, creatorCode);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (detail === 'invalid_creator_code') {
        addToast({ type: 'error', message: t('personalization.store.invalidCreatorToast') });
      } else {
        addToast({ type: 'error', message: t('personalization.store.checkoutFailedToast') });
      }
    } finally {
      setCheckoutLoading(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (filterKind !== 'all' && item.kind !== filterKind) return false;
      if (filterRarity !== 'all' && item.rarity !== filterRarity) return false;
      if (q) {
        const hay = `${item.slug} ${item.display_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, filterKind, filterRarity, search]);

  const kindCounts = useMemo(() => {
    const c = { all: catalog.length };
    for (const k of KIND_TABS) {
      if (k.id === 'all') continue;
      c[k.id] = k.group
        ? catalog.filter(i => isAnimKind(i.kind)).length
        : catalog.filter(i => i.kind === k.id).length;
    }
    for (const s of ANIM_SUBTABS) c[s.id] = catalog.filter(i => i.kind === s.id).length;
    return c;
  }, [catalog]);

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-transparent text-ink overflow-hidden font-sans">
      {}
      <div className="flex items-center justify-between gap-4 p-[22px_24px_16px] shrink-0 flex-wrap">
        <div className="cstore-header-title">
          <h1 className="text-xl font-extrabold tracking-wider text-ink m-0 uppercase font-display">{t('personalization.store.title')}</h1>
          <span className="block mt-1 text-[12.5px] text-ink-dim">{t('personalization.store.itemsOwned', { count: catalog.length, owned: owned.size })}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-gradient-to-br from-white/10 to-white/4 border border-white/20 shadow-[0_0_18px_rgba(255,255,255,0.02)]">
            <SuncoinIcon size={18} />
            <span className="text-sm font-extrabold text-silver tabular-nums">{balance.toLocaleString()}</span>
            <span className="text-[10.5px] text-ink-dim font-bold tracking-wider uppercase">{t('personalization.store.suncoin')}</span>
          </div>
          <button className="h-9 px-4 rounded-lg border-none bg-gradient-to-br from-[#fafafa] via-[#c9c9d1] to-[#a1a1ab] text-neutral-950 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 transition-all duration-150 shadow-[0_4px_14px_rgba(255,255,255,0.18)] hover:-translate-y-0.5 hover:shadow-[0_6px_22px_rgba(255,255,255,0.25)] hover:brightness-105" onClick={() => setPackagesOpen(true)}>
            <span className="text-base leading-none font-black">+</span> {t('personalization.store.topUp')}
          </button>
        </div>
      </div>

      {}
      {solarisPass && (
        <div className="mx-6 mb-4 p-4 rounded-xl border border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-transparent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_4px_20px_rgba(251,191,36,0.05)] shrink-0">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-extrabold tracking-wider uppercase">
                ✦ Solaris Pass
              </span>
              <span className="text-sm font-extrabold text-silver font-display">
                {solarisPass.name}
              </span>
            </div>
            <p className="m-0 text-xs text-ink-dim max-w-[480px]">
              {t('personalization.store.passFreePre')}<strong className="text-amber-400">Solaris Plus</strong>{t('personalization.store.passFreePost')}
            </p>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-[10px] text-ink-dim font-bold uppercase tracking-wider">{t('personalization.store.remainingTime')}</span>
              <span className="text-xs font-bold text-amber-400 tabular-nums">{passTimeLeft}</span>
            </div>
            <div className="flex gap-2">
              {solarisPass.items?.map((item) => (
                <button
                  key={item.slug}
                  className="group relative w-10 h-10 rounded-lg bg-black/40 border border-white/10 hover:border-amber-500/40 hover:bg-black/60 transition-all flex items-center justify-center cursor-pointer"
                  onClick={() => setSelected(item)}
                  title={item.display_name}
                >
                  <img
                    className="max-w-[85%] max-h-[85%] object-contain transition-transform group-hover:scale-110"
                    src={resolveCosmeticPreview(item) || item.texture_url}
                    alt=""
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {}
      <div className="p-[0_24px_12px] flex flex-col gap-2.5 shrink-0">
        <div className="flex gap-1 flex-wrap">
          {KIND_TABS.map((k) => {
            const active = k.group ? isAnimKind(filterKind) : filterKind === k.id;
            return (
              <button
                key={k.id}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12.5px] font-semibold font-sans cursor-pointer transition-colors duration-130 ${active ? 'bg-frost-soft text-ink border-stroke-focus' : 'border-stroke bg-transparent text-ink-dim hover:bg-white/4 hover:text-ink'}`}
                onClick={() => setFilterKind(k.group ? ANIM_KINDS[0] : k.id)}
              >
                {t(k.labelKey)}
                {kindCounts[k.id] !== undefined && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full bg-black/30 font-bold tabular-nums ${active ? 'bg-white/10 text-ink' : 'text-ink-dim'}`}>{kindCounts[k.id]}</span>
                )}
              </button>
            );
          })}
        </div>

        {isAnimKind(filterKind) && (
          <div className="flex gap-1 flex-wrap mt-2">
            {ANIM_SUBTABS.map((s) => (
              <button
                key={s.id}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-[11.5px] font-semibold font-sans cursor-pointer transition-colors duration-120 ${filterKind === s.id ? 'bg-frost-soft text-ink border-stroke-focus' : 'border-transparent bg-white/3 text-ink-dim hover:bg-white/6 hover:text-ink'}`}
                onClick={() => setFilterKind(s.id)}
              >
                {t(s.labelKey)}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full bg-black/30 font-bold tabular-nums ${filterKind === s.id ? 'bg-white/10 text-ink' : 'text-ink-dim'}`}>{kindCounts[s.id] ?? 0}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2 items-center">
          <input
            className="flex-1 max-w-[280px] h-8 px-3 rounded-lg bg-elevated border border-stroke text-ink text-sm font-sans outline-none transition-colors duration-130 focus:border-stroke-focus placeholder:text-ink-dim"
            placeholder={t('personalization.store.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="h-8 px-2.5 rounded-lg bg-elevated border border-stroke text-ink-mid text-[12.5px] font-sans cursor-pointer outline-none focus:border-stroke-focus"
            value={filterRarity}
            onChange={(e) => setFilterRarity(e.target.value)}
          >
            <option className="bg-elevated text-ink" value="all">{t('personalization.store.allRarities')}</option>
            {RARITY_ORDER.map((r) => (
              <option className="bg-elevated text-ink" key={r} value={r}>{rarityLabel(r)}</option>
            ))}
          </select>
        </div>
      </div>

      {}
      <div className="flex-1 overflow-y-auto p-[6px_24px_28px] min-h-0">
        {loading ? (
          <div className="p-[60px_20px] text-center text-ink-dim text-[13px] flex items-center justify-center gap-2.5">
            <div className="w-4.5 h-4.5 border-2 border-white/15 border-t-silver rounded-full animate-spin" /> {t('personalization.store.loading')}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-[60px_20px] text-center text-ink-dim text-[13px] flex items-center justify-center gap-2.5">{t('personalization.store.noMatch')}</div>
        ) : (
          <div className={`grid gap-3 ${isAnimKind(filterKind) ? 'grid-cols-[repeat(auto-fill,minmax(205px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(168px,1fr))]'}`}>
            {filtered.map((item) => {
              const isOwned = owned.has(item.slug);
              const rarity = item.rarity || 'common';
              const preview = resolveCosmeticPreview(item);
              return (
                <motion.button
                  key={item.slug}
                  className={`group relative flex flex-col gap-2 p-2.5 rounded-lg border transition-all duration-150 text-left color-inherit overflow-hidden font-sans cursor-pointer border-stroke bg-surface ${RARITY_CARD_CLASSES[rarity] || RARITY_CARD_CLASSES.common}`}
                  onClick={() => setSelected(item)}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className={`absolute inset-0 bg-gradient-to-b ${RARITY_CARD_GLOW[rarity] || RARITY_CARD_GLOW.common} opacity-0 transition-opacity duration-200 group-hover:opacity-100 pointer-events-none`} />
                  <div className="relative w-full aspect-square rounded bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.025)_0%,transparent_80%)] bg-elevated overflow-hidden flex items-center justify-center z-1">
                    {preview ? (
                      <img className="max-w-full max-h-full object-contain [image-rendering:auto] [filter:drop-shadow(0_6px_14px_rgba(0,0,0,0.45))]" src={preview} alt="" />
                    ) : (item.kind === 'wing' || item.kind === 'pet') && item.model_url ? (
                      <Wing3DPreview modelUrl={item.model_url} textureUrl={item.texture_url} hoverToRotate size={140} />
                    ) : item.texture_url ? (
                      <img className="max-w-[82%] max-h-[82%] [image-rendering:pixelated]" src={item.texture_url} alt="" onError={(e) => e.target.style.opacity = 0.4} />
                    ) : null}
                    {isOwned && (
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-green-500/85 text-white text-[10px] font-extrabold tracking-wider">
                        <CheckIcon size={11} /> {t('personalization.store.owned')}
                      </span>
                    )}
                    {passSlugs.has(item.slug) && (
                      <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/85 text-white text-[10px] font-extrabold tracking-wider z-10">
                        ✦ {t('personalization.store.passBadge')}
                      </span>
                    )}
                    {item.kind === 'spray' && item.flags?.free ? (
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-green-500/85 text-white text-[10px] font-extrabold tracking-wider">
                        <CheckIcon size={11} /> {t('personalization.store.free')}
                      </span>
                    ) : item.kind === 'spray' && rentals[item.slug] && formatRemaining(rentals[item.slug]) && (
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-sky-500/85 text-white text-[10px] font-extrabold tracking-wider">
                        ⏱ {formatRemaining(rentals[item.slug])}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 min-w-0 z-1">
                    <span className="text-[12.5px] font-bold text-ink whitespace-nowrap overflow-hidden text-ellipsis">{item.display_name || item.slug}</span>
                    <RarityBadge rarity={rarity} />
                  </div>
                  {item.kind === 'spray' && item.flags?.free ? (
                    <div className="inline-flex items-center gap-1 p-[5px_9px] rounded-lg bg-green-500/12 border border-green-500/25 text-green-400 text-[12.5px] font-extrabold align-self-start z-1">
                      {t('personalization.store.free')}
                    </div>
                  ) : item.kind === 'spray' ? (
                    <div className="inline-flex items-center gap-1 p-[5px_9px] rounded-lg bg-frost-soft border border-stroke text-silver text-[12.5px] font-extrabold align-self-start tabular-nums z-1">
                      <SuncoinIcon size={12} />
                      <span>{Number(item.flags?.rental?.daily ?? 0).toLocaleString()}</span>
                      <span className="text-[10px] text-ink-dim font-bold">{t('personalization.store.perDay')}</span>
                    </div>
                  ) : (
                  <div className="inline-flex items-center gap-1 p-[5px_9px] rounded-lg bg-frost-soft border border-stroke text-silver text-[12.5px] font-extrabold align-self-start tabular-nums z-1">
                    <SuncoinIcon size={12} />
                    <span>{item.price_suncoins.toLocaleString()}</span>
                  </div>
                  )}
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {}
      <AnimatePresence>
        {selected && (
          <ItemDetailModal
            item={selected}
            isOwned={owned.has(selected.slug)}
            balance={balance}
            onClose={() => setSelected(null)}
            onBuy={handleBuy}
            onEquip={handleEquip}
            onRent={handleRent}
            rentalExpiresAt={rentals[selected.slug] || null}
            busy={busy}
            userSkinUrl={userSkinUrl}
            userSlim={userSlim}
          />
        )}
        {packagesOpen && (
          <PackagesModal
            onClose={() => setPackagesOpen(false)}
            onCheckout={handleCheckout}
            checkoutLoading={checkoutLoading}
            currentBalance={balance}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
