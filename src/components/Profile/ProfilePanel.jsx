import { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Avatar from '../common/Avatar';
import StatusPill from '../common/StatusPill';
import LastSeen from '../common/LastSeen';
import BadgeList from '../common/BadgeList';
import { useUI } from '../../store/useUI';
import { usePresence } from '../../store/usePresence';
import { useAuth } from '../../store/useAuth';
import { useGameProfiles } from '../../store/useGameProfiles';
import { useVoiceCall } from '../../store/useVoiceCall';
import { useFavorites } from '../../store/useFavorites';
import { voiceCallManager } from '../../lib/webrtc/voiceCallManager';
import { send } from '../../lib/ws/socket';
import { frameStyle, backgroundStyle, colorpackAccents } from '../../lib/profileCosmetics';
import * as usersApi from '../../lib/api/users';
import * as friendsApi from '../../lib/api/friends';
import { useT } from '../../i18n';

const PRESENCE_RING_CLASSES = {
  online:   'bg-online shadow-online/40 shadow-sm',
  in_game:  'bg-ingame shadow-ingame/40 shadow-sm',
  idle:     'bg-idle shadow-idle/40 shadow-sm',
  dnd:      'bg-dnd shadow-dnd/40 shadow-sm',
  invisible:'#6b7280',
  offline:  'bg-offline',
};

export default function ProfilePanel() {
  const t = useT();
  const { profilePanelUserId, hideProfile, openChatPane, openConfirm, gameRunning } = useUI();
  const { presenceByUser } = usePresence();
  const friends = usePresence((s) => s.friends);
  const incomingRequests = usePresence((s) => s.incomingRequests);
  const outgoingRequests = usePresence((s) => s.outgoingRequests);
  const { user: me } = useAuth();
  const recentServers = useGameProfiles((s) => s.recentServers);
  const hydrateProfiles = useGameProfiles((s) => s.hydrate);
  const callState = useVoiceCall((s) => s.callState);
  const favoriteItems = useFavorites((s) => s.list());
  const hydrateFavs = useFavorites((s) => s.hydrate);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { hydrateProfiles(); hydrateFavs(); }, [hydrateProfiles, hydrateFavs]);

  useEffect(() => {
    if (!profilePanelUserId) { setProfile(null); return; }
    setLoading(true);
    usersApi.getUser(profilePanelUserId)
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [profilePanelUserId]);

  const presence = profilePanelUserId ? presenceByUser[profilePanelUserId] : null;
  const state = presence?.state || profile?.presence?.state || 'offline';
  const isMe = me?.id === profilePanelUserId;

  const isBanned = Boolean(profile?.is_banned);

  const isPlus = useMemo(() => {
    if (!profile?.plus_expires_at) return false;
    return new Date(profile.plus_expires_at) > new Date();
  }, [profile?.plus_expires_at]);

  const friendshipState = useMemo(() => {
    if (!profile?.id || isMe) return 'self';
    if (friends.some((f) => f.id === profile.id)) return 'friend';
    if (outgoingRequests.some((r) => r.receiver?.id === profile.id)) return 'pending_out';
    if (incomingRequests.some((r) => r.sender?.id === profile.id)) return 'pending_in';
    return 'none';
  }, [profile?.id, isMe, friends, outgoingRequests, incomingRequests]);

  const handleMessage = () => { if (profile?.id) openChatPane(profile.id); hideProfile(); };

  const handleCall = async () => {
    if (!profile?.id || callState !== 'idle') return;
    try {
      const offer = await voiceCallManager.startCall(profile.id);
      send({ type: 'call.initiate', payload: { target_id: profile.id, offer } });
      useVoiceCall.setState({ callState: 'calling', peerUser: profile });
      hideProfile();
    } catch (err) {
      console.error('[VoiceCall] startCall error', err);
      voiceCallManager.cleanup();
    }
  };

  const canCall =
    !isMe &&
    !gameRunning &&
    friendshipState === 'friend' &&
    (state === 'online' || state === 'in_game' || state === 'idle') &&
    callState === 'idle';

  const handleAddFriend = async () => {
    if (!profile?.id) return;
    try {
      await friendsApi.sendFriendRequest(profile.id);
      usePresence.getState().loadRequests();
    } catch {}
  };

  const handleRemoveFriend = async () => {
    if (!profile?.id) return;
    try {
      await friendsApi.unfriend(profile.id);
      usePresence.getState().loadFriends();
      usePresence.getState().loadRequests();
    } catch {}
  };

  const handleAcceptRequest = async () => {
    const req = incomingRequests.find((r) => r.sender?.id === profile?.id);
    if (!req) return;
    try {
      await friendsApi.acceptFriendRequest(req.id);
      usePresence.getState().loadFriends();
      usePresence.getState().loadRequests();
    } catch {}
  };

  const confirmAddFriend = () => openConfirm({
    title: t('profile.confirmAddTitle'),
    message: t('profile.confirmAddMsg', { user: profile?.username || profile?.display_name }),
    confirmLabel: t('profile.send'),
    onConfirm: handleAddFriend,
  });

  const confirmRemoveFriend = () => openConfirm({
    title: t('profile.confirmRemoveTitle'),
    message: t('profile.confirmRemoveMsg', { user: profile?.username || profile?.display_name }),
    confirmLabel: t('profile.remove'),
    variant: 'danger',
    onConfirm: handleRemoveFriend,
  });

  const topFavs = useMemo(() => favoriteItems.slice(0, 4), [favoriteItems]);
  const hasBadges = profile?.badges?.length > 0;

  const pc = profile?.profile_cosmetics || {};
  const pcFrame = pc.frame || null;
  const pcBackground = pc.background || null;
  const pcColorpack = pc.colorpack || null;
  const pcAccents = pcColorpack ? colorpackAccents(pcColorpack.style) : null;
  const frameGlow = pcFrame?.style?.glow || '#ff7a2b';

  return (
    <AnimatePresence>
      {profilePanelUserId && (
        <>
          <motion.div
            className="fixed inset-0 z-[499] bg-black/45 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={hideProfile}
          />

          <motion.div
            className="fixed top-0 right-0 w-[310px] h-full z-[501] flex flex-col bg-surface border-l border-stroke overflow-hidden"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            {}
            <button className="absolute top-2.5 right-2.5 w-7 h-7 bg-black/55 border border-white/15 rounded-full text-ink-mid hover:bg-danger/30 hover:border-danger/40 hover:text-white flex items-center justify-center cursor-pointer transition-all z-20 shrink-0" onClick={hideProfile} aria-label={t('common.close')}>
              <svg width="12" height="12" viewBox="0 0 12 12">
                <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </button>

            {}
            <div className="relative w-full h-[130px] shrink-0 overflow-hidden">
              {profile?.banner_url
                ? <img src={profile.banner_url} alt="" className="w-full h-full object-cover block" />
                : pcBackground
                  ? <div className="w-full h-full" style={backgroundStyle(pcBackground.style)} />
                  : <div className="w-full h-full bg-gradient-to-br from-white/10 to-white/2" />
              }
              <div className="absolute bottom-0 left-0 right-0 h-[60px] bg-gradient-to-b from-transparent to-surface pointer-events-none" />
            </div>

            {}
            <div className="relative px-4 pb-3.5 -mt-[38px] flex items-end gap-3 shrink-0">
              <div
                className="relative shrink-0 z-10"
                style={pcFrame ? { ...frameStyle(pcFrame.style), borderRadius: 20 } : undefined}
              >
                <Avatar
                  src={profile?.avatar_url || profile?.avatar}
                  username={profile?.username}
                  alt={profile?.display_name || profile?.username || ''}
                  size={66}
                  className="border-[3.5px] border-surface shadow-2xl"
                />
                <span className={`absolute bottom-0.5 right-0.5 w-4.5 h-4.5 rounded-full border-3 border-surface z-20 ${PRESENCE_RING_CLASSES[state] || PRESENCE_RING_CLASSES.offline}`} />
              </div>

              <div className="pb-1 min-w-0 flex-1 z-10">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className="text-[15.5px] font-bold text-ink truncate"
                    style={pcAccents ? { color: pcAccents.accent } : undefined}
                  >
                    {profile?.display_name || profile?.username || '—'}
                  </span>
                  {pcFrame?.style?.level && (
                    <span
                      className="inline-flex items-center text-[10px] font-bold rounded-full px-1.5 py-0.5 tracking-wider whitespace-nowrap border"
                      style={{ color: frameGlow, borderColor: frameGlow, background: 'rgba(0,0,0,0.35)' }}
                      title={pcFrame.name}
                    >
                      SV {pcFrame.style.level}
                    </span>
                  )}
                  {isPlus && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber bg-amber/10 border border-amber/25 rounded-full px-1.5 py-0.5 tracking-wider whitespace-nowrap">✦ Plus</span>
                  )}
                  {isBanned && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-danger bg-danger/10 border border-danger/25 rounded-full px-1.5 py-0.5 tracking-wider whitespace-nowrap">{t('profile.banned')}</span>
                  )}
                </div>
                {profile?.username && (
                  <span className="block text-[12px] text-ink-faint truncate mt-0.5">@{profile.username}</span>
                )}
              </div>
            </div>

            <div
              className="h-px bg-stroke mx-4 mb-2.5 shrink-0"
              style={pcAccents ? { background: `linear-gradient(90deg, ${pcAccents.accent}, ${pcAccents.accent2}, transparent)` } : undefined}
            />

            {loading ? (
              <div className="flex items-center justify-center flex-1"><div className="w-7 h-7 rounded-full border-2 border-white/10 border-t-frost animate-spin" /></div>
            ) : (
              <>
                <div className="px-3.5 pt-1.5 pb-1 flex flex-col gap-1.5 overflow-y-auto flex-1">

                  {}
                  {hasBadges && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 px-3 flex flex-col gap-1.5">
                      <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.badges')}</span>
                      <BadgeList badges={profile.badges} size={26} />
                    </div>
                  )}

                  {}
                  <div className="grid grid-cols-2 gap-2 shrink-0">
                    <div className="bg-white/3 border border-stroke rounded-xl p-2.5 px-3 flex flex-col gap-1">
                      <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.level')}</span>
                      <span className="text-[16px] font-extrabold text-frost mt-0.5">{profile?.level ?? 1}</span>
                      <span className="text-[10px] text-ink-faint">{profile?.total_lp ?? 0} LP</span>
                    </div>
                    <div className="bg-white/3 border border-stroke rounded-xl p-2.5 px-3 flex flex-col gap-1">
                      <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.quests')}</span>
                      <span className="text-[16px] font-extrabold text-frost mt-0.5">{profile?.completed_quests_count ?? 0}</span>
                      <span className="text-[10px] text-ink-faint">{t('profile.completed')}</span>
                    </div>
                  </div>

                  {}
                  <div className="bg-white/3 border border-stroke rounded-xl p-2.5 px-3 flex flex-col gap-1.5">
                    <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.status')}</span>
                    <div className="flex items-center gap-2">
                      <StatusPill state={state} />
                      {state === 'offline' && (
                        <LastSeen at={presence?.updated_at || profile?.last_seen_at} />
                      )}
                    </div>
                    {state === 'in_game' && (
                      <div className="flex flex-wrap gap-1.5 mt-0.5">
                        {presence?.mc_version && (
                          <span className="text-[11.5px] text-ink font-semibold">
                            {presence.mc_version.startsWith('Solaris Client')
                              ? presence.mc_version
                              : `Minecraft ${presence.mc_version}`}
                          </span>
                        )}
                        {presence?.server && (
                          <span className="text-[11.5px] text-ink-dim">{presence.server}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {}
                  {profile?.status_message && (
                    <div className="bg-white/3 border border-stroke rounded-xl p-2.5 px-3 flex flex-col gap-1.5">
                      <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.statusMsg')}</span>
                      <span className="text-[12px] text-ink-mid italic leading-relaxed">"{profile.status_message}"</span>
                    </div>
                  )}

                  {}
                  {profile?.created_at && (
                    <div className="bg-white/3 border border-stroke rounded-xl p-2.5 px-3 flex flex-col gap-1.5">
                      <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.memberSince')}</span>
                      <span className="text-[12px] text-ink-mid">
                        <LastSeen at={profile.created_at} />
                      </span>
                    </div>
                  )}

                  {}
                  {isMe && topFavs.length > 0 && (
                    <div className="bg-white/3 border border-stroke rounded-xl p-2.5 px-3 flex flex-col gap-1.5">
                      <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.favMods')}</span>
                      <div className="flex flex-col gap-1.25 mt-0.5">
                        {topFavs.map(fav => (
                          <div key={fav.id} className="flex items-center gap-2 p-1.5 px-2 bg-white/5 border border-stroke rounded-lg">
                            {fav.iconUrl && (
                              <img src={fav.iconUrl} alt="" className="w-5 h-5 rounded object-cover shrink-0" />
                            )}
                            <span className="text-[12px] font-medium text-ink-mid truncate">{fav.title || fav.slug || fav.id}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {}
                  {isMe && recentServers.length > 0 && (
                    <div className="bg-white/3 border border-stroke rounded-xl p-2.5 px-3 flex flex-col gap-1.5">
                      <span className="text-[9.5px] font-bold tracking-widest uppercase text-ink-faint">{t('profile.recentServers')}</span>
                      <div className="flex flex-col gap-1.25 mt-0.5">
                        {recentServers.slice(0, 5).map((s) => (
                          <div key={`${s.host}:${s.port}`} className="flex items-center gap-1.5 p-2 px-2.5 bg-white/2 border border-stroke rounded-lg text-[12px] text-ink-dim transition-all hover:bg-white/5 hover:border-stroke-focus">
                            <span className="font-mono text-[11.5px] text-ink font-semibold">{s.host}</span>
                            {s.port && s.port !== 25565 && (
                              <span className="text-ink-faint text-[11px]">:{s.port}</span>
                            )}
                            <LastSeen at={s.lastUsed} className="ml-auto text-[10.5px] text-ink-faint" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {}
                {!isMe && (
                  <div className="flex flex-col gap-2 p-3 px-4 pb-5 shrink-0">
                    {isBanned && (
                      <div className="flex items-center gap-1.5 p-2.5 px-3 bg-danger/5 border border-danger/15 rounded-lg text-[12px] text-danger/80 leading-relaxed">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                        </svg>
                        {t('profile.bannedInteraction')}
                      </div>
                    )}

                    <button className="w-full h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-1.5 border-none cursor-pointer transition-all disabled:opacity-35 disabled:cursor-not-allowed bg-frost text-canvas hover:bg-white" onClick={handleMessage} disabled={isBanned}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                      </svg>
                      {t('profile.sendMessage')}
                    </button>

                    {canCall && !isBanned && (
                      <button className="w-full h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-1.5 border-none cursor-pointer transition-all disabled:opacity-35 disabled:cursor-not-allowed bg-online/10 border border-online/20 text-online hover:bg-online/20" onClick={handleCall}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.37 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.33 1.85.57 2.81.7A2 2 0 0122 16.92z"/>
                        </svg>
                        {t('profile.voiceCall')}
                      </button>
                    )}

                    {friendshipState === 'none' && !isBanned && (
                      <button className="w-full h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-1.5 border border-stroke bg-white/5 text-ink-mid hover:bg-white/10 hover:text-ink" onClick={confirmAddFriend}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                          <line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>
                        </svg>
                        {t('profile.addFriend')}
                      </button>
                    )}

                    {friendshipState === 'pending_out' && (
                      <button className="w-full h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-1.5 border border-stroke bg-white/5 text-ink-mid opacity-50 cursor-not-allowed" disabled>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        {t('profile.requestSent')}
                      </button>
                    )}

                    {friendshipState === 'pending_in' && !isBanned && (
                      <button className="w-full h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-1.5 border border-stroke bg-white/5 text-ink-mid bg-online/15 border-online/30 text-online hover:bg-online/25" onClick={handleAcceptRequest}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        {t('profile.acceptRequest')}
                      </button>
                    )}

                    {friendshipState === 'friend' && (
                      <button className="w-full h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-1.5 border border-stroke bg-white/5 text-ink-mid bg-danger/10 border-danger/20 text-danger hover:bg-danger/20" onClick={confirmRemoveFriend}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                          <line x1="22" y1="11" x2="16" y2="11"/>
                        </svg>
                        {t('profile.removeFriend')}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
