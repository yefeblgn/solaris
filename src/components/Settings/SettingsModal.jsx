import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Gamepad2, Settings, User, Folder, Bell, MessageSquare, Shield, Puzzle, Headphones, Link, Rocket } from '../../icons/index';
import { useSolarisSettings } from '../../store/useSolarisSettings';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import { useAccessibility } from '../../store/useAccessibility';
import { useGameProfiles } from '../../store/useGameProfiles';
import { useAudioSettings } from '../../store/useAudioSettings';
import * as modsApi from '../../lib/api/mods';
import { applyAudioSettingsLive } from '../../lib/webrtc/voiceCallManager';
import * as usersApi from '../../lib/api/users';
import * as walletApi from '../../lib/api/wallet';
import GameSettingsPanel from '../GameSettingsPanel';
import ImportModal from '../ImportModal';
import Avatar from '../common/Avatar';
import ConnectedAccountsTab from './ConnectedAccountsTab';
import LanguagePicker from '../common/LanguagePicker';
import { useT, useLang } from '../../i18n';

function Toggle({ checked, onChange }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      className={`w-9 h-5 rounded-full relative transition-colors duration-200 cursor-pointer ${checked ? 'bg-ink' : 'bg-white/10 border border-stroke-strong'}`}
      onClick={() => onChange(!checked)}
    >
      <span className={`w-3 h-3 rounded-full absolute top-[3px] transition-all duration-200 ${checked ? 'bg-canvas left-[19px]' : 'bg-ink-mid left-[3px]'}`} />
    </button>
  );
}

function Select({ value, options, onChange, style }) {
  return (
    <select
      className="h-8.5 px-3 pr-8 bg-elevated border border-stroke rounded-md text-[12.5px] text-ink outline-none appearance-none cursor-pointer transition-colors focus:border-stroke-focus min-w-[140px] bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22rgba(250,250,250,0.5)%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E')] bg-no-repeat bg-[right_10px_center] bg-[length:12px]"
      style={style}
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      {options.map(o => (
        <option key={typeof o === 'string' ? o : o.value} value={typeof o === 'string' ? o : o.value} className="bg-elevated text-ink">
          {typeof o === 'string' ? o : o.label}
        </option>
      ))}
    </select>
  );
}

function Section({ title, children }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-[10px] font-bold tracking-[0.08em] uppercase text-ink-dim mb-1">{title}</h4>
      <div className="flex flex-col border border-stroke rounded-lg overflow-hidden bg-canvas/30">{children}</div>
    </div>
  );
}

function Row({ label, sub, control, column }) {
  return (
    <div className={`flex justify-between gap-4 p-3.5 border-b border-stroke last:border-b-0 ${column ? 'flex-col items-start' : 'items-center'}`}>
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        {sub && <span className="text-[11.5px] text-ink-dim">{sub}</span>}
      </div>
      <div className={`shrink-0 ${column ? 'w-full' : ''}`}>{control}</div>
    </div>
  );
}

function Flash({ msg }) {
  if (!msg) return null;
  return (
    <div className={`p-2.5 px-3.5 rounded-lg text-[12.5px] mb-3 border ${
      msg.type === 'ok'
        ? 'bg-online/10 text-online border-online/25'
        : 'bg-danger/10 text-danger border-danger/25'
    }`}>
      {msg.text}
    </div>
  );
}

function Slider({ value, min = 0, max = 100, step = 1, onChange, unit = '%' }) {
  return (
    <div className="flex items-center gap-2.5 min-w-[200px] w-full">
      <input
        type="range"
        className="flex-1 h-1 bg-white/10 rounded-full appearance-none outline-none cursor-pointer [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-ink [&::-webkit-slider-thumb]:shadow-[0_0_0_3px_rgba(255,255,255,0.15)] [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:active:cursor-grabbing [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:active:scale-115"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="text-[12px] font-semibold text-ink-mid min-w-[40px] text-right tabular-nums">{value}{unit}</span>
    </div>
  );
}

function AudioTab() {
  const t = useT();
  const {
    inputDevices, outputDevices, selectedInputId, selectedOutputId,
    inputVolume, outputVolume, noiseSuppression, echoCancellation, autoGainControl,
    setSelectedInput, setSelectedOutput, setInputVolume, setOutputVolume,
    setNoiseSuppression, setEchoCancellation, setAutoGainControl,
    loadDevices, save,
  } = useAudioSettings();

  const [saved, setSaved]     = useState(false);
  const [testing, setTesting] = useState(false);
  const loopbackRef           = useRef(null);

  useEffect(() => { loadDevices(); }, []);

  const deviceOpts = (list) => [
    { value: '', label: t('settings.systemDefault') },
    ...list.map((d) => ({ value: d.deviceId, label: d.label })),
  ];

  const handleInputVolume = (v) => {
    setInputVolume(v);
    applyAudioSettingsLive({ inputVolume: v });
  };

  const handleOutputVolume = (v) => {
    setOutputVolume(v);
    applyAudioSettingsLive({ outputVolume: v });
  };

  const handleInputDevice = (id) => {
    setSelectedInput(id);
    applyAudioSettingsLive({ selectedInputId: id });
  };

  const handleOutputDevice = (id) => {
    setSelectedOutput(id);
    applyAudioSettingsLive({ selectedOutputId: id });
  };

  const handleSave = async () => {
    await save();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const startLoopbackTest = async () => {
    if (testing) {
      if (loopbackRef.current) {
        loopbackRef.current.stop();
        loopbackRef.current = null;
      }
      setTesting(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: selectedInputId || undefined,
          noiseSuppression,
          echoCancellation,
          autoGainControl,
        },
      });
      const ctx    = new AudioContext();
      const src    = ctx.createMediaStreamSource(stream);
      const gain   = ctx.createGain();
      gain.gain.value = inputVolume / 100;
      const dest   = ctx.createMediaStreamDestination();
      src.connect(gain);
      gain.connect(dest);
      const audio  = new Audio();
      audio.srcObject = dest.stream;
      if (selectedOutputId && audio.setSinkId) {
        await audio.setSinkId(selectedOutputId).catch(() => {});
      }
      audio.volume = outputVolume / 100;
      audio.play().catch(() => {});

      loopbackRef.current = {
        stop: () => {
          stream.getTracks().forEach((t) => t.stop());
          ctx.close();
          audio.srcObject = null;
        },
      };
      setTesting(true);
    } catch (err) {
      console.error('[AudioTest]', err);
    }
  };

  useEffect(() => () => { loopbackRef.current?.stop(); }, []);

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Section title={t('settings.audio.inputSection')}>
        <Row
          label={t('settings.audio.inputDevice')}
          sub={t('settings.audio.inputDeviceSub')}
          control={
            <Select
              value={selectedInputId}
              options={deviceOpts(inputDevices)}
              onChange={handleInputDevice}
              style={{ minWidth: 200 }}
            />
          }
        />
        <Row
          label={t('settings.audio.inputGain')}
          sub={t('settings.audio.inputGainSub')}
          control={<Slider value={inputVolume} min={0} max={200} step={5} onChange={handleInputVolume} />}
        />
        <Row
          label={t('settings.audio.noiseSuppression')}
          sub={t('settings.audio.noiseSuppressionSub')}
          control={<Toggle checked={noiseSuppression} onChange={setNoiseSuppression} />}
        />
        <Row
          label={t('settings.audio.echoCancellation')}
          sub={t('settings.audio.echoCancellationSub')}
          control={<Toggle checked={echoCancellation} onChange={setEchoCancellation} />}
        />
        <Row
          label={t('settings.audio.autoGain')}
          sub={t('settings.audio.autoGainSub')}
          control={<Toggle checked={autoGainControl} onChange={setAutoGainControl} />}
        />
      </Section>

      <Section title={t('settings.audio.outputSection')}>
        <Row
          label={t('settings.audio.outputDevice')}
          sub={t('settings.audio.outputDeviceSub')}
          control={
            <Select
              value={selectedOutputId}
              options={deviceOpts(outputDevices)}
              onChange={handleOutputDevice}
              style={{ minWidth: 200 }}
            />
          }
        />
        <Row
          label={t('settings.audio.outputVolume')}
          sub={t('settings.audio.outputVolumeSub')}
          control={<Slider value={outputVolume} min={0} max={100} step={5} onChange={handleOutputVolume} />}
        />
      </Section>

      <Section title={t('settings.audio.test')}>
        <Row
          label={t('settings.audio.micTest')}
          sub={testing ? t('settings.audio.testingHint') : t('settings.audio.testHint')}
          control={
            <button
              className={`flex items-center gap-1.5 h-8 px-3.5 bg-canvas border rounded-md text-[12px] font-semibold cursor-pointer transition-colors ${testing ? 'border-danger/30 text-danger bg-danger/10 hover:bg-danger/20' : 'border-stroke text-ink-mid hover:bg-hover hover:text-ink'}`}
              onClick={startLoopbackTest}
            >
              {testing ? (
                <>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2"/>
                  </svg>
                  {t('settings.audio.stop')}
                </>
              ) : (
                <>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="5 3 19 12 5 21 5 3"/>
                  </svg>
                  {t('settings.audio.start')}
                </>
              )}
            </button>
          }
        />
      </Section>

      <div className="flex justify-end mt-auto pt-4">
        <motion.button
          className={`h-9 px-5 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors shadow-sm disabled:opacity-50 ${saved ? 'bg-online text-canvas' : 'bg-frost hover:bg-white text-canvas'}`}
          onClick={handleSave}
          whileTap={{ scale: 0.97 }}
        >
          {saved ? `${t('settings.saved')} ✓` : t('common.save')}
        </motion.button>
      </div>
    </div>
  );
}

const RAM_OPTIONS = ['512M','1G','2G','3G','4G','6G','8G','10G','12G','16G'];
const RES_OPTIONS = ['1280x720','1366x768','1440x900','1600x900','1920x1080','2560x1440'];

function GameTab({ settings, set, onSave, saved }) {
  const t = useT();
  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Section title={t('settings.game.performance')}>
        <Row
          label={t('settings.game.maxRam')}
          sub={t('settings.game.maxRamSub')}
          control={<Select value={settings.maxRam} options={RAM_OPTIONS} onChange={v => set('maxRam', v)} />}
        />
        <Row
          label={t('settings.game.minRam')}
          sub={t('settings.game.minRamSub')}
          control={<Select value={settings.minRam} options={RAM_OPTIONS} onChange={v => set('minRam', v)} />}
        />
      </Section>

      <Section title={t('settings.game.appearance')}>
        <Row
          label={t('settings.game.resolution')}
          sub={t('settings.game.resolutionSub')}
          control={<Select value={settings.resolution} options={RES_OPTIONS} onChange={v => set('resolution', v)} />}
        />
        <Row
          label={t('settings.game.fullscreen')}
          sub={t('settings.game.fullscreenSub')}
          control={<Toggle checked={!!settings.fullscreen} onChange={v => set('fullscreen', v)} />}
        />
      </Section>

      <Section title={t('settings.game.advanced')}>
        <Row
          label={t('settings.game.javaPath')}
          sub={t('settings.game.javaPathSub')}
          column
          control={
            <input
              className="w-full h-8.5 px-3 bg-canvas border border-stroke rounded-md text-[13px] text-ink outline-none transition-colors placeholder:text-ink-dim focus:border-stroke-focus"
              placeholder="C:\Program Files\Java\jdk-21\bin\java.exe"
              value={settings.javaPath || ''}
              onChange={e => set('javaPath', e.target.value)}
            />
          }
        />
      </Section>

      <div className="flex justify-end mt-auto pt-4">
        <motion.button
          className={`h-9 px-5 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors shadow-sm disabled:opacity-50 ${saved ? 'bg-online text-canvas' : 'bg-frost hover:bg-white text-canvas'}`}
          onClick={onSave}
          whileTap={{ scale: 0.97 }}
        >
          {saved ? `✓ ${t('settings.saved')}` : t('common.save')}
        </motion.button>
      </div>
    </div>
  );
}

function GeneralTab({ settings, set, onSave, saved, onOpenImport }) {
  const t = useT();
  const [checkState, setCheckState] = useState('idle'); 

  useEffect(() => {
    const api = window.electronAPI?.updater;
    if (!api) return;
    const offNotAvail = api.onNotAvailable?.(() => {
      setCheckState('none');
      setTimeout(() => setCheckState('idle'), 3000);
    });
    const offAvail = api.onAvailable?.(() => {
      setCheckState('idle');
    });
    return () => { offNotAvail?.(); offAvail?.(); };
  }, []);

  const handleCheck = async () => {
    if (checkState === 'checking') return;
    setCheckState('checking');
    try {
      const res = await window.electronAPI?.updater?.check?.();
      if (res?.isDev) { setCheckState('none'); setTimeout(() => setCheckState('idle'), 2500); }
      else if (res?.error) { setCheckState('idle'); }
    } catch { setCheckState('idle'); }
  };

  const checkLabel = checkState === 'checking' ? t('settings.general.checking')
    : checkState === 'none' ? `✓ ${t('settings.general.upToDate')}`
    : t('settings.general.checkBtn');

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Section title={t('lang.title')}>
        <Row
          column
          label={t('lang.subtitle')}
          sub={t('lang.changeHint')}
          control={<LanguagePicker variant="panel" align="start" />}
        />
      </Section>

      <Section title={t('settings.general.launcherImport')}>
        <Row
          label={t('settings.general.importFrom')}
          sub={t('settings.general.importFromSub')}
          control={
            <button className="flex items-center gap-1.5 h-8 px-3.5 bg-canvas border border-stroke rounded-md text-[12px] font-semibold text-ink-mid cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={onOpenImport}>
              {t('settings.general.importBtn')}
            </button>
          }
        />
      </Section>

      <Section title={t('settings.general.windowBehavior')}>
        <Row
          label={t('settings.general.closeAction')}
          sub={t('settings.general.closeActionSub')}
          control={
            <Select
              value={settings.closeBehavior || 'tray'}
              options={[
                { value: 'tray',  label: t('settings.general.closeTray') },
                { value: 'quit',  label: t('settings.general.closeQuit') },
              ]}
              onChange={async v => {
                set('closeBehavior', v);
                await window.electronAPI.store.set('settings.closeBehavior', v);
              }}
            />
          }
        />
      </Section>

      <Section title={t('settings.general.update')}>
        <Row
          label={t('settings.general.updateCheck')}
          sub={t('settings.general.updateCheckSub')}
          control={
            <button
              className={`flex items-center gap-1.5 h-8 px-3.5 bg-canvas border rounded-md text-[12px] font-semibold cursor-pointer transition-colors ${checkState === 'none' ? 'border-online/30 text-online hover:bg-online/10' : 'border-stroke text-ink-mid hover:bg-hover hover:text-ink'}`}
              onClick={handleCheck}
              disabled={checkState === 'checking'}
            >
              {checkLabel}
            </button>
          }
        />
      </Section>

      <div className="flex justify-end mt-auto pt-4">
        <motion.button
          className={`h-9 px-5 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors shadow-sm disabled:opacity-50 ${saved ? 'bg-online text-canvas' : 'bg-frost hover:bg-white text-canvas'}`}
          onClick={onSave}
          whileTap={{ scale: 0.97 }}
        >
          {saved ? `✓ ${t('settings.saved')}` : t('common.save')}
        </motion.button>
      </div>
    </div>
  );
}

function MinecraftProfileManager() {
  const t = useT();
  const { user } = useAuth();
  const profiles = useGameProfiles((s) => s.profiles);
  const activeNickname = useGameProfiles((s) => s.activeNickname);
  const addProfile = useGameProfiles((s) => s.addProfile);
  const removeProfile = useGameProfiles((s) => s.removeProfile);
  const setActive = useGameProfiles((s) => s.setActiveNickname);
  const hydrate = useGameProfiles((s) => s.hydrate);
  const [input, setInput] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { hydrate(); }, [hydrate]);

  const handleAdd = () => {
    setErr('');
    const v = input.trim();
    if (!v) return;
    if (!/^[A-Za-z0-9_]{3,16}$/.test(v)) {
      setErr(t('settings.minecraft.errChars'));
      return;
    }
    if (profiles.some((p) => p.nickname.toLowerCase() === v.toLowerCase())) {
      setErr(t('settings.minecraft.errExists'));
      return;
    }
    addProfile(v);
    setInput('');
  };

  const sortedProfiles = [...profiles].sort((a, b) => {
    if (a.isPremium && !b.isPremium) return -1;
    if (!a.isPremium && b.isPremium) return 1;
    return 0;
  });

  return (
    <Section title={t('settings.minecraft.profiles')}>
      <div className="flex gap-2 p-3.5 border-b border-stroke">
        <input
          className="flex-1 h-8.5 px-3 bg-canvas border border-stroke rounded-md text-[13px] text-ink outline-none transition-colors placeholder:text-ink-dim focus:border-stroke-focus"
          placeholder={t('settings.minecraft.addPlaceholder')}
          value={input}
          maxLength={16}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
        />
        <button className="flex items-center gap-1.5 h-8.5 px-4.5 bg-canvas border border-stroke rounded-md text-[12px] font-semibold text-ink-mid cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={handleAdd}>{t('common.add')}</button>
      </div>
      {err && <div className="p-2.5 px-3.5 rounded-lg text-[12.5px] m-3.5 mb-1.5 border bg-danger/10 text-danger border-danger/25">{err}</div>}
      <div className="flex flex-col gap-1.5 p-3.5">
        {sortedProfiles.length === 0 && (
          <div className="text-[12px] text-ink-dim p-3.5 text-center bg-canvas/20 border border-dashed border-stroke rounded-lg">{t('settings.minecraft.noProfiles')}</div>
        )}
        {sortedProfiles.map((p) => {
          const isActive = p.nickname === activeNickname;
          const isPremium = Boolean(p.isPremium);
          return (
            <div key={p.id} className={`flex items-center justify-between p-2 px-3 bg-canvas/30 border rounded-lg transition-colors hover:border-stroke-strong ${isActive ? 'border-stroke-focus bg-frost-soft/5' : 'border-stroke'}`}>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[13px] font-semibold text-ink">{p.nickname}</span>
                {isPremium && <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-amber-500 to-amber-600 text-black">Premium</span>}
                {isActive && <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-frost-soft/30 text-ink">{t('settings.minecraft.active')}</span>}
              </div>
              <div className="flex gap-1.5">
                {!isActive && (
                  <button
                    className="flex items-center gap-1.5 h-8 px-3 bg-transparent border border-transparent rounded-md text-[12px] font-semibold text-ink-mid cursor-pointer hover:bg-hover hover:text-ink transition-colors"
                    onClick={() => setActive(p.nickname)}
                  >{t('common.select')}</button>
                )}
                <button
                  className="flex items-center gap-1.5 h-8 px-3 bg-canvas border border-stroke rounded-md text-[12px] font-semibold text-danger border-danger/20 hover:bg-danger/10 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={() => { if (!isActive && !isPremium) removeProfile(p.id); }}
                  disabled={isActive || isPremium}
                  title={isPremium ? t('settings.minecraft.premiumNoDelete') : (isActive ? t('settings.minecraft.activeNoDelete') : t('settings.minecraft.deleteProfile'))}
                  aria-label={isPremium ? t('settings.minecraft.premiumNoDelete') : (isActive ? t('settings.minecraft.activeNoDelete') : t('settings.minecraft.deleteProfile'))}
                >{t('common.delete')}</button>
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function AccountTab() {
  const t = useT();
  const { user, refreshMe } = useAuth();
  const [displayName,   setDisplayName]   = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [username,      setUsername]      = useState('');
  const [saving,        setSaving]        = useState(false);
  const [savingUser,    setSavingUser]    = useState(false);
  const [bannerBusy,    setBannerBusy]    = useState(false);
  const [msg,           setMsg]           = useState(null);
  const [giftCode,      setGiftCode]      = useState('');
  const [redeemBusy,    setRedeemBusy]    = useState(false);

  const handleRedeemGiftCode = async () => {
    const trimmed = giftCode.trim();
    if (!trimmed) return;
    setRedeemBusy(true);
    try {
      const res = await walletApi.redeemGiftCode(trimmed);
      await refreshMe();
      setGiftCode('');
      
      const rewards = [];
      if (res.rewards?.suncoins) rewards.push(`${res.rewards.suncoins} Suncoin`);
      if (res.rewards?.plus_days) rewards.push(t('settings.account.plusDays', { days: res.rewards.plus_days }));
      if (res.rewards?.cosmetics && res.rewards.cosmetics.length > 0) {
        rewards.push(t('settings.account.cosmeticsReward', { n: res.rewards.cosmetics.length, list: res.rewards.cosmetics.join(', ') }));
      }

      flash('ok', t('settings.account.codeRedeemed', { rewards: rewards.join(', ') }));
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (detail === 'invalid_gift_code') {
        flash('err', t('settings.account.invalidGift'));
      } else if (detail === 'gift_code_already_redeemed') {
        flash('err', t('settings.account.giftUsed'));
      } else {
        flash('err', detail || t('settings.account.giftFailed'));
      }
    } finally {
      setRedeemBusy(false);
    }
  };

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || '');
      setStatusMessage(user.status_message || '');
      setUsername(user.username || '');
    }
  }, [user]);

  const flash = (type, text) => { setMsg({ type, text }); setTimeout(() => setMsg(null), 3500); };

  const onPickBanner = async () => {
    setBannerBusy(true);
    try {
      const isPlus = user?.is_plus_active || ['admin', 'staff'].includes(user?.role);
      const result = await window.electronAPI.user.pickBanner({ isPlus });
      if (!result || result.canceled) return;
      if (result.error === 'too_large') {
        const errorMsg = isPlus ? t('settings.account.bannerTooLargePlus') : t('settings.account.bannerTooLarge');
        flash('err', errorMsg);
        return;
      }
      const blob = new Blob([result.data], { type: result.type });
      const file = new File([blob], result.name, { type: result.type });
      await usersApi.uploadBanner(file);
      await refreshMe();
      flash('ok', t('settings.account.bannerUpdated'));
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (detail === 's3_not_configured') flash('err', t('settings.account.s3NotConfigured'));
      else if (detail === 'banner_too_large') {
        const isPlus = user?.is_plus_active || ['admin', 'staff'].includes(user?.role);
        const errorMsg = isPlus ? t('settings.account.bannerTooLargePlus') : t('settings.account.bannerTooLarge');
        flash('err', errorMsg);
      }
      else if (detail === 'plus_only_gif') flash('err', t('settings.account.plusOnlyGif'));
      else if (detail === 'unsupported_image') flash('err', t('settings.account.unsupportedImage'));
      else flash('err', t('settings.account.bannerUploadFailed'));
    } finally { setBannerBusy(false); }
  };

  const removeBanner = async () => {
    setBannerBusy(true);
    try {
      await usersApi.resetBanner();
      await refreshMe();
      flash('ok', t('settings.account.bannerRemoved'));
    } catch {
      flash('err', t('settings.account.bannerRemoveFailed'));
    } finally { setBannerBusy(false); }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      await usersApi.patchMe({ display_name: displayName || null, status_message: statusMessage || null });
      await refreshMe();
      flash('ok', t('settings.account.profileUpdated'));
    } catch (err) {
      flash('err', err?.response?.data?.detail || t('settings.account.updateFailed'));
    } finally { setSaving(false); }
  };

  const changeUsername = async () => {
    const trimmed = username.trim();
    if (!trimmed) return;
    setSavingUser(true);
    try {
      await usersApi.changeUsername(trimmed);
      await refreshMe();
      flash('ok', t('settings.account.usernameChanged'));
    } catch (err) {
      if (err?.response?.status === 429) flash('err', t('settings.account.usernameCooldown'));
      else if (err?.response?.status === 409) flash('err', t('settings.account.usernameTaken'));
      else flash('err', err?.response?.data?.detail || t('settings.account.changeFailed'));
    } finally { setSavingUser(false); }
  };

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Flash msg={msg} />

      {user && (
        <div className="flex items-center gap-3 p-3 bg-canvas/40 border border-stroke rounded-lg mb-2">
          <Avatar
            src={user.avatar_url}
            username={user.username}
            size={48}
            className="rounded-lg border border-stroke-strong"
          />
          <div>
            <div className="text-[14px] font-bold text-ink">{user.display_name || user.username}</div>
            <div className="text-[12px] text-ink-dim">@{user.username}</div>
          </div>
        </div>
      )}

      <Section title={t('settings.account.profile')}>
        <Row label={t('settings.account.displayName')} sub={t('settings.account.displayNameSub')} column
          control={
            <input className="w-full h-8.5 px-3 bg-canvas border border-stroke rounded-md text-[13px] text-ink outline-none transition-colors placeholder:text-ink-dim focus:border-stroke-focus" placeholder={user?.username} value={displayName}
              onChange={e => setDisplayName(e.target.value)} maxLength={40} />
          }
        />
        <Row label={t('settings.account.statusMsg')} sub={t('settings.account.statusMsgSub')} column
          control={
            <input className="w-full h-8.5 px-3 bg-canvas border border-stroke rounded-md text-[13px] text-ink outline-none transition-colors placeholder:text-ink-dim focus:border-stroke-focus" placeholder={t('settings.account.statusMsgPlaceholder')} value={statusMessage}
              onChange={e => setStatusMessage(e.target.value)} maxLength={100} />
          }
        />
        <div className="flex justify-end p-2.5">
          <motion.button className={`h-9 px-5 bg-frost hover:bg-white text-canvas border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed ${saving ? 'opacity-60 cursor-not-allowed' : ''}`}
            onClick={saveProfile} disabled={saving} whileTap={{ scale: 0.97 }}>
            {saving ? '...' : t('settings.account.saveProfile')}
          </motion.button>
        </div>
      </Section>

      <Section title={t('settings.account.banner')}>
        <Row label={t('settings.account.profileBanner')} sub={t('settings.account.profileBannerSub')} column
          control={
            <div
              className="w-full h-[110px] rounded-lg border border-stroke-strong flex items-center justify-center text-ink-dim text-[12px]"
              style={{
                background: user?.banner_url
                  ? `center/cover no-repeat url("${user.banner_url}")`
                  : 'linear-gradient(135deg, rgba(255,255,255,.02), rgba(255,255,255,.01))',
              }}
            >
              {!user?.banner_url && t('settings.account.noBanner')}
            </div>
          }
        />
        <div className="flex justify-end p-2.5 gap-2">
          <motion.button
            className={`h-9 px-5 bg-frost hover:bg-white text-canvas border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors disabled:opacity-50 ${bannerBusy ? 'opacity-60 cursor-not-allowed' : ''}`}
            onClick={onPickBanner}
            disabled={bannerBusy}
            whileTap={{ scale: 0.97 }}
          >
            {bannerBusy ? '...' : t('settings.account.uploadBanner')}
          </motion.button>
          {user?.banner_url && (
            <motion.button
              className="h-9 px-5 bg-hover border border-stroke text-ink-mid hover:bg-press hover:text-ink rounded-lg text-[13px] font-bold cursor-pointer transition-colors"
              onClick={removeBanner}
              disabled={bannerBusy}
              whileTap={{ scale: 0.97 }}
            >
              {t('common.remove')}
            </motion.button>
          )}
        </div>
      </Section>

      <Section title={t('settings.account.usernameSection')}>
        <Row label={t('settings.account.username')} sub={t('settings.account.usernameSub')} column
          control={
            <input className="w-full h-8.5 px-3 bg-canvas border border-stroke rounded-md text-[13px] text-ink outline-none transition-colors placeholder:text-ink-dim focus:border-stroke-focus" placeholder={user?.username} value={username}
              onChange={e => setUsername(e.target.value)} maxLength={16} />
          }
        />
        <div className="flex justify-end p-2.5">
          <motion.button
            className="h-9 px-5 bg-frost hover:bg-white text-canvas border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={changeUsername}
            disabled={savingUser || !username.trim() || username.trim() === user?.username}
            whileTap={{ scale: 0.97 }}
          >
            {savingUser ? '...' : t('settings.account.changeUsername')}
          </motion.button>
        </div>
      </Section>

      <Section title={t('settings.account.giftSection')}>
        <Row label={t('settings.account.useGiftCode')} sub={t('settings.account.useGiftCodeSub')} column
          control={
            <div className="flex gap-2 w-full">
              <input
                className="flex-1 h-8.5 px-3 bg-canvas border border-stroke rounded-md text-[13px] text-ink outline-none transition-colors placeholder:text-ink-dim focus:border-stroke-focus"
                placeholder={t('settings.account.giftPlaceholder')}
                value={giftCode}
                onChange={e => setGiftCode(e.target.value.toUpperCase())}
                maxLength={64}
              />
              <motion.button
                className="h-8.5 px-5 bg-frost hover:bg-white text-canvas border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                onClick={handleRedeemGiftCode}
                disabled={redeemBusy || !giftCode.trim()}
                whileTap={{ scale: 0.97 }}
              >
                {redeemBusy ? '...' : t('settings.account.redeem')}
              </motion.button>
            </div>
          }
        />
      </Section>

      <MinecraftProfileManager />
    </div>
  );
}

function StorageTab() {
  const t = useT();
  const openFolder = () => {
    window.electronAPI?.system?.openGameDir?.();
  };

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Section title={t('settings.storage.gameDir')}>
        <Row label={t('settings.storage.dataFolder')} sub="%AppData%\\SolarisLauncher"
          control={
            <button className="flex items-center gap-1.5 h-8 px-3.5 bg-canvas border border-stroke rounded-md text-[12px] font-semibold text-ink-mid cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={openFolder}>
              <Folder size={14} /> {t('settings.storage.openFolder')}
            </button>
          }
        />
      </Section>
      <Section title={t('settings.storage.cache')}>
        <Row label={t('settings.storage.modrinthCache')} sub={t('settings.storage.modrinthCacheSub')}
          control={
            <button className="flex items-center gap-1.5 h-8 px-3.5 bg-canvas border border-danger/20 rounded-md text-[12px] font-semibold text-danger cursor-pointer transition-colors hover:bg-danger/10"
              onClick={() => window.electronAPI?.store?.delete?.('modrinthCache')}>
              {t('settings.storage.clear')}
            </button>
          }
        />
      </Section>
    </div>
  );
}

function NotificationsTab({ settings, set, onSave, saved }) {
  const t = useT();
  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Section title={t('settings.notifications.title')}>
        <Row label={t('settings.notifications.friendReq')} sub={t('settings.notifications.friendReqSub')}
          control={<Toggle checked={settings.notifFriendReq !== false} onChange={v => set('notifFriendReq', v)} />}
        />
        <Row label={t('settings.notifications.messages')} sub={t('settings.notifications.messagesSub')}
          control={<Toggle checked={settings.notifMessage !== false} onChange={v => set('notifMessage', v)} />}
        />
        <Row label={t('settings.notifications.voiceCall')} sub={t('settings.notifications.voiceCallSub')}
          control={<Toggle checked={settings.notifCall !== false} onChange={v => set('notifCall', v)} />}
        />
        <Row label={t('settings.notifications.launcherUpdates')} sub={t('settings.notifications.launcherUpdatesSub')}
          control={<Toggle checked={settings.notifUpdate !== false} onChange={v => set('notifUpdate', v)} />}
        />
      </Section>
      <div className="flex justify-end mt-auto pt-4">
        <motion.button className={`h-9 px-5 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors shadow-sm disabled:opacity-50 ${saved ? 'bg-online text-canvas' : 'bg-frost hover:bg-white text-canvas'}`}
          onClick={onSave} whileTap={{ scale: 0.97 }}>
          {saved ? `✓ ${t('settings.saved')}` : t('common.save')}
        </motion.button>
      </div>
    </div>
  );
}

function PrivacyTab() {
  const t = useT();
  const { user, refreshMe } = useAuth();
  const [vis,     setVis]     = useState('everyone');
  const [saving,  setSaving]  = useState(false);
  const [msg,     setMsg]     = useState(null);

  useEffect(() => {
    if (user?.presence_visibility) setVis(user.presence_visibility);
  }, [user]);

  const flash = (type, text) => { setMsg({ type, text }); setTimeout(() => setMsg(null), 3000); };

  const save = async () => {
    setSaving(true);
    try {
      await usersApi.patchMe({ presence_visibility: vis });
      await refreshMe();
      flash('ok', t('settings.privacy.saved'));
    } catch {
      flash('err', t('settings.privacy.saveFailed'));
    } finally { setSaving(false); }
  };

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Flash msg={msg} />
      <Section title={t('settings.privacy.visibility')}>
        <Row label={t('settings.privacy.presenceVis')} sub={t('settings.privacy.presenceVisSub')}
          control={
            <Select
              value={vis}
              options={[
                { value: 'everyone', label: t('settings.privacy.everyone') },
                { value: 'friends',  label: t('settings.privacy.friendsOnly') },
                { value: 'nobody',   label: t('settings.privacy.nobody') },
              ]}
              onChange={setVis}
            />
          }
        />
      </Section>
      <div className="flex justify-end mt-auto pt-4">
        <motion.button className={`h-9 px-5 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors shadow-sm disabled:opacity-50 ${saving ? 'opacity-60 cursor-not-allowed' : ''}`}
          onClick={save} disabled={saving} whileTap={{ scale: 0.97 }}>
          {saving ? '...' : t('common.save')}
        </motion.button>
      </div>
    </div>
  );
}

function MinecraftTab() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <GameSettingsPanel embedded />
    </div>
  );
}

const FONT_SCALE_OPTIONS = [
  { value: 0.9,  labelKey: 'settings.accessibility.fontSizeSmall' },
  { value: 1.0,  labelKey: 'settings.accessibility.fontSizeNormal' },
  { value: 1.1,  labelKey: 'settings.accessibility.fontSizeLarge' },
  { value: 1.2,  labelKey: 'settings.accessibility.fontSizeXLarge' },
];

const COLORBLIND_OPTIONS = [
  { value: 'none',         labelKey: 'settings.accessibility.cbNone' },
  { value: 'protanopia',   labelKey: 'settings.accessibility.cbProtanopia' },
  { value: 'deuteranopia', labelKey: 'settings.accessibility.cbDeuteranopia' },
  { value: 'tritanopia',   labelKey: 'settings.accessibility.cbTritanopia' },
];

function AccessibilityTab() {
  const t = useT();
  const { fontScale, boldText, colorblindMode, highContrast, update } = useAccessibility();
  const fontOpts = FONT_SCALE_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) }));
  const cbOpts = COLORBLIND_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) }));

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Section title={t('settings.accessibility.fontSection')}>
        <Row
          label={t('settings.accessibility.fontSize')}
          sub={t('settings.accessibility.fontSizeSub')}
          control={
            <Select
              value={fontScale}
              options={fontOpts}
              onChange={v => update({ fontScale: parseFloat(v) })}
            />
          }
        />
        <Row
          label={t('settings.accessibility.boldText')}
          sub={t('settings.accessibility.boldTextSub')}
          control={<Toggle checked={boldText} onChange={v => update({ boldText: v })} />}
        />
      </Section>
      <Section title={t('settings.accessibility.visualFilters')}>
        <Row
          label={t('settings.accessibility.colorblindMode')}
          sub={t('settings.accessibility.colorblindModeSub')}
          control={
            <Select
              value={colorblindMode}
              options={cbOpts}
              onChange={v => update({ colorblindMode: v })}
            />
          }
        />
        <Row
          label={t('settings.accessibility.highContrast')}
          sub={t('settings.accessibility.highContrastSub')}
          control={<Toggle checked={highContrast} onChange={v => update({ highContrast: v })} />}
        />
      </Section>
    </div>
  );
}

function SolarisTab() {
  const {
    petSoundVolume, setPetSoundVolume,
    notifSoundVolume, setNotifSoundVolume,
    spraySoundVolume, setSpraySoundVolume,
    callSoundEnabled, setCallSoundEnabled,
    messageSoundEnabled, setMessageSoundEnabled,
    notifSoundEnabled, setNotifSoundEnabled,
    auraEffectVolume, setAuraEffectVolume,
    killSoundVolume, setKillSoundVolume,
    particleEffectVolume, setParticleEffectVolume,
    wavingCloaksEnabled, setWavingCloaksEnabled,
  } = useSolarisSettings();
  const t = useT();

  return (
    <div className="flex flex-col p-4 gap-4 min-h-full pb-6">
      <Section title={t('settings.solaris.petNotif')}>
        <Row
          label={t('settings.solaris.petSounds')}
          sub={t('settings.solaris.petSoundsSub')}
          control={
            <Slider
              value={petSoundVolume}
              min={0}
              max={100}
              step={5}
              onChange={setPetSoundVolume}
            />
          }
        />
        <Row
          label={t('settings.solaris.notifSounds')}
          sub={t('settings.solaris.notifSoundsSub')}
          control={
            <Slider
              value={notifSoundVolume}
              min={0}
              max={100}
              step={5}
              onChange={setNotifSoundVolume}
            />
          }
        />
        <Row
          label={t('settings.solaris.spraySounds')}
          sub={t('settings.solaris.spraySoundsSub')}
          control={
            <Slider
              value={spraySoundVolume}
              min={0}
              max={100}
              step={5}
              onChange={setSpraySoundVolume}
            />
          }
        />
      </Section>

      <Section title={t('settings.solaris.notifSoundTypes')}>
        <div className="flex flex-col gap-1.5 p-3">
          <div className="flex items-center gap-3 p-3 bg-canvas/30 border border-stroke rounded-lg hover:border-stroke-strong transition-colors">
            <div className="w-8.5 h-8.5 rounded-lg flex items-center justify-center shrink-0 bg-online/12 text-online border border-online/20">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.18 19.79 19.79 0 01.36 4.38 2 2 0 012.34 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 9.91a16 16 0 006.29 6.29l1.28-.75a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
              </svg>
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold text-ink">{t('settings.solaris.callSound')}</span>
              <span className="text-[11.5px] text-ink-dim">{t('settings.solaris.callSoundSub')}</span>
            </div>
            <Toggle checked={callSoundEnabled} onChange={setCallSoundEnabled} />
          </div>

          <div className="flex items-center gap-3 p-3 bg-canvas/30 border border-stroke rounded-lg hover:border-stroke-strong transition-colors">
            <div className="w-8.5 h-8.5 rounded-lg flex items-center justify-center shrink-0 bg-ingame/12 text-ingame border border-ingame/20">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
              </svg>
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold text-ink">{t('settings.solaris.messageSound')}</span>
              <span className="text-[11.5px] text-ink-dim">{t('settings.solaris.messageSoundSub')}</span>
            </div>
            <Toggle checked={messageSoundEnabled} onChange={setMessageSoundEnabled} />
          </div>

          <div className="flex items-center gap-3 p-3 bg-canvas/30 border border-stroke rounded-lg hover:border-stroke-strong transition-colors">
            <div className="w-8.5 h-8.5 rounded-lg flex items-center justify-center shrink-0 bg-idle/12 text-idle border border-idle/20">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 01-3.46 0"/>
              </svg>
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold text-ink">{t('settings.solaris.notifSound')}</span>
              <span className="text-[11.5px] text-ink-dim">{t('settings.solaris.notifSoundSub')}</span>
            </div>
            <Toggle checked={notifSoundEnabled} onChange={setNotifSoundEnabled} />
          </div>
        </div>
      </Section>

      <Section title={t('settings.solaris.inGameSounds')}>
        <Row
          label={t('settings.solaris.auraSounds')}
          sub={t('settings.solaris.auraSoundsSub')}
          control={
            <Slider
              value={auraEffectVolume}
              min={0}
              max={100}
              step={5}
              onChange={setAuraEffectVolume}
            />
          }
        />
        <Row
          label={t('settings.solaris.killSounds')}
          sub={t('settings.solaris.killSoundsSub')}
          control={
            <Slider
              value={killSoundVolume}
              min={0}
              max={100}
              step={5}
              onChange={setKillSoundVolume}
            />
          }
        />
        <Row
          label={t('settings.solaris.particleSounds')}
          sub={t('settings.solaris.particleSoundsSub')}
          control={
            <Slider
              value={particleEffectVolume}
              min={0}
              max={100}
              step={5}
              onChange={setParticleEffectVolume}
            />
          }
        />
      </Section>

      <Section title={t('settings.solaris.visualFeatures')}>
        <Row
          label={t('settings.solaris.wavingCloaks')}
          sub={t('settings.solaris.wavingCloaksSub')}
          control={<Toggle checked={wavingCloaksEnabled} onChange={setWavingCloaksEnabled} />}
        />
      </Section>
    </div>
  );
}

const BETA_VERSION_LABELS = {
  '1.21.11': '1.21.11 — Solaris Client 2.0',
};

function BetasTab() {
  const t = useT();
  const lang = useLang();
  const betaKeys           = useSolarisSettings((s) => s.betaKeys);
  const unlockedVersions   = useSolarisSettings((s) => s.unlockedBetaVersions);
  const addBetaKey         = useSolarisSettings((s) => s.addBetaKey);
  const removeBetaKey      = useSolarisSettings((s) => s.removeBetaKey);
  const syncBetaAccess     = useSolarisSettings((s) => s.syncBetaAccess);
  const user               = useAuth((s) => s.user);

  const [keyInput,    setKeyInput]    = useState('');
  const [status,      setStatus]      = useState(null); 
  const [busy,        setBusy]        = useState(false);
  const [removing,    setRemoving]    = useState(null); 

  useEffect(() => {
    syncBetaAccess().catch(() => {});
  }, [syncBetaAccess]);

  const handleAdd = async () => {
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setStatus({ type: 'err', text: t('settings.betas.enterKey') });
      return;
    }
    if (betaKeys.some((k) => k.key === trimmed)) {
      setStatus({ type: 'err', text: t('settings.betas.keyExists') });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      
      const validation = await modsApi.validateBetaKey(trimmed);
      if (!validation?.valid) {
        setStatus({ type: 'err', text: t('settings.betas.invalidKey') });
        return;
      }
      const versions = Array.isArray(validation.unlocked_versions) ? validation.unlocked_versions : [];
      if (versions.length === 0) {
        setStatus({ type: 'err', text: t('settings.betas.noAccess') });
        return;
      }

      if (user && !user.isGuest) {
        try { await modsApi.redeemBetaKey(trimmed); } catch {}
      }

      addBetaKey(trimmed, versions);
      setKeyInput('');
      const vLabels = versions.map((v) => BETA_VERSION_LABELS[v] || v).join(', ');
      setStatus({ type: 'ok', text: t('settings.betas.accessGranted', { labels: vLabels }) });
    } catch (err) {
      setStatus({ type: 'err', text: t('settings.betas.connError') });
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (key) => {
    setRemoving(key);
    try { removeBetaKey(key); } finally { setRemoving(null); }
  };

  return (
    <div className="flex flex-col p-4 gap-5 min-h-full pb-6">

      {}
      <div className="rounded-xl border border-stroke bg-white/3 p-4 flex gap-3 items-start">
        <div className="mt-0.5 shrink-0 w-8 h-8 rounded-lg bg-frost/15 flex items-center justify-center text-frost">
          <Rocket size={16} />
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-ink">{t('settings.betas.betaAccess')}</span>
          <span className="text-[11.5px] text-ink-dim leading-relaxed">
            {t('settings.betas.betaDesc')}
          </span>
        </div>
      </div>

      {}
      <Section title={t('settings.betas.addKey')}>
        <div className="p-3.5 flex flex-col gap-2.5">
          <div className="flex gap-2">
            <input
              id="beta-key-input"
              className="flex-1 h-9 px-3 bg-canvas border border-stroke rounded-lg text-[13px] text-ink outline-none transition-colors placeholder:text-ink-dim focus:border-stroke-focus font-mono"
              placeholder={t('settings.betas.keyPlaceholder')}
              value={keyInput}
              onChange={(e) => { setKeyInput(e.target.value); setStatus(null); }}
              onKeyDown={(e) => e.key === 'Enter' && !busy && handleAdd()}
              disabled={busy}
            />
            <motion.button
              className="h-9 px-4 rounded-lg bg-frost text-canvas text-[12.5px] font-bold shrink-0 cursor-pointer transition-colors hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed border-none"
              onClick={handleAdd}
              disabled={busy || !keyInput.trim()}
              whileTap={{ scale: 0.97 }}
            >
              {busy ? t('settings.betas.verifying') : t('settings.betas.verifyAdd')}
            </motion.button>
          </div>

          <AnimatePresence>
            {status && (
              <motion.div
                className={`px-3 py-2 rounded-lg text-[12px] border ${
                  status.type === 'ok'
                    ? 'bg-online/10 text-online border-online/25'
                    : 'bg-danger/10 text-danger border-danger/25'
                }`}
                initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                {status.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Section>

      {}
      <Section title={t('settings.betas.activeKeys', { n: betaKeys.length })}>
        {betaKeys.length === 0 ? (
          <div className="p-4 text-center text-[12px] text-ink-faint">
            {t('settings.betas.noKeys')}
          </div>
        ) : (
          betaKeys.map((bk) => (
            <div key={bk.key} className="flex items-start gap-3 p-3.5 border-b border-stroke last:border-b-0">
              <div className="flex flex-col gap-1 flex-1 min-w-0">
                <span className="text-[12px] font-mono text-ink-mid tracking-wide truncate">{bk.key}</span>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {(bk.versions || []).map((v) => (
                    <span
                      key={v}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-frost/15 text-frost text-[10.5px] font-semibold"
                    >
                      ✓ {BETA_VERSION_LABELS[v] || v}
                    </span>
                  ))}
                </div>
                {bk.redeemedAt && (
                  <span className="text-[10.5px] text-ink-faint">
                    {t('settings.betas.added', { date: new Date(bk.redeemedAt).toLocaleDateString(lang) })}
                  </span>
                )}
              </div>
              <button
                className="shrink-0 w-7 h-7 flex items-center justify-center bg-transparent border-none rounded-md text-ink-faint cursor-pointer transition-colors hover:bg-danger/10 hover:text-danger"
                onClick={() => handleRemove(bk.key)}
                disabled={removing === bk.key}
                title={t('settings.betas.removeKey')}
              >
                {removing === bk.key ? (
                  <span className="w-3 h-3 border-[1.5px] border-ink-faint/30 border-t-ink-faint rounded-full animate-spin block" />
                ) : (
                  <X size={13} />
                )}
              </button>
            </div>
          ))
        )}
      </Section>

      {}
      {unlockedVersions.length > 0 && (
        <Section title={t('settings.betas.openBetas')}>
          <div className="p-3.5 flex flex-col gap-2">
            {unlockedVersions.map((v) => (
              <div key={v} className="flex items-center gap-2 text-[13px] text-ink">
                <span className="w-4 h-4 rounded-full bg-online/20 flex items-center justify-center text-online text-[9px] font-bold shrink-0">✓</span>
                {BETA_VERSION_LABELS[v] || v}
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function IconA11y() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="5" r="2"/><path d="M5 9h14M9 9l-2 12M15 9l2 12M12 15v6"/>
    </svg>
  );
}

function IconSolaris() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/>
      <line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/>
      <line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
  );
}

const TABS = [
  { id: 'game',              labelKey: 'settings.tabs.game',              icon: <Gamepad2 size={15} />   },
  { id: 'minecraft',         labelKey: 'settings.tabs.minecraft',         icon: <Puzzle size={15} />     },
  { id: 'general',           labelKey: 'settings.tabs.general',           icon: <Settings size={15} />   },
  { id: 'account',           labelKey: 'settings.tabs.account',           icon: <User size={15} />       },
  { id: 'audio',             labelKey: 'settings.tabs.audio',             icon: <Headphones size={15} /> },
  { id: 'storage',           labelKey: 'settings.tabs.storage',           icon: <Folder size={15} />     },
  { id: 'notifications',     labelKey: 'settings.tabs.notifications',     icon: <Bell size={15} />       },
  { id: 'connectedAccounts', labelKey: 'settings.tabs.connectedAccounts', icon: <Link size={15} />       },
  { id: 'privacy',           labelKey: 'settings.tabs.privacy',           icon: <Shield size={15} />     },
  { id: 'accessibility',     labelKey: 'settings.tabs.accessibility',     icon: <IconA11y />             },
  { id: 'solaris',           labelKey: 'settings.tabs.solaris',           icon: <IconSolaris />          },
  { id: 'betas',             labelKey: 'settings.tabs.betas',             icon: <Rocket size={15} />     },
];

export default function SettingsModal({ onClose }) {
  const t = useT();
  const settingsInitialTab = useUI(s => s.settingsInitialTab);
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(
    (settingsInitialTab === 'account' && user?.is_banned) ? 'game' : (settingsInitialTab || 'game')
  );
  const [settings,  setSettings]  = useState({
    maxRam: '4G', minRam: '1G', javaPath: '',
    resolution: '1600x900', fullscreen: false,
    closeBehavior: 'tray', rpcEnabled: true,
    notifFriendReq: true, notifMessage: true, notifUpdate: true,
    betaBranch: 'public', betaKey: '',
  });
  const [saved, setSaved] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    window.electronAPI.store.get('settings').then(s => {
      if (s) setSettings(prev => ({
        ...prev,
        ...s,
        javaPath: s.javaPath || '',
        betaBranch: s.betaBranch || 'public',
        betaKey: s.betaKey || '',
      }));
    });
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key, value) => setSettings(prev => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    const toStore = {
      ...settings,
      javaPath: settings.javaPath || null,
      betaBranch: settings.betaBranch || 'public',
      betaKey: settings.betaKey || '',
    };
    await window.electronAPI.store.set('settings', toStore);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  };

  return (
    createPortal(
      <>
        <motion.div
          className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-[6px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        />
        <div className="fixed inset-0 z-[301] flex items-center justify-center pointer-events-none">
          <motion.div
            className="pointer-events-auto w-[min(780px,96vw)] h-[min(560px,90vh)] bg-elevated border border-stroke-strong rounded-2xl shadow-[0_32px_80px_rgba(0,0,0,0.7)] flex flex-col overflow-hidden"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 20 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
          >
            {}
            <div className="flex items-center justify-between px-5 py-4 border-b border-stroke flex-shrink-0">
              <span className="text-[14px] font-bold text-ink tracking-wide">{t('settings.title')}</span>
              <button className="w-7 h-7 flex items-center justify-center bg-transparent border border-stroke rounded-[6px] text-ink-dim cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={onClose}><X size={16} /></button>
            </div>

            {}
            <div className="flex flex-1 overflow-hidden">
              {}
              <aside className="w-[168px] shrink-0 border-r border-stroke p-2.5 flex flex-col gap-0.5 overflow-y-auto">
                {TABS.filter(tab => !(tab.id === 'account' && user?.is_banned)).map(tab => (
                  <button
                    key={tab.id}
                    className={`flex items-center gap-2.5 w-full h-9 px-2.5 bg-transparent border-none rounded-md text-[12.5px] font-medium text-ink-mid cursor-pointer text-left transition-colors hover:bg-hover hover:text-ink ${activeTab === tab.id ? (tab.id === 'solaris' ? 'bg-amber-500/10 text-amber-400 font-semibold' : 'bg-frost-soft text-ink font-semibold') : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.icon}
                    <span>{t(tab.labelKey)}</span>
                  </button>
                ))}
              </aside>

              {}
              <div className="flex-1 overflow-y-auto">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.14, ease: 'easeOut' }}
                    style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
                  >
                    {activeTab === 'game'          && <GameTab          settings={settings} set={set} onSave={handleSave} saved={saved} />}
                    {activeTab === 'minecraft'     && <MinecraftTab />}
                    {activeTab === 'general'       && <GeneralTab       settings={settings} set={set} onSave={handleSave} saved={saved} onOpenImport={() => setImportOpen(true)} />}
                    {activeTab === 'account'       && <AccountTab />}
                    {activeTab === 'audio'         && <AudioTab />}
                    {activeTab === 'storage'       && <StorageTab />}
                    {activeTab === 'notifications'     && <NotificationsTab settings={settings} set={set} onSave={handleSave} saved={saved} />}
                    {activeTab === 'connectedAccounts' && <ConnectedAccountsTab />}
                    {activeTab === 'privacy'           && <PrivacyTab />}
                    {activeTab === 'accessibility' && <AccessibilityTab />}
                    {activeTab === 'solaris'       && <SolarisTab />}
                    {activeTab === 'betas'         && <BetasTab />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {}
            <div className="text-center text-[10.5px] text-ink-dim opacity-50 py-2 border-t border-stroke flex-shrink-0">Powered by © BLGN Studios</div>
          </motion.div>
        </div>
        <AnimatePresence>
          {importOpen && <ImportModal onClose={() => setImportOpen(false)} />}
        </AnimatePresence>
      </>,
      document.body
    )
  );
}
