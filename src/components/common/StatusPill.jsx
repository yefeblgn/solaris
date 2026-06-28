import { useT } from '../../i18n';

const CONFIG = {
  online:      { key: 'misc.status.online',    icon: '💻', textCls: 'text-online', dotCls: 'bg-online shadow-[0_0_4px_#3dd68c]' },
  in_game:     { key: 'misc.status.in_game',   icon: '⛏',  textCls: 'text-ingame', dotCls: 'bg-ingame shadow-[0_0_5px_#60a5fa]' },
  idle:        { key: 'misc.status.idle',      icon: null,  textCls: 'text-idle', dotCls: 'bg-idle' },
  dnd:         { key: 'misc.status.dnd',       icon: null, textCls: 'text-dnd', dotCls: 'bg-dnd' },
  invisible:   { key: 'misc.status.invisible', icon: null,  textCls: 'text-ink-dim', dotCls: 'bg-offline' },
  offline:     { key: 'misc.status.offline',   icon: null,  textCls: 'text-ink-dim', dotCls: 'bg-offline' },
};

export default function StatusPill({ state = 'offline', className = '' }) {
  const t = useT();
  const cfg = CONFIG[state] || CONFIG.offline;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${cfg.textCls} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dotCls}`} />
      {cfg.icon && <span className="text-[11px] leading-none">{cfg.icon}</span>}
      {t(cfg.key)}
    </span>
  );
}
