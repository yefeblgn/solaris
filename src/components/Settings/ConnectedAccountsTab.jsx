import { useState } from 'react';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import * as authApi from '../../lib/api/auth';
import * as usersApi from '../../lib/api/users';
import { setTokens, api } from '../../lib/api/client';
import { useT } from '../../i18n';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const PROVIDERS = [
  {
    id: 'discord',
    label: 'Discord',
    canUnlink: false,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.076-.152.002-.332-.162-.391a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/>
      </svg>
    ),
  },
  {
    id: 'microsoft',
    label: 'Microsoft',
    canUnlink: true,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M11.4 2H2v9.4h9.4V2zm1.2 0v9.4H22V2h-9.4zm-1.2 10.6H2V22h9.4v-9.4zm1.2 0V22H22v-9.4h-9.4z"/>
      </svg>
    ),
  },
  {
    id: 'google',
    label: 'Google',
    canUnlink: true,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
      </svg>
    ),
  },
];

function providerLinked(user, providerId) {
  if (!user) return false;
  if (providerId === 'discord') {
    return user.discord_id && !user.discord_id.startsWith('microsoft:') && !user.discord_id.startsWith('google:') && !user.discord_id.startsWith('email:');
  }
  if (providerId === 'microsoft') return Boolean(user.microsoft_linked);
  if (providerId === 'google') return Boolean(user.google_linked);
  return false;
}

export default function ConnectedAccountsTab() {
  const t = useT();
  const { user, refreshMe } = useAuth();
  const addToast = useUI((s) => s.addToast);
  const [linking, setLinking] = useState(null);
  const [unlinkConfirm, setUnlinkConfirm] = useState(null); 
  const [conflictModal, setConflictModal] = useState(false);

  const handleLink = async (providerId) => {
    setLinking(providerId);
    try {
      if (providerId === 'microsoft') {
        
        const result = await window.electronAPI.auth.linkMinecraft();
        if (!result?.success) {
          if (result?.error !== 'CANCELLED') {
            const MSG = {
              NO_MC_LICENSE: t('settings.connectedAccountsTab.noMcLicense'),
              NO_XBOX: t('settings.connectedAccountsTab.noXbox'),
            };
            addToast({ type: 'error', message: MSG[result?.error] || result?.message || t('settings.connectedAccountsTab.linkFailed') });
          }
          return;
        }
        const me = await api.post('/minecraft/link', {
          ms_refresh_token: result.msRefreshToken,
          mc_access_token:  result.mcAccessToken,
        }).then((r) => r.data);
        await refreshMe();
        addToast({ type: 'success', message: t('settings.connectedAccountsTab.mcLinked', { name: me.minecraft_username }) });
        return;
      }

      const result = await window.electronAPI.auth.getCode(providerId);
      if (!result?.success) {
        if (result?.error !== 'CANCELLED') {
          addToast({ type: 'error', message: result?.message || t('settings.connectedAccountsTab.linkFailed') });
        }
        return;
      }
      const { access, refresh } = await authApi.oauthExchange({
        provider: providerId,
        code: result.code,
        redirectUri: result.redirectUri,
        codeVerifier: result.codeVerifier,
        device: 'desktop',
        linkToCurrent: true,
      });
      await setTokens(access, refresh);
      await refreshMe();
      addToast({ type: 'success', message: t('settings.connectedAccountsTab.providerLinkedToast', { provider: cap(providerId) }) });
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (detail === 'provider_account_belongs_to_other_user') {
        setConflictModal(true);
      } else {
        addToast({ type: 'error', message: t('settings.connectedAccountsTab.linkFailedGeneric') });
      }
    } finally {
      setLinking(null);
    }
  };

  const handleUnlink = async (providerId) => {
    setUnlinkConfirm(null);
    setLinking(providerId);
    try {
      if (providerId === 'microsoft') {
        await usersApi.unlinkMicrosoft();
      } else if (providerId === 'google') {
        await usersApi.unlinkGoogle();
      }
      await refreshMe();
      addToast({ type: 'success', message: t('settings.connectedAccountsTab.providerUnlinkedToast', { provider: cap(providerId) }) });
    } catch {
      addToast({ type: 'error', message: t('settings.connectedAccountsTab.unlinkFailed') });
    } finally {
      setLinking(null);
    }
  };

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <div className="flex flex-col gap-2">
        <div className="text-[10px] font-bold tracking-[0.08em] uppercase text-ink-dim mb-1">{t('settings.tabs.connectedAccounts')}</div>
        <div className="flex flex-col border border-stroke rounded-lg overflow-hidden bg-canvas/30">
          {PROVIDERS.map((p) => {
            const linked = providerLinked(user, p.id);
            const isMsWithPremium = p.id === 'microsoft' && user?.is_premium;
            const isLinking = linking === p.id;

            return (
              <div key={p.id} className="flex items-center gap-3 p-3 border-b border-stroke last:border-b-0 hover:bg-white/[0.01] transition-colors">
                <div className="w-8 h-8 flex items-center justify-center rounded-md bg-elevated shrink-0 text-ink-mid">{p.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                    {p.label}
                    {isMsWithPremium && (
                      <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-500 to-amber-600 text-black">Premium</span>
                    )}
                  </div>
                  {linked && isMsWithPremium && (
                    <div className="text-[11.5px] text-ink-mid mt-0.5 truncate">
                      {t('settings.connectedAccountsTab.premiumLine', { name: user.minecraft_username })}
                    </div>
                  )}
                  {linked && !isMsWithPremium && p.id === 'microsoft' && (
                    <div className="text-[11.5px] text-ink-mid mt-0.5 truncate">{t('settings.connectedAccountsTab.linkedNoLicense')}</div>
                  )}
                  {linked && p.id !== 'microsoft' && (
                    <div className="text-[11.5px] text-ink-mid mt-0.5 truncate">
                      {p.id === 'discord' ? (user.display_name || user.username) : t('settings.connectedAccountsTab.linked')} {t('settings.connectedAccountsTab.linkedDot')}
                    </div>
                  )}
                  {!linked && <div className="text-[11.5px] text-ink-faint mt-0.5 truncate">{t('settings.connectedAccountsTab.notLinked')}</div>}
                </div>
                <div className="shrink-0">
                  {linked ? (
                    p.canUnlink ? (
                      <button
                        className="flex items-center gap-1.5 h-8 px-3.5 bg-canvas border border-stroke rounded-md text-[12px] font-semibold text-danger border-danger/20 hover:bg-danger/10 cursor-pointer transition-colors disabled:opacity-50"
                        onClick={() => setUnlinkConfirm(p.id)}
                        disabled={isLinking}
                      >
                        {isLinking ? <span className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : t('settings.connectedAccountsTab.unlink')}
                      </button>
                    ) : (
                      <button className="flex items-center gap-1.5 h-8 px-3.5 bg-transparent border border-transparent rounded-md text-[12px] font-semibold text-ink-dim cursor-not-allowed" disabled title={t('settings.connectedAccountsTab.cannotUnlinkTitle')}>
                        {t('settings.connectedAccountsTab.cannotUnlink')}
                      </button>
                    )
                  ) : (
                    <button
                      className="flex items-center gap-1.5 h-8 px-3.5 bg-canvas border border-stroke rounded-md text-[12px] font-semibold text-ink-mid cursor-pointer transition-colors hover:bg-hover hover:text-ink disabled:opacity-50"
                      onClick={() => handleLink(p.id)}
                      disabled={isLinking}
                    >
                      {isLinking ? '...' : t('settings.connectedAccountsTab.link')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {}
      {unlinkConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[400] flex items-center justify-center" onClick={() => setUnlinkConfirm(null)}>
          <div className="bg-elevated border border-stroke-strong rounded-[14px] p-6 max-w-[340px] w-[90%] flex flex-col gap-3.5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[15px] font-bold text-ink m-0">{t('settings.connectedAccountsTab.unlinkTitle')}</h3>
            <p className="text-[12.5px] text-ink-mid leading-relaxed m-0">
              {unlinkConfirm === 'microsoft'
                ? t('settings.connectedAccountsTab.msUnlinkMsg')
                : t('settings.connectedAccountsTab.genericUnlinkMsg', { provider: cap(unlinkConfirm) })}
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button className="flex items-center gap-1.5 h-8 px-3.5 bg-canvas border border-stroke rounded-md text-[12px] font-semibold text-danger border-danger/20 hover:bg-danger/10 cursor-pointer transition-colors" onClick={() => handleUnlink(unlinkConfirm)}>
                {t('settings.connectedAccountsTab.unlink')}
              </button>
              <button className="flex items-center gap-1.5 h-8 px-3.5 bg-transparent border border-stroke rounded-md text-[12px] font-semibold text-ink-dim hover:bg-hover hover:text-ink cursor-pointer transition-colors" onClick={() => setUnlinkConfirm(null)}>
                {t('settings.connectedAccountsTab.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {conflictModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[400] flex items-center justify-center" onClick={() => setConflictModal(false)}>
          <div className="bg-elevated border border-stroke-strong rounded-[14px] p-6 max-w-[340px] w-[90%] flex flex-col gap-3.5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[15px] font-bold text-ink m-0">{t('settings.connectedAccountsTab.conflictTitle')}</h3>
            <p className="text-[12.5px] text-ink-mid leading-relaxed m-0">
              {t('settings.connectedAccountsTab.conflictBody')}
            </p>
            <button className="flex items-center gap-1.5 h-8 px-3.5 bg-transparent border border-stroke rounded-md text-[12px] font-semibold text-ink-dim hover:bg-hover hover:text-ink cursor-pointer transition-colors w-full justify-center" onClick={() => setConflictModal(false)}>{t('settings.connectedAccountsTab.close')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
