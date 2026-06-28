import React, { useState, useEffect } from 'react';
import { Server, Wifi } from 'lucide-react';
import { useMainLauncherHandle } from '../../hooks/useMainLauncherHandle';

export default function ServerInviteCard({ body }) {
  const launcherHandle = useMainLauncherHandle();
  const launchState = launcherHandle?.launchState || 'idle';
  const [pingData, setPingData] = useState(null);

  let inviteData = null;
  try {
    const jsonStr = body.substring('[SOLARIS_INVITE]'.length);
    inviteData = JSON.parse(jsonStr);
  } catch (e) {
    console.error('[InviteCard] Parse error:', e);
  }

  const name = inviteData?.name || 'Solaris Sunucu';
  const ip = inviteData?.ip || '';
  const fallbackPlayers = inviteData?.players || '0/20';

  let host = ip;
  let port = 25565;
  if (host.includes(':')) {
    const parts = host.split(':');
    host = parts[0];
    port = parseInt(parts[1], 10) || 25565;
  }

  useEffect(() => {
    let active = true;
    const fetchPing = async () => {
      if (!host) return;
      try {
        const fullHost = port && port !== 25565 ? `${host}:${port}` : host;
        const res = await window.electronAPI?.server?.pingHost(fullHost);
        if (active) {
          setPingData(res);
        }
      } catch (e) {
        console.error('[InviteCard] Ping error:', e);
        if (active) {
          setPingData({ online: false });
        }
      }
    };

    fetchPing();
    const interval = setInterval(fetchPing, 20000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [host, port]);

  if (!inviteData) {
    return (
      <span className="text-[12px] italic text-ink-dim px-2 py-1">
        Geçersiz Davet Verisi
      </span>
    );
  }

  const handleJoin = (e) => {
    e.stopPropagation();
    if (launcherHandle?.handlePlayRef?.current && host) {
      launcherHandle.handlePlayRef.current(host, port);
    }
  };

  const getButtonLabel = () => {
    switch (launchState) {
      case 'installing':
        return 'Kuruluyor...';
      case 'launching':
        return 'Başlatılıyor...';
      case 'running':
        return 'Oyun Açık';
      default:
        return 'Katıl';
    }
  };

  const isWorking = launchState !== 'idle';
  const isOnline = pingData ? pingData.online : true; 

  const playerCountStr = pingData && pingData.online
    ? `${pingData.players?.online ?? 0}/${pingData.players?.max ?? 20}`
    : fallbackPlayers;

  return (
    <div className="w-[210px] max-w-full liquid-glass sheen rounded-xl p-3 flex flex-col gap-2.5 transition-all duration-200 border border-white/8 hover:border-white/20 select-none my-1 shadow-2xl hover:shadow-[0_20px_40px_rgba(0,0,0,0.6)] hover:bg-white/3">
      {}
      <div className="flex items-center gap-2">
        {pingData?.icon ? (
          <img
            src={pingData.icon}
            alt={name}
            className="w-9 h-9 rounded-lg object-contain shrink-0 border border-white/8 bg-black/25"
          />
        ) : (
          <div className="w-9 h-9 rounded-lg bg-white/4 border border-white/8 flex items-center justify-center text-ink shrink-0 shadow-inner">
            <Server className="w-4.5 h-4.5 opacity-90 text-silver" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <span className="font-display font-bold text-[12px] text-ink truncate block uppercase tracking-wider leading-tight">
            {name}
          </span>
          <span className="text-[9.5px] text-ink-dim truncate block font-mono mt-0.5 select-all">
            {ip}
          </span>
        </div>
      </div>

      {}
      <div className="flex items-center justify-between text-[10px] bg-white/2 rounded-lg px-2 py-1 border border-white/3">
        <span className="text-ink-dim flex items-center gap-1">
          <Wifi className="w-2.5 h-2.5 text-ink-dim/50" /> Sunucu
        </span>
        {isOnline ? (
          <span className="text-online font-semibold flex items-center gap-1">
            <span className="w-1.25 h-1.25 rounded-full bg-online animate-pulse" />
            {playerCountStr} aktif
          </span>
        ) : (
          <span className="text-danger font-semibold flex items-center gap-1">
            <span className="w-1.25 h-1.25 rounded-full bg-danger" />
            Çevrimdışı
          </span>
        )}
      </div>

      {}
      <button
        onClick={handleJoin}
        disabled={isWorking}
        className={`w-full py-1.5 px-3 rounded-lg font-display font-bold text-[10px] tracking-[0.06em] uppercase border-none cursor-pointer transition-all duration-150 active:scale-[0.98] ${
          isWorking
            ? 'bg-white/10 text-ink-dim cursor-not-allowed'
            : 'bg-frost text-canvas hover:bg-white hover:shadow-[0_0_12px_rgba(255,255,255,0.15)]'
        }`}
      >
        {getButtonLabel()}
      </button>
    </div>
  );
}
