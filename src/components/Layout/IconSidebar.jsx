import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import {
  Rocket, Gamepad2, Globe, Puzzle, Megaphone,
  Settings, Layers, Palette, Trophy,
} from '../../icons/index';
import { useUI } from '../../store/useUI';
import { useAuth } from '../../store/useAuth';
import { useT } from '../../i18n';
import VersionLogModal from '../VersionLogModal';
import { springSmooth, tapIcon } from '../../lib/motion';

const APP_VERSION = __DISPLAY_VERSION__;

const NAV_ITEMS = [
  { id: 'home',            Icon: Rocket,    labelKey: 'layout.nav.home' },
  { id: 'servers',         Icon: Gamepad2,  labelKey: 'layout.nav.servers',  bannedDisabled: true },
  { id: 'discover',        Icon: Globe,     labelKey: 'layout.nav.discover', bannedDisabled: true },
  { id: 'mods',            Icon: Puzzle,    labelKey: 'layout.nav.mods'    },
  { id: 'profiles',        Icon: Layers,    labelKey: 'layout.nav.profiles' },
  { id: 'news',            Icon: Megaphone, labelKey: 'layout.nav.news'  },
  { id: 'quests',          Icon: Trophy,    labelKey: 'layout.nav.quests'  },
  { id: 'personalization', Icon: Palette,   labelKey: 'layout.nav.personalization' },
];

function NavBtn({ Icon, label, isActive, onClick, disabled, pill = false, badge = 0 }) {
  const [show, setShow] = useState(false);
  const [pos, setPos]   = useState({ top: 0, left: 0 });
  const ref             = useRef(null);

  function onEnter() {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ top: r.top + r.height / 2, left: r.right + 14 });
    setShow(true);
  }

  return (
    <>
      <motion.button
        ref={ref}
        onClick={onClick}
        onMouseEnter={onEnter}
        onMouseLeave={() => setShow(false)}
        whileTap={!disabled ? tapIcon : {}}
        className={[
          'relative flex h-11 w-11 items-center justify-center rounded-lg border-none bg-transparent',
          'transition-colors duration-150',
          disabled
            ? 'cursor-not-allowed text-ink-faint'
            : isActive
              ? 'text-ink'
              : 'text-ink-dim hover:text-ink',
        ].join(' ')}
      >
        {pill && isActive && (
          <motion.span
            layoutId="nav-pill"
            transition={springSmooth}
            className="absolute inset-0 rounded-lg bg-frost-soft ring-1 ring-stroke-strong"
          />
        )}
        <span className="relative z-10 flex items-center justify-center">
          <Icon size={19} />
        </span>
        {badge > 0 && (
          <span className="absolute top-[4px] right-[4px] z-20 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-white ring-[2px] ring-[#0a0a0c]">
            {badge}
          </span>
        )}
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {show && (
            <motion.div

              className="pointer-events-none fixed z-[10000]"
              style={{ top: pos.top, left: pos.left }}
              initial={{ opacity: 0, x: -8, y: '-50%' }}
              animate={{ opacity: 1, x: 0,  y: '-50%' }}
              exit={{    opacity: 0, x: -4, y: '-50%' }}
              transition={{ duration: 0.13, ease: [0.16, 1, 0.3, 1] }}
            >
              <span className="block rounded-md border border-stroke bg-overlay px-2.5 py-1.5 text-[11.5px] font-medium whitespace-nowrap text-ink shadow-[0_10px_28px_rgba(0,0,0,0.5)]">
                {label}
              </span>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

function AdminIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

export default function IconSidebar() {
  const t              = useT();
  const activeTab      = useUI(s => s.activeTab);
  const setActiveTab   = useUI(s => s.setActiveTab);
  const openSettings   = useUI(s => s.openSettings);
  const openAdminPanel = useUI(s => s.openAdminPanel);
  const { user }       = useAuth();
  const [versionOpen, setVersionOpen] = useState(false);


  return (
    <aside className="flex w-[60px] shrink-0 flex-col items-center py-3.5">
      <nav className="flex flex-1 flex-col items-center gap-1">
        {NAV_ITEMS.map(({ id, Icon, labelKey, bannedDisabled }) => {
          const isDisabled = bannedDisabled && user?.is_banned;
          const label = t(labelKey);
          return (
            <NavBtn
              key={id}
              pill
              Icon={Icon}
              label={isDisabled ? t('layout.navBanned', { label }) : label}
              isActive={activeTab === id}
              onClick={isDisabled ? undefined : () => setActiveTab(id)}
              disabled={isDisabled}
            />
          );
        })}
      </nav>

      <div className="flex flex-col items-center gap-1 pb-1">
        {user?.role === 'admin' && (
          <NavBtn Icon={AdminIcon} label={t('layout.adminPanel')} onClick={openAdminPanel} />
        )}

        <NavBtn Icon={Settings} label={t('layout.settings')}  onClick={() => openSettings({ tab: 'game' })} />
        <button
          onClick={() => setVersionOpen(true)}
          title={t('layout.versionNotes')}
          className="mt-1.5 font-mono text-[9px] font-semibold tracking-[0.08em] text-ink-faint transition-colors hover:text-ink-dim"
        >
          v{APP_VERSION}
        </button>
      </div>

      <VersionLogModal open={versionOpen} onClose={() => setVersionOpen(false)} />
    </aside>
  );
}
