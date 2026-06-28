import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAudioSettings } from '../../store/useAudioSettings';
import { voiceCallManager, applyAudioSettingsLive } from '../../lib/webrtc/voiceCallManager';
import { voiceRoomManager } from '../../lib/webrtc/voiceRoomManager';
import { useT } from '../../i18n';

function MicIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/>
      <path d="M19 10v2a7 7 0 01-14 0v-2"/>
      <line x1="12" y1="19" x2="12" y2="23"/>
      <line x1="8" y1="23" x2="16" y2="23"/>
    </svg>
  );
}

function SpeakerIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
      <path d="M19.07 4.93a10 10 0 010 14.14"/>
      <path d="M15.54 8.46a5 5 0 010 7.07"/>
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="11" height="11">
      <polyline points="9 18 15 12 9 6"/>
    </svg>
  );
}

function Gear() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 005 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 005 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/>
    </svg>
  );
}

function LevelMeter() {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    let raf;
    const tick = () => {
      const lvl = voiceCallManager.isActive
        ? (voiceCallManager.getInputLevel?.() ?? 0)
        : (voiceRoomManager.getInputLevel?.() ?? 0);
      setLevel(lvl);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const bars = 14;
  const active = Math.round((Math.min(1, level) * bars));
  return (
    <div className="flex items-center gap-0.75 h-2 mt-0.5">
      {Array.from({ length: bars }).map((_, i) => {
        const isOn = i < active;
        let barColor = 'bg-white/8';
        if (isOn) {
          if (i >= 12) barColor = 'bg-red-500';
          else if (i >= 10) barColor = 'bg-yellow-500';
          else barColor = 'bg-silver';
        }
        return (
          <span
            key={i}
            className={`flex-1 h-full rounded transition-[background] duration-75 ease-linear ${barColor}`}
            style={{ animationDelay: `${i * 8}ms` }}
          />
        );
      })}
    </div>
  );
}

function Popover({ anchorRef, open, onClose, children }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const popRef = useRef(null);

  useEffect(() => {
    if (!open || !anchorRef.current) return;
    const update = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      if (!a) return;
      const popW = popRef.current?.offsetWidth || 282;
      const popH = popRef.current?.offsetHeight || 220;
      const x = Math.min(window.innerWidth - popW - 8, Math.max(8, a.left + a.width / 2 - popW / 2));
      const y = Math.max(8, a.top - popH - 10);
      setPos({ x, y });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (popRef.current?.contains(e.target)) return;
      if (anchorRef.current?.contains(e.target)) return;
      onClose?.();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open, onClose, anchorRef]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={popRef}
          className="fixed z-[9100] w-[282px] bg-overlay/95 border border-stroke-strong rounded-xl p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.55)] backdrop-blur-3xl"
          style={{ left: pos.x, top: pos.y }}
          initial={{ opacity: 0, y: 8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function InputDeviceMenu({ anchorRef, open, onClose, openAudioSettings }) {
  const t = useT();
  const {
    inputDevices, selectedInputId, inputVolume,
    setSelectedInput, setInputVolume,
  } = useAudioSettings();
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => { if (!open) setPickerOpen(false); }, [open]);

  const selected = inputDevices.find((d) => d.deviceId === selectedInputId) || inputDevices[0];
  const displayName = selected?.label || t('voice.windowsDefault');

  const handleSelect = (id) => {
    setSelectedInput(id);
    applyAudioSettingsLive({ selectedInputId: id });
    setPickerOpen(false);
  };

  const handleVolume = (v) => {
    setInputVolume(v);
    applyAudioSettingsLive({ inputVolume: v });
  };

  const inputPct = Math.min(100, (inputVolume / 200) * 100);

  return (
    <Popover anchorRef={anchorRef} open={open} onClose={onClose}>
      <div className="flex flex-col gap-0.5 font-sans">
        {!pickerOpen ? (
          <>
            <button className="flex items-center justify-between gap-3 w-full border-none bg-transparent text-inherit p-[10px_12px] rounded-lg cursor-pointer text-left transition-colors duration-140 hover:bg-white/4" onClick={() => setPickerOpen(true)}>
              <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                <span className="text-[12.5px] font-semibold text-ink">{t('voice.inputDevice')}</span>
                <span className="text-xs text-ink-dim whitespace-nowrap overflow-hidden text-ellipsis">{displayName}</span>
              </div>
              <ChevronRight />
            </button>

            <div className="flex flex-col gap-1.5 p-[8px_12px_10px]">
              <span className="text-xs font-semibold text-ink-dim">{t('voice.inputVolume')}</span>
              <input
                type="range"
                min={0}
                max={200}
                step={1}
                value={inputVolume}
                onChange={(e) => handleVolume(Number(e.target.value))}
                className="w-full h-1.5 rounded-full appearance-none outline-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-silver [&::-webkit-slider-thumb]:shadow-[0_2px_6px_rgba(0,0,0,0.4)] [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-silver"
                style={{ background: `linear-gradient(to right, var(--color-silver) 0%, var(--color-silver) ${inputPct}%, rgba(255, 255, 255, 0.12) ${inputPct}%, rgba(255, 255, 255, 0.12) 100%)` }}
              />
              <LevelMeter />
            </div>

            <button className="flex items-center justify-between gap-3 w-full border-none bg-transparent text-ink-mid p-[9px_12px] rounded-lg cursor-pointer text-xs font-medium transition-colors duration-140 mt-0.5 border-t border-white/5 hover:bg-white/4 hover:text-ink" onClick={openAudioSettings}>
              <span>{t('voice.soundSettings')}</span>
              <Gear />
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 p-[8px_10px_6px] text-[12.5px] font-semibold text-ink border-b border-white/5">
              <button className="bg-transparent border-none text-ink-dim cursor-pointer flex items-center justify-center w-5.5 h-5.5 rounded transition-colors duration-120 hover:bg-white/6 hover:text-ink" onClick={() => setPickerOpen(false)} aria-label="Geri">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
                  <polyline points="15 18 9 12 15 6"/>
                </svg>
              </button>
              <span>{t('voice.inputDevice')}</span>
            </div>
            <div className="flex flex-col gap-0.25 max-h-[240px] overflow-y-auto p-1">
              {inputDevices.length === 0 ? (
                <div className="text-[11.5px] text-ink-dim text-center padding-4">Cihaz yok</div>
              ) : (
                inputDevices.map((d) => {
                  const isActive = selectedInputId === d.deviceId;
                  return (
                    <button
                      key={d.deviceId}
                      className={`flex items-center gap-2 w-full p-[9px_10px] border-none rounded-md text-xs font-sans cursor-pointer text-left transition-colors duration-120 ${isActive ? 'bg-frost-soft text-ink' : 'bg-transparent text-ink-mid hover:bg-white/5 hover:text-ink'}`}
                      onClick={() => handleSelect(d.deviceId)}
                    >
                      <MicIcon width={12} height={12} className={isActive ? 'text-silver' : 'text-white/50'} />
                      <span className="flex-1 whitespace-nowrap overflow-hidden text-ellipsis min-w-0">{d.label}</span>
                      <span className={`w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center transition-colors duration-120 ${isActive ? 'border-silver' : 'border-white/22'}`}>
                        {isActive && <span className="w-1.75 h-1.75 rounded-full bg-silver" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </Popover>
  );
}

export function OutputDeviceMenu({ anchorRef, open, onClose, openAudioSettings }) {
  const t = useT();
  const {
    outputDevices, selectedOutputId, outputVolume,
    setSelectedOutput, setOutputVolume,
  } = useAudioSettings();
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => { if (!open) setPickerOpen(false); }, [open]);

  const selected = outputDevices.find((d) => d.deviceId === selectedOutputId) || outputDevices[0];
  const displayName = selected?.label || t('voice.windowsDefault');

  const handleSelect = (id) => {
    setSelectedOutput(id);
    applyAudioSettingsLive({ selectedOutputId: id });
    setPickerOpen(false);
  };

  const handleVolume = (v) => {
    setOutputVolume(v);
    applyAudioSettingsLive({ outputVolume: v });
  };

  const outputPct = outputVolume;

  return (
    <Popover anchorRef={anchorRef} open={open} onClose={onClose}>
      <div className="flex flex-col gap-0.5 font-sans">
        {!pickerOpen ? (
          <>
            <button className="flex items-center justify-between gap-3 w-full border-none bg-transparent text-inherit p-[10px_12px] rounded-lg cursor-pointer text-left transition-colors duration-140 hover:bg-white/4" onClick={() => setPickerOpen(true)}>
              <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                <span className="text-[12.5px] font-semibold text-ink">{t('voice.outputDevice')}</span>
                <span className="text-xs text-ink-dim whitespace-nowrap overflow-hidden text-ellipsis">{displayName}</span>
              </div>
              <ChevronRight />
            </button>

            <div className="flex flex-col gap-1.5 p-[8px_12px_10px]">
              <span className="text-xs font-semibold text-ink-dim">{t('voice.outputVolume')}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={outputVolume}
                onChange={(e) => handleVolume(Number(e.target.value))}
                className="w-full h-1.5 rounded-full appearance-none outline-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-silver [&::-webkit-slider-thumb]:shadow-[0_2px_6px_rgba(0,0,0,0.4)] [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-silver"
                style={{ background: `linear-gradient(to right, var(--color-silver) 0%, var(--color-silver) ${outputPct}%, rgba(255, 255, 255, 0.12) ${outputPct}%, rgba(255, 255, 255, 0.12) 100%)` }}
              />
            </div>

            <button className="flex items-center justify-between gap-3 w-full border-none bg-transparent text-ink-mid p-[9px_12px] rounded-lg cursor-pointer text-xs font-medium transition-colors duration-140 mt-0.5 border-t border-white/5 hover:bg-white/4 hover:text-ink" onClick={openAudioSettings}>
              <span>{t('voice.soundSettings')}</span>
              <Gear />
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 p-[8px_10px_6px] text-[12.5px] font-semibold text-ink border-b border-white/5">
              <button className="bg-transparent border-none text-ink-dim cursor-pointer flex items-center justify-center w-5.5 h-5.5 rounded transition-colors duration-120 hover:bg-white/6 hover:text-ink" onClick={() => setPickerOpen(false)} aria-label="Geri">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
                  <polyline points="15 18 9 12 15 6"/>
                </svg>
              </button>
              <span>{t('voice.outputDevice')}</span>
            </div>
            <div className="flex flex-col gap-0.25 max-h-[240px] overflow-y-auto p-1">
              {outputDevices.length === 0 ? (
                <div className="text-[11.5px] text-ink-dim text-center padding-4">Cihaz yok</div>
              ) : (
                outputDevices.map((d) => {
                  const isActive = selectedOutputId === d.deviceId;
                  return (
                    <button
                      key={d.deviceId}
                      className={`flex items-center gap-2 w-full p-[9px_10px] border-none rounded-md text-xs font-sans cursor-pointer text-left transition-colors duration-120 ${isActive ? 'bg-frost-soft text-ink' : 'bg-transparent text-ink-mid hover:bg-white/5 hover:text-ink'}`}
                      onClick={() => handleSelect(d.deviceId)}
                    >
                      <SpeakerIcon width={12} height={12} className={isActive ? 'text-silver' : 'text-white/50'} />
                      <span className="flex-1 whitespace-nowrap overflow-hidden text-ellipsis min-w-0">{d.label}</span>
                      <span className={`w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center transition-colors duration-120 ${isActive ? 'border-silver' : 'border-white/22'}`}>
                        {isActive && <span className="w-1.75 h-1.75 rounded-full bg-silver" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </Popover>
  );
}
