import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Avatar from '../common/Avatar';
import BadgeList from '../common/BadgeList';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import * as adminApi from '../../lib/api/admin';
import { useT, t as i18nT, getLanguage } from '../../i18n';

function IconShield({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}
function IconSearch({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}
function IconX({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}
function IconRefresh({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
    </svg>
  );
}

function IconUsers({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

function IconCosmetics({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.38 3.46L16 7.84M2 21l8-8m0-4.5a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0z"/>
    </svg>
  );
}

function IconBadge({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="7"/>
      <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>
    </svg>
  );
}

function ConfirmModal({ title, message, onConfirm, onCancel }) {
  const t = useT();
  return (
    <div className="fixed inset-0 z-[990] bg-black/80 backdrop-blur-[3px] flex items-center justify-center p-4" onClick={e => e.target === e.currentTarget && onCancel()}>
      <motion.div
        className="w-[380px] max-w-full bg-elevated border border-stroke-strong rounded-xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col p-5 gap-4"
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex flex-col gap-1.5">
          <h3 className="m-0 text-[14.5px] font-bold text-ink tracking-tight">{title}</h3>
          <p className="m-0 text-[12px] text-ink-dim leading-relaxed">{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2.5 mt-1">
          <button
            className="px-3.5 py-1.75 rounded-lg text-[12px] font-semibold cursor-pointer border border-stroke bg-transparent text-ink-dim hover:bg-hover hover:text-ink-mid transition-all"
            onClick={onCancel}
          >
            {t('admin.common.cancel')}
          </button>
          <button
            className="px-3.5 py-1.75 rounded-lg text-[12px] font-semibold cursor-pointer border border-transparent bg-danger/15 text-danger hover:bg-danger/25 transition-all"
            onClick={onConfirm}
          >
            {t('admin.common.confirm')}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function RolePill({ role }) {
  const clsMap = {
    admin: 'bg-white/10 text-ink border border-stroke-strong',
    moderator: 'bg-online/12 text-online border border-online/20',
    user: 'bg-white/5 text-ink-dim border border-stroke',
  };
  const cls = clsMap[role] || clsMap.user;
  const label = i18nT(`admin.role.${role in clsMap ? role : 'user'}`);
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold ${cls}`}>{label}</span>;
}

function BanPill({ isBanned, banExpiresAt }) {
  if (!isBanned) return null;
  const permanent = !banExpiresAt;
  return (
    <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-danger/15 text-danger border border-danger/25">
      {permanent ? i18nT('admin.ban.permanent') : i18nT('admin.ban.until', { date: new Date(banExpiresAt).toLocaleDateString(getLanguage()) })}
    </span>
  );
}

function PlusPill({ plusExpiresAt }) {
  if (!plusExpiresAt) return null;
  const exp = new Date(plusExpiresAt);
  if (exp < new Date()) return null;
  return <span className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-idle/12 text-idle border border-idle/25">✦ Plus</span>;
}

function Flash({ msg }) {
  if (!msg) return null;
  const cls = msg.type === 'ok' ? 'bg-online/10 text-online border border-online/20' : 'bg-danger/10 text-danger border border-danger/20';
  return <div className={`px-3.5 py-2 rounded-lg text-[12.5px] font-medium ${cls}`}>{msg.text}</div>;
}

function UserDetail({ user, onClose, onRefresh, badgeDefs, askConfirm }) {
  const t = useT();
  const { user: me } = useAuth();
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);
  const [banOpen, setBanOpen] = useState(false);
  const [banDays, setBanDays] = useState('');
  const [banReason, setBanReason] = useState('');
  const [plusDays, setPlusDays] = useState('30');
  const [selectedBadge, setSelectedBadge] = useState('');
  const [suncoinDelta, setSuncoinDelta] = useState('');
  const [suncoinReason, setSuncoinReason] = useState('');
  const [suncoinBalance, setSuncoinBalance] = useState(null);
  const [ownedCosmetics, setOwnedCosmetics] = useState([]);
  const [cosmeticPicker, setCosmeticPicker] = useState(false);
  const [cosmeticQuery, setCosmeticQuery] = useState('');
  const [cosmeticResults, setCosmeticResults] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [bal, cos] = await Promise.all([
          adminApi.getUserSuncoins(user.id),
          adminApi.getUserCosmetics(user.id),
        ]);
        setSuncoinBalance(bal?.balance ?? 0);
        setOwnedCosmetics(cos?.owned || []);
      } catch {}
    })();
  }, [user.id]);

  useEffect(() => {
    if (!cosmeticPicker) return;
    const t = setTimeout(async () => {
      try {
        const res = await adminApi.adminGetCosmetics({
          q: cosmeticQuery || undefined, limit: 30,
        });
        setCosmeticResults(res.items || []);
      } catch {}
    }, 250);
    return () => clearTimeout(t);
  }, [cosmeticPicker, cosmeticQuery]);

  const notify = (type, text) => {
    setFlash({ type, text });
    setTimeout(() => setFlash(null), 3000);
  };

  const act = async (fn, successMsg) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      notify('ok', successMsg);
      onRefresh();
    } catch (e) {
      notify('err', e?.response?.data?.detail || t('admin.common.errorOccurred'));
    } finally { setBusy(false); }
  };

  const handleBan = () => act(
    () => adminApi.banUser(user.id, {
      duration_days: banDays ? parseInt(banDays) : null,
      reason: banReason || null,
    }),
    t('admin.userDetail.banned')
  );

  const handleUnban = () => act(() => adminApi.unbanUser(user.id), t('admin.userDetail.unbanned'));
  const handleDelete = () => {
    askConfirm(
      t('admin.userDetail.deleteTitle'),
      t('admin.userDetail.deleteMsg', { user: user.username }),
      () => {
        act(() => adminApi.deleteUser(user.id), t('admin.userDetail.deletedToast'));
        onClose();
      }
    );
  };

  const handleSetRole = (role) => act(() => adminApi.setRole(user.id, role), t('admin.userDetail.roleUpdated'));
  const handleGrantBadge = () => {
    if (!selectedBadge) return;
    act(() => adminApi.grantBadge(user.id, selectedBadge), t('admin.userDetail.badgeGranted'));
    setSelectedBadge('');
  };
  const handleRevokeBadge = (slug) => act(
    () => adminApi.revokeBadge(user.id, slug), t('admin.userDetail.badgeRevoked')
  );
  const handleGrantPlus = () => act(
    () => adminApi.grantPlus(user.id, parseInt(plusDays) || 30), t('admin.userDetail.plusGranted')
  );
  const handleRevokePlus = () => act(() => adminApi.revokePlus(user.id), t('admin.userDetail.plusRevoked'));

  const handleGrantSuncoins = async () => {
    const amt = parseInt(suncoinDelta);
    if (!amt) { notify('err', t('admin.userDetail.amountRequired')); return; }
    if (busy) return;
    setBusy(true);
    try {
      const res = await adminApi.grantSuncoins(user.id, amt, suncoinReason || null);
      setSuncoinBalance(res.balance);
      notify('ok', amt > 0
        ? t('admin.userDetail.scGranted', { amt, bal: res.balance })
        : t('admin.userDetail.scRevoked', { amt, bal: res.balance }));
      setSuncoinDelta('');
      setSuncoinReason('');
    } catch (e) {
      notify('err', e?.response?.data?.detail || t('admin.common.error'));
    } finally { setBusy(false); }
  };

  const handleGrantCosmetic = async (slug) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await adminApi.grantCosmetic(user.id, slug);
      notify('ok', t('admin.userDetail.cosmeticGranted', { slug }));
      const cos = await adminApi.getUserCosmetics(user.id);
      setOwnedCosmetics(cos?.owned || []);
      setCosmeticPicker(false);
    } catch (e) {
      notify('err', e?.response?.data?.detail || t('admin.common.error'));
    } finally { setBusy(false); }
  };

  const handleRevokeCosmetic = async (slug) => {
    askConfirm(
      t('admin.userDetail.revokeCosmeticTitle'),
      t('admin.userDetail.revokeCosmeticMsg', { slug }),
      async () => {
        if (busy) return;
        setBusy(true);
        try {
          await adminApi.revokeCosmetic(user.id, slug);
          notify('ok', t('admin.userDetail.cosmeticRevoked'));
          setOwnedCosmetics(prev => prev.filter(c => c.slug !== slug));
        } catch (e) {
          notify('err', e?.response?.data?.detail || t('admin.common.error'));
        } finally { setBusy(false); }
      }
    );
  };

  const availableBadges = badgeDefs.filter(b => !user.badges?.some(ub => ub.slug === b.slug));

  return (
    <motion.div
      className="flex-1 flex flex-col overflow-hidden bg-canvas"
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
    >
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-stroke flex-shrink-0 bg-surface">
        <button className="flex items-center gap-1.25 bg-transparent border-none text-ink-dim text-[12px] cursor-pointer transition-colors hover:text-ink" onClick={onClose}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
          {t('admin.common.back')}
        </button>
        <span className="text-[13px] font-semibold text-ink-mid">{t('admin.userDetail.title')}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5 bg-canvas">
        <Flash msg={flash} />

        {}
        <div className="flex items-center gap-3 p-3 bg-white/3 border border-stroke rounded-[10px]">
          <Avatar src={user.avatar_url} username={user.username} size={48} />
          <div className="flex-1 min-w-0 flex flex-col gap-0.75">
            <span className="text-[14px] font-bold text-ink">{user.display_name || user.username}</span>
            <span className="text-[11.5px] text-ink-dim">@{user.username}</span>
            <div className="flex flex-wrap gap-1 mt-0.5">
              <RolePill role={user.role} />
              <BanPill isBanned={user.is_banned} banExpiresAt={user.ban_expires_at} />
              <PlusPill plusExpiresAt={user.plus_expires_at} />
            </div>
          </div>
        </div>

        {user.badges?.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.badges')}</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <BadgeList badges={user.badges} size={24} />
              {user.badges.map(b => (
                <button key={b.slug} className="w-4.5 h-4.5 rounded-full bg-danger/15 border border-danger/20 text-danger cursor-pointer flex items-center justify-center transition-colors hover:bg-danger/30" onClick={() => handleRevokeBadge(b.slug)} title={t('admin.userDetail.revokeBadgeTitle', { name: b.name })}>
                  <IconX size={10} />
                </button>
              ))}
            </div>
          </div>
        )}

        {}
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.role')}</span>
          <div className="flex flex-wrap gap-1.5">
            {['user', 'moderator', 'admin'].map(r => (
              <button
                key={r}
                className={`px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer transition-all border border-transparent disabled:opacity-45 disabled:cursor-not-allowed ${user.role === r ? 'bg-frost-soft text-ink border-stroke-strong' : 'bg-white/5 text-ink-dim hover:bg-hover hover:text-ink-mid'}`}
                onClick={() => handleSetRole(r)}
                disabled={user.role === r || busy}
              >
                {t(`admin.role.${r}`)}
              </button>
            ))}
          </div>
        </div>

        {}
        {availableBadges.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.grantBadge')}</span>
            <div className="flex items-center gap-2 flex-wrap">
              <select className="flex-1 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus" value={selectedBadge} onChange={e => setSelectedBadge(e.target.value)}>
                <option value="" className="bg-elevated text-ink">{t('admin.userDetail.selectBadge')}</option>
                {availableBadges.map(b => (
                  <option key={b.slug} value={b.slug} className="bg-elevated text-ink">{b.name}</option>
                ))}
              </select>
              <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-frost-soft text-ink border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed" onClick={handleGrantBadge} disabled={!selectedBadge || busy}>
                {t('admin.common.give')}
              </button>
            </div>
          </div>
        )}

        {}
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.plusMembership')}</span>
          {user.plus_expires_at && new Date(user.plus_expires_at) > new Date() ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] text-idle font-semibold flex-1">
                {t('admin.userDetail.plusUntil', { date: new Date(user.plus_expires_at).toLocaleDateString(getLanguage()) })}
              </span>
              <button className="px-2.5 py-1 text-[11.5px] rounded-md bg-danger/12 text-danger border border-danger/20 hover:bg-danger/22 font-semibold transition-all cursor-pointer" onClick={handleRevokePlus} disabled={busy}>{t('admin.common.remove')}</button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="number"
                className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
                value={plusDays}
                onChange={e => setPlusDays(e.target.value)}
                min={1}
                placeholder={t('admin.userDetail.dayPlaceholder')}
                style={{ width: 80 }}
              />
              <span className="text-[12px] text-ink-dim">{t('admin.common.days')}</span>
              <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-frost-soft text-ink border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed" onClick={handleGrantPlus} disabled={busy}>{t('admin.common.give')}</button>
            </div>
          )}
        </div>

        {}
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.suncoinBalance')}</span>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[12px] text-idle font-semibold flex-1">
              {suncoinBalance !== null ? `${suncoinBalance.toLocaleString()} SC` : '— SC'}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="number"
              className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
              value={suncoinDelta}
              onChange={e => setSuncoinDelta(e.target.value)}
              placeholder={t('admin.userDetail.amountPlaceholder')}
              style={{ width: 130 }}
            />
            <input
              type="text"
              className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
              value={suncoinReason}
              onChange={e => setSuncoinReason(e.target.value)}
              placeholder={t('admin.common.reasonOptional')}
              maxLength={200}
            />
            <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-frost-soft text-ink border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed" onClick={handleGrantSuncoins} disabled={busy}>
              {t('admin.common.apply')}
            </button>
          </div>
        </div>

        {}
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.ownedCosmetics', { n: ownedCosmetics.length })}</span>
          {ownedCosmetics.length > 0 && (
            <div className="flex flex-wrap gap-1.25 mb-1">
              {ownedCosmetics.map(c => (
                <span key={c.slug} className="inline-flex items-center gap-1.25 p-[3px_4px_3px_9px] rounded-full bg-white/5 border border-stroke text-[11px]">
                  <span className="text-[9px] font-bold px-1.5 py-0.25 rounded-full bg-black/25 text-ink-mid uppercase">{c.kind}</span>
                  <span className="text-ink font-mono text-[11px]">{c.slug}</span>
                  <button
                    className="w-4 h-4 rounded-full bg-danger/15 border border-danger/25 text-danger cursor-pointer flex items-center justify-center p-0 transition-colors hover:bg-danger/30"
                    title={t('admin.userDetail.removeFromUser')}
                    onClick={() => handleRevokeCosmetic(c.slug)}
                    disabled={busy}
                  >
                    <IconX size={9} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <button
            className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-frost-soft text-ink border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed w-fit"
            onClick={() => { setCosmeticPicker(p => !p); setCosmeticQuery(''); }}
          >
            {cosmeticPicker ? t('admin.common.close') : t('admin.userDetail.grantCosmetic')}
          </button>
          {cosmeticPicker && (
            <div className="flex flex-col gap-1.5 mt-1.5 p-2.5 rounded-lg bg-white/3 border border-stroke-strong">
              <input
                className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
                placeholder={t('admin.userDetail.searchCosmetic')}
                value={cosmeticQuery}
                onChange={e => setCosmeticQuery(e.target.value)}
                autoFocus
              />
              <div className="max-h-60 overflow-y-auto flex flex-col gap-0.5">
                {cosmeticResults.length === 0 ? (
                  <div className="text-center text-ink-dim text-[13px]" style={{ padding: 12 }}>{t('admin.userDetail.noResults')}</div>
                ) : (
                  cosmeticResults.map(c => (
                    <button
                      key={c.slug}
                      className="flex items-center gap-2 p-1.5 rounded bg-transparent border border-transparent text-left cursor-pointer transition-colors hover:bg-hover disabled:opacity-55 disabled:cursor-not-allowed"
                      onClick={() => handleGrantCosmetic(c.slug)}
                      disabled={busy || ownedCosmetics.some(o => o.slug === c.slug)}
                    >
                      {c.texture_url && (
                        <img src={c.texture_url} alt="" className="w-7 h-7 object-cover rounded bg-white/5 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0 flex flex-col">
                        <span className="text-[12px] text-ink font-medium whitespace-nowrap overflow-hidden text-ellipsis">{c.display_name || c.slug}</span>
                        <span className="text-[10px] text-ink-dim">{c.kind} · {c.rarity} · {c.price_suncoins} SC</span>
                      </div>
                      {ownedCosmetics.some(o => o.slug === c.slug) && (
                        <span style={{ fontSize: 10, color: '#3dd68c' }}>{t('admin.userDetail.owned')}</span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {}
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.ban')}</span>
          {user.is_banned ? (
            <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-online/15 text-online border-online/25 hover:bg-online/25 disabled:opacity-45 disabled:cursor-not-allowed w-fit" onClick={handleUnban} disabled={busy}>{t('admin.userDetail.unban')}</button>
          ) : (
            <>
              <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-transparent text-danger border border-danger/30 hover:bg-danger/10 disabled:opacity-45 disabled:cursor-not-allowed w-fit" onClick={() => setBanOpen(v => !v)} disabled={busy}>
                {banOpen ? t('admin.common.cancel') : t('admin.userDetail.banUser')}
              </button>
              {banOpen && (
                <div className="flex flex-col gap-1.5 p-2.5 bg-danger/5 border border-danger/15 rounded-lg">
                  <input
                    type="number"
                    className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
                    placeholder={t('admin.userDetail.banDurationPlaceholder')}
                    value={banDays}
                    onChange={e => setBanDays(e.target.value)}
                    min={1}
                  />
                  <input
                    type="text"
                    className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
                    placeholder={t('admin.common.reasonOptional')}
                    value={banReason}
                    onChange={e => setBanReason(e.target.value)}
                    maxLength={255}
                  />
                  <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-danger/15 text-danger border border-danger/25 hover:bg-danger/25 disabled:opacity-45 disabled:cursor-not-allowed" onClick={handleBan} disabled={busy}>
                    {t('admin.userDetail.banBtn')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {}
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.userDetail.dangerZone')}</span>
          <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-danger/15 text-danger border border-danger/25 hover:bg-danger/25 disabled:opacity-45 disabled:cursor-not-allowed w-fit" onClick={handleDelete} disabled={busy || user.id === me?.id}>
            {t('admin.userDetail.deleteUser')}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

const RARITIES = [
  { key: 'common',    color: '#9ca3af' },
  { key: 'rare',      color: '#4ade80' },
  { key: 'ender',     color: '#fb923c' },
  { key: 'epic',      color: '#c084fc' },
  { key: 'legendary', color: 'url(#legendary-grad)' },
];
const DEFAULT_PRICES = { common: 400, rare: 850, ender: 1200, epic: 1700, legendary: 2400 };
const KIND_KEYS = ['cape', 'wing', 'hat', 'pet', 'effect', 'emote', 'spray'];
const kindLabel = (k) => i18nT(`admin.kind.${k}`);
const rarityLabel = (r) => i18nT(`admin.rarity.${r in DEFAULT_PRICES ? r : 'common'}`);

function RarityPill({ rarity }) {
  const clsMap = {
    common:    'bg-neutral-500/15 text-neutral-400 border border-neutral-500/25',
    rare:      'bg-online/12 text-online border border-online/20',
    ender:     'bg-orange-500/12 text-orange-400 border border-orange-500/20',
    epic:      'bg-purple-500/15 text-purple-400 border border-purple-500/25',
    legendary: 'bg-idle/10 text-idle border border-idle/20 bg-gradient-to-r from-idle/15 to-orange-500/15',
  };
  const cls = clsMap[rarity] || clsMap.common;
  return <span className={`inline-flex items-center px-1.75 py-0.25 rounded-full text-[10px] font-bold ${cls}`}>{rarityLabel(rarity)}</span>;
}

function CosmeticEditModal({ cosmetic, onClose, onSave }) {
  const t = useT();
  const isNew = !cosmetic.slug;
  const [form, setForm] = useState({
    slug: cosmetic.slug || '',
    kind: cosmetic.kind || 'cape',
    display_name: cosmetic.display_name || '',
    texture_url: cosmetic.texture_url || '',
    sha256: cosmetic.sha256 || '0'.repeat(64),
    rarity: cosmetic.rarity || 'common',
    price_suncoins: cosmetic.price_suncoins ?? DEFAULT_PRICES[cosmetic.rarity || 'common'],
    model_url: cosmetic.model_url || '',
    
    animation_urls_raw: (cosmetic.animation_urls || []).join('\n'),
    sound_url: cosmetic.sound_url || '',
    enabled: cosmetic.enabled !== false,
    rental_daily: cosmetic.flags?.rental?.daily ?? 0,
    rental_weekly: cosmetic.flags?.rental?.weekly ?? 0,
    rental_monthly: cosmetic.flags?.rental?.monthly ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const isEmote = form.kind === 'emote';

  const set = (k, v) => {
    setForm(f => {
      const next = { ...f, [k]: v };
      if (k === 'rarity') next.price_suncoins = DEFAULT_PRICES[v] ?? f.price_suncoins;
      return next;
    });
  };

  const handleSave = async () => {
    if (!form.slug || !form.texture_url) { setErr(t('admin.cosmeticModal.requiredFields')); return; }
    const animation_urls = form.animation_urls_raw
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
    const payload = {
      slug: form.slug,
      kind: form.kind,
      display_name: form.display_name,
      texture_url: form.texture_url,
      sha256: form.sha256,
      rarity: form.rarity,
      price_suncoins: form.price_suncoins,
      model_url: form.model_url || null,
      animation_urls,
      sound_url: form.sound_url || null,
      enabled: form.enabled,
      flags: cosmetic.flags || {},
    };
    if (form.kind === 'spray') {
      payload.flags = {
        ...payload.flags,
        rental: {
          daily: parseInt(form.rental_daily) || 0,
          weekly: parseInt(form.rental_weekly) || 0,
          monthly: parseInt(form.rental_monthly) || 0,
        }
      };
    }
    setBusy(true);
    setErr(null);
    try {
      await onSave(payload);
      onClose();
    } catch (e) {
      setErr(e?.response?.data?.detail || t('admin.cosmeticModal.saveError'));
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-[700] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-[480px] max-w-full max-h-[calc(100vh-80px)] bg-elevated border border-stroke-strong rounded-lg overflow-hidden flex flex-col shadow-[0_24px_60px_rgba(0,0,0,0.7)]">
        <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-stroke text-[13.5px] font-bold text-ink flex-shrink-0 bg-surface">
          <span>{isNew ? t('admin.cosmeticModal.newTitle') : t('admin.cosmeticModal.editTitle', { slug: cosmetic.slug })}</span>
          <button className="w-7.5 h-7.5 rounded-md border border-stroke bg-hover text-ink-dim cursor-pointer flex items-center justify-center transition-all hover:bg-danger/15 hover:text-danger hover:border-danger/30" onClick={onClose}><IconX size={13} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4.5 bg-canvas">
          {err && <div className="px-3.5 py-2 rounded-lg text-[12.5px] font-medium bg-danger/10 text-danger border border-danger/20" style={{ marginBottom: 10 }}>{err}</div>}
          <div className="grid grid-cols-[110px_1fr] gap-2.5 items-center">
            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.slug')}</label>
            <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" value={form.slug} onChange={e => set('slug', e.target.value)} disabled={!isNew} placeholder="ornek_pelerin" />

            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.kind')}</label>
            <select className="flex-1 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus" value={form.kind} onChange={e => set('kind', e.target.value)}>
              {KIND_KEYS.map(k => <option key={k} value={k} className="bg-elevated text-ink">{kindLabel(k)}</option>)}
            </select>

            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.displayName')}</label>
            <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" value={form.display_name} onChange={e => set('display_name', e.target.value)} placeholder={t('admin.cosmeticModal.displayNamePlaceholder')} />

            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.rarity')}</label>
            <select className="flex-1 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus" value={form.rarity} onChange={e => set('rarity', e.target.value)}>
              {RARITIES.map(r => <option key={r.key} value={r.key} className="bg-elevated text-ink">{rarityLabel(r.key)}</option>)}
            </select>

            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.price')} <span className="text-[9.5px] text-ink-dim font-normal">{t('admin.cosmeticModal.priceNote')}</span></label>
            <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" type="number" value={form.price_suncoins} onChange={e => set('price_suncoins', parseInt(e.target.value) || 0)} min={-1} />

            {form.kind === 'spray' && (
              <>
                <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.rentalDaily')}</label>
                <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" type="number" value={form.rental_daily} onChange={e => set('rental_daily', parseInt(e.target.value) || 0)} min={0} />

                <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.rentalWeekly')}</label>
                <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" type="number" value={form.rental_weekly} onChange={e => set('rental_weekly', parseInt(e.target.value) || 0)} min={0} />

                <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.rentalMonthly')}</label>
                <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" type="number" value={form.rental_monthly} onChange={e => set('rental_monthly', parseInt(e.target.value) || 0)} min={0} />
              </>
            )}

            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.textureUrl')}</label>
            <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" value={form.texture_url} onChange={e => set('texture_url', e.target.value)}
              placeholder={isEmote ? t('admin.cosmeticModal.emoteTexturePlaceholder') : t('admin.cosmeticModal.capeTexturePlaceholder')} />

            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.modelUrl')}</label>
            <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" value={form.model_url} onChange={e => set('model_url', e.target.value)} placeholder={t('admin.cosmeticModal.modelPlaceholder')} />

            {isEmote && (<>
              <label className="text-[11.5px] text-ink-dim font-semibold self-start pt-1.5">
                {t('admin.cosmeticModal.animUrls')}
                <span className="block text-[10px] text-ink-dim font-normal">
                  {t('admin.cosmeticModal.animHint')}
                </span>
              </label>
              <textarea
                className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
                rows={3}
                value={form.animation_urls_raw}
                onChange={e => set('animation_urls_raw', e.target.value)}
                placeholder={'models/cosmetics/emote/emote_dab.json\nhttps://…/emote.json'}
                style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: 11 }}
              />

              <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.soundUrl')}</label>
              <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" value={form.sound_url} onChange={e => set('sound_url', e.target.value)} placeholder={t('admin.cosmeticModal.soundPlaceholder')} />
            </>)}

            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.cosmeticModal.sha256')}</label>
            <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" value={form.sha256} onChange={e => set('sha256', e.target.value)} placeholder={t('admin.cosmeticModal.shaPlaceholder')} style={{ fontFamily: 'monospace', fontSize: 11 }} />

            <label className="text-[11.5px] text-ink-dim font-semibold self-center">{t('admin.cosmeticModal.enabled')}</label>
            <label className="flex items-center cursor-pointer">
              <input type="checkbox" className="hidden" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} />
              <span className={`w-9 h-5 rounded-full border relative transition-colors duration-200 ${form.enabled ? 'bg-frost-soft border-stroke-strong' : 'bg-white/10 border-stroke'}`}>
                <span className={`absolute left-0.5 top-0.5 w-3.5 h-3.5 rounded-full transition-all duration-200 ${form.enabled ? 'translate-x-[16px] bg-ink' : 'bg-ink-dim'}`} />
              </span>
            </label>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-4.5 py-3 border-t border-stroke flex-shrink-0 bg-surface">
          <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border-none bg-hover text-ink hover:bg-press" onClick={onClose}>{t('admin.common.cancel')}</button>
          <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border-none bg-frost-soft text-ink border border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed" onClick={handleSave} disabled={busy}>
            {busy ? t('admin.common.saving') : t('admin.common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

function CosmeticsTab({ askConfirm }) {
  const t = useT();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [filterKind, setFilterKind] = useState('');
  const [filterRarity, setFilterRarity] = useState('');
  const [filterEnabled, setFilterEnabled] = useState('');
  const [editTarget, setEditTarget] = useState(null); 
  const [selected, setSelected] = useState(new Set());

  const notify = (type, text) => { setFlash({ type, text }); setTimeout(() => setFlash(null), 3500); };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 500 };
      if (query) params.q = query;
      if (filterKind) params.kind = filterKind;
      if (filterRarity) params.rarity = filterRarity;
      if (filterEnabled !== '') params.enabled = filterEnabled === 'true';
      const [res, s] = await Promise.all([
        adminApi.adminGetCosmetics(params),
        adminApi.adminCosmeticsStats(),
      ]);
      setItems(res.items || []);
      setStats(s);
    } catch { notify('err', t('admin.cosmeticsTab.loadError')); }
    finally { setLoading(false); }
  }, [query, filterKind, filterRarity, filterEnabled]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (form) => {
    await adminApi.adminCreateCosmetic(form);
    notify('ok', t('admin.cosmeticsTab.created'));
    load();
  };

  const handleUpdate = async (form) => {
    const { slug, ...patch } = form;
    await adminApi.adminUpdateCosmetic(slug, patch);
    notify('ok', t('admin.common.updated'));
    load();
  };

  const handleDelete = async (slug) => {
    askConfirm(
      t('admin.cosmeticsTab.deleteTitle'),
      t('admin.cosmeticsTab.deleteMsg', { slug }),
      async () => {
        setBusy(true);
        try {
          await adminApi.adminDeleteCosmetic(slug);
          notify('ok', t('admin.common.deleted'));
          load();
        } catch (e) { notify('err', e?.response?.data?.detail || t('admin.common.error')); }
        finally { setBusy(false); }
      }
    );
  };

  const handleBulkToggle = async (enabled) => {
    if (selected.size === 0) return;
    setBusy(true);
    try {
      await adminApi.adminBulkToggleCosmetics([...selected], enabled);
      notify('ok', enabled
        ? t('admin.cosmeticsTab.bulkEnabled', { n: selected.size })
        : t('admin.cosmeticsTab.bulkDisabled', { n: selected.size }));
      setSelected(new Set());
      load();
    } catch { notify('err', t('admin.common.error')); }
    finally { setBusy(false); }
  };

  const toggleSelect = (slug) => setSelected(prev => {
    const next = new Set(prev);
    next.has(slug) ? next.delete(slug) : next.add(slug);
    return next;
  });

  const selectAll = () => setSelected(new Set(items.map(i => i.slug)));
  const clearAll = () => setSelected(new Set());

  return (
    <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
      {flash && <Flash msg={flash} />}

      {}
      {stats && (
        <div className="flex flex-wrap gap-1.5 p-2.5 bg-white/3 border border-stroke rounded-md">
          <span className="text-[12px] text-ink-mid">{t('admin.cosmeticsTab.statTotal')} <b className="text-ink">{stats.total}</b></span>
          <span className="text-[12px] text-online">{t('admin.cosmeticsTab.statEnabled')} <b>{stats.enabled}</b></span>
          <span className="text-[12px] text-danger">{t('admin.cosmeticsTab.statDisabled')} <b>{stats.disabled}</b></span>
          {Object.entries(stats.by_kind || {}).map(([k, v]) => (
            <span key={k} className="text-[12px] text-ink-mid">{KIND_KEYS.includes(k) ? kindLabel(k) : k}: <b className="text-ink">{v}</b></span>
          ))}
        </div>
      )}

      {}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex-1 flex items-center gap-2 px-3.5 py-2 border border-stroke rounded-md text-ink-dim bg-white/3">
          <IconSearch size={13} />
          <input
            className="flex-1 bg-transparent border-none outline-none text-ink text-[12.5px] placeholder-ink-dim"
            placeholder={t('admin.cosmeticsTab.search')}
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        <select className="px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus" style={{ width: 110 }} value={filterKind} onChange={e => setFilterKind(e.target.value)}>
          <option value="" className="bg-elevated text-ink">{t('admin.cosmeticsTab.allKinds')}</option>
          {KIND_KEYS.map(k => <option key={k} value={k} className="bg-elevated text-ink">{kindLabel(k)}</option>)}
        </select>

        <select className="px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus" style={{ width: 110 }} value={filterRarity} onChange={e => setFilterRarity(e.target.value)}>
          <option value="" className="bg-elevated text-ink">{t('admin.cosmeticsTab.allRarities')}</option>
          {RARITIES.map(r => <option key={r.key} value={r.key} className="bg-elevated text-ink">{rarityLabel(r.key)}</option>)}
        </select>

        <select className="px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus" style={{ width: 90 }} value={filterEnabled} onChange={e => setFilterEnabled(e.target.value)}>
          <option value="" className="bg-elevated text-ink">{t('admin.cosmeticsTab.all')}</option>
          <option value="true" className="bg-elevated text-ink">{t('admin.common.active')}</option>
          <option value="false" className="bg-elevated text-ink">{t('admin.common.inactive')}</option>
        </select>

        <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-frost-soft text-ink border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed" onClick={() => setEditTarget({})}>{t('admin.cosmeticsTab.new')}</button>
        <button className="bg-transparent border-none text-ink-dim cursor-pointer p-0.5 transition-all hover:text-ink-mid" onClick={load} title={t('admin.common.refresh')}><IconRefresh size={13} /></button>
      </div>

      {}
      {selected.size > 0 && (
        <div className="flex items-center gap-2 p-2 bg-frost-soft border border-stroke rounded-lg">
          <span style={{ fontSize: 12, color: 'rgba(255, 255, 255, 0.5)' }}>{t('admin.cosmeticsTab.selectedCount', { n: selected.size })}</span>
          <button className="px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer transition-all border-none bg-online/15 text-online border border-online/25 hover:bg-online/25" onClick={() => handleBulkToggle(true)} disabled={busy}>{t('admin.cosmeticsTab.bulkEnable')}</button>
          <button className="px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer transition-all border-none bg-danger/15 text-danger border border-danger/25 hover:bg-danger/25" onClick={() => handleBulkToggle(false)} disabled={busy}>{t('admin.cosmeticsTab.bulkDisable')}</button>
          <button className="px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer transition-all border-none bg-hover text-ink-mid hover:bg-press" onClick={clearAll}>{t('admin.cosmeticsTab.clearSelection')}</button>
        </div>
      )}

      {}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: 'rgba(255, 255, 255, 0.35)' }}>
        <input type="checkbox" checked={selected.size === items.length && items.length > 0} onChange={e => e.target.checked ? selectAll() : clearAll()} />
        <span>{t('admin.cosmeticsTab.listed', { n: items.length })}</span>
      </div>

      {}
      {loading ? (
        <div className="p-6 text-center text-ink-dim text-[13px]">{t('admin.common.loading')}</div>
      ) : items.length === 0 ? (
        <div className="p-6 text-center text-ink-dim text-[13px]">{t('admin.cosmeticsTab.notFound')}</div>
      ) : (
        <div className="flex flex-col gap-1 overflow-y-auto">
          {items.map(c => (
            <div key={c.slug} className={`flex items-center gap-2.5 p-2.25 rounded-md bg-white/3 border border-stroke transition-all hover:bg-hover ${!c.enabled ? 'opacity-45' : ''} ${selected.has(c.slug) ? 'bg-frost-soft !border-stroke-strong' : ''}`}>
              <input
                type="checkbox"
                checked={selected.has(c.slug)}
                onChange={() => toggleSelect(c.slug)}
                className="w-3.75 h-3.75 cursor-pointer accent-ink flex-shrink-0"
                onClick={e => e.stopPropagation()}
              />
              <div className="w-10 h-10 rounded-md overflow-hidden flex-shrink-0 bg-white/5 flex items-center justify-center">
                {c.texture_url ? (
                  <img className="w-10 h-10 object-cover" src={c.texture_url} alt="" onError={e => { e.target.style.display = 'none'; }} />
                ) : (
                  <span style={{ fontSize: 18 }}>{c.kind === 'cape' ? '🧥' : c.kind === 'hat' ? '🎩' : c.kind === 'pet' ? '🐾' : c.kind === 'wing' ? '🪽' : c.kind === 'emote' ? '💃' : '✨'}</span>
                )}
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[12.5px] font-semibold text-ink whitespace-nowrap overflow-hidden text-ellipsis">{c.display_name || c.slug}</span>
                <span className="text-[10.5px] text-ink-dim font-mono whitespace-nowrap overflow-hidden text-ellipsis">{c.slug}</span>
                <div className="flex items-center gap-1.25">
                  <span className="text-[10.5px] text-ink-dim">{KIND_KEYS.includes(c.kind) ? kindLabel(c.kind) : c.kind}</span>
                  <RarityPill rarity={c.rarity} />
                </div>
              </div>
              <div className="ap-cosmetic-price">
                <span>{c.price_suncoins.toLocaleString()}</span>
                <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)' }}>SC</span>
              </div>
              <div className="ap-cosmetic-actions">
                <button
                  className={`ap-btn ap-btn--sm ${c.enabled ? 'ap-btn--ok' : 'ap-btn--danger-outline'}`}
                  onClick={() => adminApi.adminUpdateCosmetic(c.slug, { enabled: !c.enabled }).then(load)}
                  disabled={busy}
                >
                  {c.enabled ? t('admin.common.active') : t('admin.common.inactive')}
                </button>
                <button className="ap-btn ap-btn--sm ap-btn--purple" onClick={() => setEditTarget(c)}>{t('admin.common.edit')}</button>
                <button className="ap-btn ap-btn--sm ap-btn--danger" onClick={() => handleDelete(c.slug)} disabled={busy}>{t('admin.common.delete')}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {}
      <AnimatePresence>
        {editTarget !== null && (
          <CosmeticEditModal
            cosmetic={editTarget}
            onClose={() => setEditTarget(null)}
            onSave={editTarget.slug ? handleUpdate : handleCreate}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function IconKey({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
    </svg>
  );
}

function IconCopy({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
    </svg>
  );
}

function BetaKeysTab({ askConfirm }) {
  const t = useT();
  const [keys, setKeys] = useState([]);
  const [jars, setJars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);
  const [genMode, setGenMode] = useState('random'); 
  const [targetJar, setTargetJar] = useState('');
  const [genCount, setGenCount] = useState(1);
  const [customKey, setCustomKey] = useState('');
  const [generatedKeys, setGeneratedKeys] = useState([]);
  const [filterStatus, setFilterStatus] = useState(''); 

  const notify = (type, text) => { setFlash({ type, text }); setTimeout(() => setFlash(null), 4000); };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [keysData, jarsData] = await Promise.all([
        adminApi.listBetaKeys(),
        adminApi.listStaticJars(),
      ]);
      setKeys(keysData || []);
      setJars(jarsData || []);
      if (jarsData?.length && !targetJar) setTargetJar(jarsData[0]);
    } catch (e) {
      notify('err', t('admin.betaKeys.loadError', { e: e?.response?.data?.detail || e.message }));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleGenerate = async () => {
    if (!targetJar) { notify('err', t('admin.betaKeys.selectJar')); return; }
    if (genMode === 'custom' && !customKey.trim()) { notify('err', t('admin.betaKeys.enterCustomKey')); return; }
    setBusy(true);
    setGeneratedKeys([]);
    try {
      const payload = { target_jar: targetJar };
      if (genMode === 'custom') {
        payload.key = customKey.trim();
      } else {
        payload.count = Math.max(1, Math.min(50, genCount));
      }
      const res = await adminApi.generateBetaKeys(payload);
      const created = res?.keys || res?.created || (Array.isArray(res) ? res : [res]);
      setGeneratedKeys(created);
      notify('ok', t('admin.betaKeys.generated', { n: created.length }));
      setCustomKey('');
      load();
    } catch (e) {
      notify('err', e?.response?.data?.detail || t('admin.betaKeys.generateError'));
    } finally { setBusy(false); }
  };

  const handleDelete = async (id) => {
    askConfirm(
      t('admin.betaKeys.deleteTitle'),
      t('admin.betaKeys.deleteMsg'),
      async () => {
        setBusy(true);
        try {
          await adminApi.deleteBetaKey(id);
          notify('ok', t('admin.betaKeys.keyDeleted'));
          load();
        } catch (e) {
          notify('err', e?.response?.data?.detail || t('admin.betaKeys.deleteError'));
        } finally { setBusy(false); }
      }
    );
  };

  const copyKey = async (key) => {
    try {
      await navigator.clipboard.writeText(key);
      notify('ok', t('admin.betaKeys.copied'));
    } catch { notify('err', t('admin.betaKeys.copyFailed')); }
  };

  const copyAllGenerated = async () => {
    const text = generatedKeys.map(k => typeof k === 'string' ? k : k.key).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      notify('ok', t('admin.betaKeys.allCopied'));
    } catch { notify('err', t('admin.betaKeys.copyFailed')); }
  };

  const filteredKeys = keys.filter(k => {
    if (filterStatus === 'available') return !k.is_redeemed;
    if (filterStatus === 'redeemed') return k.is_redeemed;
    return true;
  });

  const availableCount = keys.filter(k => !k.is_redeemed).length;
  const redeemedCount = keys.filter(k => k.is_redeemed).length;

  return (
    <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
      <Flash msg={flash} />

      {}
      <div className="flex flex-wrap gap-1.5 p-2.5 bg-white/3 border border-stroke rounded-md">
        <span className="text-[12px] text-ink-mid">{t('admin.betaKeys.statTotal')} <b className="text-ink">{keys.length}</b></span>
        <span className="text-[12px] text-online">{t('admin.betaKeys.statAvailable')} <b>{availableCount}</b></span>
        <span className="text-[12px] text-idle">{t('admin.betaKeys.statRedeemed')} <b>{redeemedCount}</b></span>
        <span className="text-[12px] text-ink-mid">{t('admin.betaKeys.statJars')} <b className="text-ink">{jars.length}</b></span>
      </div>

      {}
      <div className="flex flex-col gap-2.5 p-3.5 bg-white/3 border border-stroke rounded-lg">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.betaKeys.generateNew')}</span>

        <div className="flex items-center gap-2">
          <button
            className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer transition-all border ${genMode === 'random' ? 'bg-frost-soft text-ink border-stroke-strong' : 'bg-white/5 text-ink-dim border-stroke hover:bg-hover'}`}
            onClick={() => setGenMode('random')}
          >{t('admin.betaKeys.random')}</button>
          <button
            className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer transition-all border ${genMode === 'custom' ? 'bg-frost-soft text-ink border-stroke-strong' : 'bg-white/5 text-ink-dim border-stroke hover:bg-hover'}`}
            onClick={() => setGenMode('custom')}
          >{t('admin.betaKeys.custom')}</button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.betaKeys.targetJar')}</label>
          <select
            className="flex-1 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus"
            value={targetJar}
            onChange={e => setTargetJar(e.target.value)}
          >
            {jars.length === 0 && <option value="" className="bg-elevated text-ink">{t('admin.betaKeys.noJar')}</option>}
            {jars.map(j => <option key={j} value={j} className="bg-elevated text-ink">{j}</option>)}
          </select>
        </div>

        {genMode === 'random' ? (
          <div className="flex items-center gap-2">
            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.betaKeys.count')}</label>
            <input
              type="number"
              className="px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus"
              value={genCount}
              onChange={e => setGenCount(parseInt(e.target.value) || 1)}
              min={1}
              max={50}
              style={{ width: 80 }}
            />
            <span className="text-[11px] text-ink-dim">{t('admin.betaKeys.maxNote')}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <label className="text-[11.5px] text-ink-dim font-semibold">{t('admin.betaKeys.key')}</label>
            <input
              className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus font-mono"
              value={customKey}
              onChange={e => setCustomKey(e.target.value)}
              placeholder={t('admin.betaKeys.keyPlaceholder')}
            />
          </div>
        )}

        <button
          className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-frost-soft text-ink border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed w-fit"
          onClick={handleGenerate}
          disabled={busy || !targetJar}
        >{busy ? t('admin.betaKeys.generating') : t('admin.common.create')}</button>
      </div>

      {}
      {generatedKeys.length > 0 && (
        <div className="flex flex-col gap-2 p-3.5 bg-online/5 border border-online/20 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-online">{t('admin.betaKeys.generatedKeys')}</span>
            <button
              className="px-2.5 py-1 text-[11px] rounded-md bg-online/15 text-online border border-online/20 hover:bg-online/25 font-semibold transition-all cursor-pointer flex items-center gap-1"
              onClick={copyAllGenerated}
            ><IconCopy size={11} /> {t('admin.betaKeys.copyAll')}</button>
          </div>
          <div className="flex flex-col gap-1">
            {generatedKeys.map((k, i) => {
              const keyStr = typeof k === 'string' ? k : k.key;
              return (
                <div key={i} className="flex items-center gap-2 px-2.5 py-1.5 bg-white/3 border border-stroke rounded-md">
                  <span className="flex-1 font-mono text-[12px] text-ink select-all">{keyStr}</span>
                  <button
                    className="bg-transparent border-none text-ink-dim cursor-pointer p-0.5 transition-all hover:text-online"
                    onClick={() => copyKey(keyStr)}
                    title={t('admin.betaKeys.copy')}
                  ><IconCopy size={12} /></button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.betaKeys.existingKeys')}</span>
        <div className="flex-1" />
        <select
          className="px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none cursor-pointer transition-all focus:border-stroke-focus"
          style={{ width: 140 }}
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
        >
          <option value="" className="bg-elevated text-ink">{t('admin.betaKeys.all')}</option>
          <option value="available" className="bg-elevated text-ink">{t('admin.betaKeys.available')}</option>
          <option value="redeemed" className="bg-elevated text-ink">{t('admin.betaKeys.redeemed')}</option>
        </select>
        <button className="bg-transparent border-none text-ink-dim cursor-pointer p-0.5 transition-all hover:text-ink-mid" onClick={load} title={t('admin.common.refresh')}><IconRefresh size={13} /></button>
      </div>

      {loading ? (
        <div className="p-6 text-center text-ink-dim text-[13px]">{t('admin.common.loading')}</div>
      ) : filteredKeys.length === 0 ? (
        <div className="p-6 text-center text-ink-dim text-[13px]">{t('admin.betaKeys.noKeys')}</div>
      ) : (
        <div className="flex flex-col gap-1 overflow-y-auto">
          {filteredKeys.map(k => (
            <div key={k.id} className={`flex items-center gap-2.5 p-2.25 rounded-md bg-white/3 border border-stroke transition-all hover:bg-hover ${k.is_redeemed ? 'opacity-60' : ''}`}>
              <div className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center">
                {k.is_redeemed ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-idle" title={t('admin.betaKeys.redeemed')} />
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full bg-online animate-pulse" title={t('admin.betaKeys.available')} />
                )}
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-0.25">
                <span className="text-[12px] font-mono text-ink whitespace-nowrap overflow-hidden text-ellipsis select-all">{k.key}</span>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] text-ink-dim">{t('admin.betaKeys.target')} <b className="text-ink-mid">{k.target_jar}</b></span>
                  {k.is_redeemed && k.redeemed_by && (
                    <span className="text-[10px] text-idle">{t('admin.betaKeys.redeemedBy')} <b>@{k.redeemed_by.username || k.redeemed_by_id}</b></span>
                  )}
                  {k.is_redeemed && k.redeemed_at && (
                    <span className="text-[10px] text-ink-dim">{new Date(k.redeemed_at).toLocaleDateString(getLanguage())}</span>
                  )}
                  <span className="text-[10px] text-ink-dim">{new Date(k.created_at).toLocaleDateString(getLanguage())}</span>
                </div>
              </div>
              <button
                className="bg-transparent border-none text-ink-dim cursor-pointer p-0.5 transition-all hover:text-online"
                onClick={() => copyKey(k.key)}
                title={t('admin.betaKeys.copy')}
              ><IconCopy size={12} /></button>
              <button
                className="px-2 py-1 text-[10.5px] rounded-md bg-danger/12 text-danger border border-danger/20 hover:bg-danger/22 font-semibold transition-all cursor-pointer"
                onClick={() => handleDelete(k.id)}
                disabled={busy}
              >{t('admin.common.delete')}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BadgesTab({ badgeDefs, onRefresh, askConfirm }) {
  const t = useT();
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ slug: '', name: '', description: '', image_filename: '', sort_order: 0 });

  const notify = (type, text) => { setFlash({ type, text }); setTimeout(() => setFlash(null), 3000); };

  const handleCreate = async () => {
    if (!form.slug || !form.name || !form.image_filename) {
      notify('err', t('admin.badges.requiredFields'));
      return;
    }
    setBusy(true);
    try {
      await adminApi.createBadgeDef(form);
      notify('ok', t('admin.badges.created'));
      setForm({ slug: '', name: '', description: '', image_filename: '', sort_order: 0 });
      onRefresh();
    } catch (e) {
      notify('err', e?.response?.data?.detail || t('admin.common.error'));
    } finally { setBusy(false); }
  };

  const handleDelete = async (slug) => {
    askConfirm(
      t('admin.badges.deleteTitle'),
      t('admin.badges.deleteMsg', { slug }),
      async () => {
        setBusy(true);
        try {
          await adminApi.deleteBadgeDef(slug);
          notify('ok', t('admin.common.deleted'));
          onRefresh();
        } catch (e) {
          notify('err', e?.response?.data?.detail || t('admin.common.error'));
        } finally { setBusy(false); }
      }
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
      <Flash msg={flash} />

      <div className="flex flex-col gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.badges.defineNew')}</span>
        <div className="flex flex-col gap-1.5">
          <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" placeholder={t('admin.badges.slugPlaceholder')} value={form.slug} onChange={e => setForm(f => ({ ...f, slug: e.target.value }))} />
          <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" placeholder={t('admin.badges.namePlaceholder')} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" placeholder={t('admin.badges.descPlaceholder')} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" placeholder={t('admin.badges.filePlaceholder')} value={form.image_filename} onChange={e => setForm(f => ({ ...f, image_filename: e.target.value }))} />
          <input className="flex-1 min-w-0 px-2.5 py-1.75 bg-white/5 border border-stroke rounded-md text-ink text-[12.5px] outline-none transition-all placeholder-ink-dim focus:border-stroke-focus" type="number" placeholder={t('admin.badges.sortPlaceholder')} value={form.sort_order} onChange={e => setForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))} style={{ width: 100 }} />
          <button className="px-3.5 py-1.75 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-all border bg-frost-soft text-ink border-stroke hover:bg-hover disabled:opacity-45 disabled:cursor-not-allowed w-fit" onClick={handleCreate} disabled={busy}>{t('admin.common.create')}</button>
        </div>
        <p className="text-[11px] text-ink-dim mt-1">{t('admin.badges.imageHintPre')}<code className="font-mono text-ink-mid bg-white/5 px-1 py-0.5 rounded">assets/badges/</code>{t('admin.badges.imageHintPost')}</p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{t('admin.badges.existing', { n: badgeDefs.length })}</span>
        {badgeDefs.length === 0 ? (
          <p className="p-6 text-center text-ink-dim text-[13px]">{t('admin.badges.empty')}</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {badgeDefs.map(b => (
              <div key={b.slug} className="flex items-center gap-2.5 p-2.5 bg-white/3 border border-stroke rounded-md">
                <img src={`${import.meta.env.BASE_URL}badges/${b.image_filename}`} alt={b.name} className="w-8 h-8 object-contain rounded" />
                <div className="flex-1 flex flex-col gap-0.25">
                  <span className="text-[13px] font-semibold text-ink">{b.name}</span>
                  <span className="text-[10.5px] text-ink-dim font-mono">{b.slug}</span>
                  {b.description && <span className="text-[11px] text-ink-dim">{b.description}</span>}
                </div>
                <button className="px-2.5 py-1 text-[11.5px] rounded-md bg-danger/12 text-danger border border-danger/20 hover:bg-danger/22 font-semibold transition-all cursor-pointer" onClick={() => handleDelete(b.slug)} disabled={busy}>{t('admin.common.delete')}</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function UsersTab({ badgeDefs, askConfirm }) {
  const t = useT();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const data = await adminApi.getUsers({ q: q || undefined, limit: 50 });
      setUsers(data.items || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSearch = (e) => {
    setQuery(e.target.value);
    clearTimeout(window._apSearchTimer);
    window._apSearchTimer = setTimeout(() => load(e.target.value), 400);
  };

  const refreshSelected = async () => {
    if (!selected) return;
    try {
      const u = await adminApi.getUser(selected.id);
      setSelected(u);
      setUsers(prev => prev.map(x => x.id === u.id ? u : x));
    } catch {}
  };

  return (
    <div className="flex-1 flex overflow-hidden relative bg-canvas">
      {}
      <div className="w-[300px] flex-shrink-0 border-r border-stroke flex flex-col overflow-hidden">
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-stroke text-ink-dim flex-shrink-0 bg-surface">
          <IconSearch size={14} />
          <input
            className="flex-1 bg-transparent border-none outline-none text-ink text-[12.5px] placeholder-ink-dim"
            placeholder={t('admin.usersTab.search')}
            value={query}
            onChange={handleSearch}
          />
          <button className="bg-transparent border-none text-ink-dim cursor-pointer p-0.5 transition-all hover:text-ink-mid" onClick={() => load(query)} title={t('admin.common.refresh')}>
            <IconRefresh size={13} />
          </button>
        </div>

        {loading ? (
          <div className="p-6 text-center text-ink-dim text-[13px]">{t('admin.common.loading')}</div>
        ) : users.length === 0 ? (
          <div className="p-6 text-center text-ink-dim text-[13px]">{t('admin.usersTab.notFound')}</div>
        ) : (
          <div className="flex-1 overflow-y-auto flex flex-col">
            {users.map(u => (
              <button
                key={u.id}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 cursor-pointer border-none text-left w-full border-b border-stroke/50 transition-colors ${selected?.id === u.id ? 'bg-press hover:bg-press' : 'bg-transparent hover:bg-hover'}`}
                onClick={() => setSelected(u)}
              >
                <Avatar src={u.avatar_url} username={u.username} size={32} />
                <div className="flex-1 min-w-0 flex flex-col gap-0.25">
                  <span className="text-[12.5px] font-semibold text-ink whitespace-nowrap overflow-hidden text-ellipsis">{u.display_name || u.username}</span>
                  <span className="text-[11px] text-ink-dim">@{u.username}</span>
                </div>
                <div className="flex items-center gap-1">
                  {u.role !== 'user' && <RolePill role={u.role} />}
                  {u.is_banned && <span className="w-2 h-2 rounded-full bg-danger" title={t('admin.usersTab.bannedTitle')} />}
                  {u.plus_active && <span className="w-2 h-2 rounded-full bg-idle" title={t('admin.usersTab.plusTitle')} />}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {}
      <AnimatePresence>
        {selected && (
          <UserDetail
            user={selected}
            onClose={() => setSelected(null)}
            onRefresh={refreshSelected}
            badgeDefs={badgeDefs}
            askConfirm={askConfirm}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function CodesTab({ askConfirm }) {
  const t = useT();
  const [creatorCodes, setCreatorCodes] = useState([]);
  const [giftCodes, setGiftCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const [ccCode, setCcCode] = useState('');
  const [ccUser, setCcUser] = useState('');
  const [ccDiscount, setCcDiscount] = useState('10');
  const [ccCommission, setCcCommission] = useState('5');

  const [gcCode, setGcCode] = useState('');
  const [gcSuncoins, setGcSuncoins] = useState('0');
  const [gcPlusDays, setGcPlusDays] = useState('0');
  const [gcCosmetics, setGcCosmetics] = useState('');

  const load = useCallback(async () => {
    try {
      const [cc, gc] = await Promise.all([
        adminApi.listCreatorCodes(),
        adminApi.listGiftCodes(),
      ]);
      setCreatorCodes(Array.isArray(cc) ? cc : []);
      setGiftCodes(Array.isArray(gc) ? gc : []);
    } catch (e) {
      setErr(e?.response?.data?.detail || e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreateCreator = async () => {
    setBusy(true); setErr('');
    try {
      
      let creatorId = ccUser.trim();
      if (!/^[0-9a-f-]{32,36}$/i.test(creatorId)) {
        const res = await adminApi.getUsers({ q: creatorId, limit: 10 });
        const list = res?.users || res?.items || res || [];
        const match = (Array.isArray(list) ? list : []).find(
          (u) => (u.username || '').toLowerCase() === creatorId.toLowerCase()) || (Array.isArray(list) ? list[0] : null);
        if (!match) throw new Error(t('admin.common.notFoundUser'));
        creatorId = match.id;
      }
      await adminApi.createCreatorCode({
        code: ccCode.trim(),
        creator_id: creatorId,
        discount_pct: parseInt(ccDiscount, 10) || 0,
        commission_pct: parseInt(ccCommission, 10) || 0,
      });
      setCcCode(''); setCcUser('');
      await load();
    } catch (e) {
      setErr(e?.response?.data?.detail || e.message);
    } finally { setBusy(false); }
  };

  const handleCreateGift = async () => {
    setBusy(true); setErr('');
    try {
      await adminApi.createGiftCode({
        code: gcCode.trim() || null,
        suncoin_amount: parseInt(gcSuncoins, 10) || 0,
        plus_days: parseInt(gcPlusDays, 10) || 0,
        cosmetic_slugs: gcCosmetics.trim() || null,
      });
      setGcCode(''); setGcSuncoins('0'); setGcPlusDays('0'); setGcCosmetics('');
      await load();
    } catch (e) {
      setErr(e?.response?.data?.detail || e.message);
    } finally { setBusy(false); }
  };

  const delCreator = (id) => askConfirm(t('admin.codes.delCreatorTitle'), t('admin.codes.delCreatorMsg'), async () => {
    try { await adminApi.deleteCreatorCode(id); await load(); } catch (e) { setErr(e.message); }
  });
  const delGift = (id) => askConfirm(t('admin.codes.delGiftTitle'), t('admin.codes.delGiftMsg'), async () => {
    try { await adminApi.deleteGiftCode(id); await load(); } catch (e) { setErr(e.message); }
  });

  const inputCls = 'h-8 px-2.5 rounded-lg bg-white/4 border border-stroke text-ink text-[12.5px] outline-none focus:border-stroke-focus';

  return (
    <div className="flex flex-col gap-5 p-5 overflow-y-auto">
      {err && <div className="px-3 py-2 rounded-lg bg-danger/12 border border-danger/25 text-danger text-[12px]">{err}</div>}

      {}
      <div className="flex flex-col gap-3">
        <h3 className="text-[14px] font-bold text-ink">{t('admin.codes.creatorTitle')} <span className="text-ink-dim font-normal text-[12px]">{t('admin.codes.creatorSubtitle')}</span></h3>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.code')}</span><input className={inputCls} value={ccCode} onChange={e => setCcCode(e.target.value.toUpperCase())} placeholder={t('admin.codes.codePlaceholder')} /></div>
          <div className="flex flex-col gap-1"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.creatorUser')}</span><input className={inputCls} value={ccUser} onChange={e => setCcUser(e.target.value)} placeholder={t('admin.codes.creatorUserPlaceholder')} /></div>
          <div className="flex flex-col gap-1 w-24"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.discountPct')}</span><input className={inputCls} type="number" value={ccDiscount} onChange={e => setCcDiscount(e.target.value)} /></div>
          <div className="flex flex-col gap-1 w-24"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.commissionPct')}</span><input className={inputCls} type="number" value={ccCommission} onChange={e => setCcCommission(e.target.value)} /></div>
          <button className="ap-btn ap-btn--purple h-8" onClick={handleCreateCreator} disabled={busy || !ccCode.trim() || !ccUser.trim()}>{t('admin.common.create')}</button>
        </div>
        <div className="flex flex-col gap-1.5">
          {creatorCodes.length === 0 && <span className="text-[12px] text-ink-dim">{t('admin.codes.noCreatorCodes')}</span>}
          {creatorCodes.map(c => (
            <div key={c.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/3 border border-stroke text-[12.5px]">
              <span className="font-mono font-bold text-ink">{c.code}</span>
              <span className="text-ink-mid">@{c.creator_username}</span>
              <span className="text-online">{t('admin.codes.discountLabel', { n: c.discount_pct })}</span>
              <span className="text-amber-400">{t('admin.codes.commissionLabel', { n: c.commission_pct })}</span>
              <button className="ap-btn ap-btn--sm ap-btn--danger ml-auto" onClick={() => delCreator(c.id)}>{t('admin.common.delete')}</button>
            </div>
          ))}
        </div>
      </div>

      {}
      <div className="flex flex-col gap-3">
        <h3 className="text-[14px] font-bold text-ink">{t('admin.codes.giftTitle')} <span className="text-ink-dim font-normal text-[12px]">{t('admin.codes.giftSubtitle')}</span></h3>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.giftCodePlaceholder')}</span><input className={inputCls} value={gcCode} onChange={e => setGcCode(e.target.value.toUpperCase())} placeholder={t('admin.codes.giftCodeAuto')} /></div>
          <div className="flex flex-col gap-1 w-28"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.suncoin')}</span><input className={inputCls} type="number" value={gcSuncoins} onChange={e => setGcSuncoins(e.target.value)} /></div>
          <div className="flex flex-col gap-1 w-24"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.plusDays')}</span><input className={inputCls} type="number" value={gcPlusDays} onChange={e => setGcPlusDays(e.target.value)} /></div>
          <div className="flex flex-col gap-1"><span className="text-[10.5px] text-ink-dim">{t('admin.codes.cosmeticSlugs')}</span><input className={inputCls} value={gcCosmetics} onChange={e => setGcCosmetics(e.target.value)} placeholder={t('admin.codes.cosmeticSlugsPlaceholder')} /></div>
          <button className="ap-btn ap-btn--purple h-8" onClick={handleCreateGift} disabled={busy}>{t('admin.common.create')}</button>
        </div>
        <div className="flex flex-col gap-1.5">
          {giftCodes.length === 0 && <span className="text-[12px] text-ink-dim">{t('admin.codes.noGiftCodes')}</span>}
          {giftCodes.map(g => (
            <div key={g.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/3 border border-stroke text-[12.5px]">
              <span className="font-mono font-bold text-ink">{g.code}</span>
              {g.suncoin_amount > 0 && <span className="text-amber-400">{g.suncoin_amount} SC</span>}
              {g.plus_days > 0 && <span className="text-purple-400">{t('admin.codes.plusDaysShort', { n: g.plus_days })}</span>}
              {g.cosmetic_slugs && <span className="text-online">{g.cosmetic_slugs}</span>}
              <span className={`ml-auto text-[11px] ${g.is_redeemed ? 'text-ink-dim' : 'text-online'}`}>{g.is_redeemed ? t('admin.codes.redeemed') : t('admin.codes.active')}</span>
              <button className="ap-btn ap-btn--sm ap-btn--danger" onClick={() => delGift(g.id)}>{t('admin.common.delete')}</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdminPanel() {
  const t = useT();
  const { user } = useAuth();
  const { adminPanelOpen, closeAdminPanel } = useUI();
  const [tab, setTab] = useState('users');
  const [badgeDefs, setBadgeDefs] = useState([]);

  const [confirmState, setConfirmState] = useState(null);

  const askConfirm = (title, message, onConfirm) => {
    setConfirmState({ title, message, onConfirm });
  };

  const loadBadgeDefs = useCallback(async () => {
    try {
      const defs = await adminApi.getBadgeDefs();
      setBadgeDefs(defs || []);
    } catch {}
  }, []);

  useEffect(() => {
    if (adminPanelOpen && user?.role === 'admin') loadBadgeDefs();
  }, [adminPanelOpen, user?.role, loadBadgeDefs]);

  if (!adminPanelOpen || user?.role !== 'admin') return null;

  return (
    <motion.div
      className="fixed inset-0 z-[600] bg-canvas flex flex-col overflow-hidden text-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-stroke flex-shrink-0 bg-surface">
        <div className="flex items-center gap-2 text-ink">
          <IconShield size={16} className="text-amber-500" />
          <span className="text-[14px] font-bold text-ink tracking-tight font-display">{t('admin.root.title')}</span>
        </div>
        <button className="w-7.5 h-7.5 rounded-md border border-stroke bg-hover text-ink-dim cursor-pointer flex items-center justify-center transition-all hover:bg-danger/15 hover:text-danger hover:border-danger/30" onClick={closeAdminPanel}>
          <IconX size={15} />
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {}
        <div className="w-[220px] flex-shrink-0 border-r border-stroke bg-surface flex flex-col justify-between p-3 select-none">
          <div className="flex flex-col gap-3.5">
            {}
            <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white/3 border border-stroke/50">
              <Avatar src={user?.avatar_url} username={user?.username} size={32} />
              <div className="flex-1 min-w-0 flex flex-col">
                <span className="text-[12.5px] font-bold text-ink truncate">{user?.display_name || user?.username}</span>
                <span className="text-[10px] font-semibold text-amber-500 uppercase tracking-wider">{t('admin.root.adminRole')}</span>
              </div>
            </div>
            
            {}
            <div className="flex flex-col gap-1">
              <button 
                className={`flex items-center gap-2.5 w-full px-3 py-2 border-none rounded-lg text-[13px] font-semibold text-left cursor-pointer transition-all ${tab === 'users' ? 'bg-frost-soft text-ink border-stroke-focus' : 'bg-transparent text-ink-dim hover:bg-hover hover:text-ink-mid'}`} 
                onClick={() => setTab('users')}
              >
                <IconUsers size={15} className={tab === 'users' ? 'text-amber-500' : ''} />
                <span>{t('admin.root.navUsers')}</span>
              </button>
              
              <button 
                className={`flex items-center gap-2.5 w-full px-3 py-2 border-none rounded-lg text-[13px] font-semibold text-left cursor-pointer transition-all ${tab === 'cosmetics' ? 'bg-frost-soft text-ink border-stroke-focus' : 'bg-transparent text-ink-dim hover:bg-hover hover:text-ink-mid'}`} 
                onClick={() => setTab('cosmetics')}
              >
                <IconCosmetics size={15} className={tab === 'cosmetics' ? 'text-amber-500' : ''} />
                <span>{t('admin.root.navCosmetics')}</span>
              </button>
              
              <button 
                className={`flex items-center gap-2.5 w-full px-3 py-2 border-none rounded-lg text-[13px] font-semibold text-left cursor-pointer transition-all ${tab === 'badges' ? 'bg-frost-soft text-ink border-stroke-focus' : 'bg-transparent text-ink-dim hover:bg-hover hover:text-ink-mid'}`} 
                onClick={() => setTab('badges')}
              >
                <IconBadge size={15} className={tab === 'badges' ? 'text-amber-500' : ''} />
                <span>{t('admin.root.navBadges')}</span>
              </button>
              
              <button 
                className={`flex items-center gap-2.5 w-full px-3 py-2 border-none rounded-lg text-[13px] font-semibold text-left cursor-pointer transition-all ${tab === 'betaKeys' ? 'bg-frost-soft text-ink border-stroke-focus' : 'bg-transparent text-ink-dim hover:bg-hover hover:text-ink-mid'}`} 
                onClick={() => setTab('betaKeys')}
              >
                <IconKey size={15} className={tab === 'betaKeys' ? 'text-amber-500' : ''} />
                <span>{t('admin.root.navBetaKeys')}</span>
              </button>

              <button
                className={`flex items-center gap-2.5 w-full px-3 py-2 border-none rounded-lg text-[13px] font-semibold text-left cursor-pointer transition-all ${tab === 'codes' ? 'bg-frost-soft text-ink border-stroke-focus' : 'bg-transparent text-ink-dim hover:bg-hover hover:text-ink-mid'}`}
                onClick={() => setTab('codes')}
              >
                <IconKey size={15} className={tab === 'codes' ? 'text-amber-500' : ''} />
                <span>{t('admin.root.navCodes')}</span>
              </button>
            </div>
          </div>
          
          {}
          <div className="flex flex-col gap-1 p-2 rounded-lg bg-white/2 border border-stroke/30">
            <div className="flex items-center gap-1.5 text-[11px] text-ink-dim">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span>{t('admin.root.apiStatus')}</span>
            </div>
            <div className="text-[10.5px] text-ink-dim font-mono">v{user?.client_version || '2.5.4'}</div>
          </div>
        </div>

        {}
        <div className="flex-1 overflow-hidden flex flex-col bg-canvas">
          {tab === 'users' && <UsersTab badgeDefs={badgeDefs} askConfirm={askConfirm} />}
          {tab === 'badges' && <BadgesTab badgeDefs={badgeDefs} onRefresh={loadBadgeDefs} askConfirm={askConfirm} />}
          {tab === 'cosmetics' && <CosmeticsTab askConfirm={askConfirm} />}
          {tab === 'betaKeys' && <BetaKeysTab askConfirm={askConfirm} />}
          {tab === 'codes' && <CodesTab askConfirm={askConfirm} />}
        </div>
      </div>

      {}
      <AnimatePresence>
        {confirmState && (
          <ConfirmModal
            title={confirmState.title}
            message={confirmState.message}
            onConfirm={() => {
              confirmState.onConfirm();
              setConfirmState(null);
            }}
            onCancel={() => setConfirmState(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
