import { motion, AnimatePresence } from 'framer-motion';
import { useAudioSettings } from '../../store/useAudioSettings';
import { voiceCallManager } from '../../lib/webrtc/voiceCallManager';
import { useT } from '../../i18n';

function DeviceColumn({ label, icon, devices, selectedId, onSelect }) {
  const t = useT();
  return (
    <div className="flex-1 min-w-0 px-1">
      <span className="block text-[9.5px] font-bold tracking-widest text-ink-dim px-1.5 pb-1 uppercase">{label}</span>
      <div className="flex flex-col max-h-[160px] overflow-y-auto [scrollbar-width:thin]">
        {devices.length === 0 ? (
          <div className="text-[11px] text-ink-dim text-center p-[10px_6px]">{t('voice.noDevice')}</div>
        ) : (
          devices.map((d) => (
            <button
              key={d.deviceId}
              className={`flex items-center gap-1.75 w-full p-[6px_7px] border-none rounded bg-transparent font-sans text-xs cursor-pointer text-left transition-colors duration-120 ${selectedId === d.deviceId ? 'bg-frost-soft text-ink' : 'text-ink-mid hover:bg-white/5 hover:text-ink'}`}
              onClick={() => onSelect(d.deviceId)}
            >
              <div className={`w-3 h-3 shrink-0 transition-opacity duration-120 ${selectedId === d.deviceId ? 'opacity-100' : 'opacity-60'}`}>
                {icon}
              </div>
              <span className="flex-1 whitespace-nowrap overflow-hidden text-ellipsis min-w-0">{d.label}</span>
              {selectedId === d.deviceId && (
                <svg className="w-2.75 h-2.75 shrink-0 text-silver" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

const MicSvg = (
  <svg className="w-full h-full" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/>
    <path d="M19 10v2a7 7 0 01-14 0v-2"/>
    <line x1="12" y1="19" x2="12" y2="23"/>
    <line x1="8" y1="23" x2="16" y2="23"/>
  </svg>
);

const SpeakerSvg = (
  <svg className="w-full h-full" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <path d="M19.07 4.93a10 10 0 010 14.14"/>
    <path d="M15.54 8.46a5 5 0 010 7.07"/>
  </svg>
);

export default function DeviceSelector({ open }) {
  const t = useT();
  const {
    inputDevices, outputDevices,
    selectedInputId, selectedOutputId,
    setSelectedInput, setSelectedOutput,
  } = useAudioSettings();

  const handleInputSelect = (deviceId) => {
    setSelectedInput(deviceId);
    voiceCallManager.switchInputDevice(deviceId);
  };

  const handleOutputSelect = (deviceId) => {
    setSelectedOutput(deviceId);
    voiceCallManager.setOutputDevice(deviceId);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="overflow-hidden rounded-lg bg-white/4 border border-stroke"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
        >
          <div className="flex flex-row gap-0 p-[6px_2px_4px]">
            <DeviceColumn
              label={t('voice.input')}
              icon={MicSvg}
              devices={inputDevices}
              selectedId={selectedInputId || ''}
              onSelect={handleInputSelect}
            />
            <div className="w-px bg-stroke mx-0.5 shrink-0" />
            <DeviceColumn
              label={t('voice.output')}
              icon={SpeakerSvg}
              devices={outputDevices}
              selectedId={selectedOutputId || ''}
              onSelect={handleOutputSelect}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
