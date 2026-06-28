import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Server } from '../../icons/index';
import { useServers } from '../../store/useServers';
import ServerWizard from './ServerWizard';
import ServerDashboard from './ServerDashboard';
import { useT } from '../../i18n';

function StatusPill({ status }) {
  const t = useT();
  const labels = { running: t('servers.local.status.running'), starting: t('servers.local.status.starting'), stopped: t('servers.local.status.stopped') };
  const clsMap = {
    running: 'text-online',
    starting: 'text-idle',
    stopped: 'text-ink-dim',
  };
  const dotMap = {
    running: 'bg-online shadow-[0_0_8px_var(--color-online)]',
    starting: 'bg-idle shadow-[0_0_8px_var(--color-idle)]',
    stopped: 'bg-offline',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${clsMap[status] || 'text-ink-dim'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotMap[status] || 'bg-offline'}`} />
      {labels[status] || status}
    </span>
  );
}

export default function LocalServersPanel({ onPlay, launchState }) {
  const t = useT();
  const servers = useServers((s) => s.servers);
  const consoleData = useServers((s) => s.console);
  const hydrate = useServers((s) => s.hydrate);
  const unsubscribe = useServers((s) => s.unsubscribe);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    hydrate();
    return () => unsubscribe();
  }, [hydrate, unsubscribe]);

  const active = activeId ? servers.find((s) => s.id === activeId) : null;

  if (active) {
    return (
      <>
        <ServerDashboard
          serverId={active.id}
          onClose={() => setActiveId(null)}
          onPlay={onPlay}
          launchState={launchState}
        />
      </>
    );
  }

  return (
    <div className="p-6 pb-9 flex flex-col gap-4.5 overflow-y-auto flex-1">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[18px] font-extrabold text-ink tracking-wide">{t('servers.local.title')}</h2>
          <span className="block text-[12.5px] text-ink-dim mt-0.5">{t('servers.local.subtitle')}</span>
        </div>
        <button className="inline-flex items-center gap-2 h-9 px-4 bg-frost text-canvas border-none rounded-lg text-[13px] font-bold cursor-pointer transition-colors hover:bg-white" onClick={() => setWizardOpen(true)}>
          <Plus size={16} /> {t('servers.local.newServer')}
        </button>
      </div>

      {servers.length === 0 ? (
        <div className="p-8 border border-dashed border-stroke-strong rounded-xl text-center text-ink-dim flex flex-col items-center justify-center">
          <Server size={28} style={{ opacity: 0.4, marginBottom: 10 }} />
          <div>{t('servers.local.empty')}</div>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
          {servers.map((srv) => {
            const status = consoleData[srv.id]?.status || srv.status || 'stopped';
            return (
              <motion.div
                key={srv.id}
                className="flex flex-col gap-2.5 p-3.5 bg-white/3 border border-stroke rounded-xl cursor-pointer transition-all hover:bg-white/5 hover:border-stroke-strong"
                whileHover={{ y: -2 }}
                onClick={() => setActiveId(srv.id)}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div>
                    <div className="text-[14px] font-bold text-ink">{srv.name}</div>
                    <div className="text-[11.5px] text-ink-dim">{srv.engine} · {srv.mcVersion}</div>
                  </div>
                  <StatusPill status={status} />
                </div>
                <div className="text-[11px] text-ink-dim font-mono">
                  {t('servers.local.ramLine', { ram: srv.ramGb, max: srv.maxPlayers || 20 })}
                  {srv.tunnel && (
                    <>{' '}· <strong className="text-silver">{srv.tunnel.public_host}</strong></>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {wizardOpen && (
          <ServerWizard
            onClose={() => setWizardOpen(false)}
            onCreated={(srv) => {
              setWizardOpen(false);
              if (srv?.id) setActiveId(srv.id);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
