import { useEffect, useRef, useState, useCallback } from 'react';
import { voiceCallManager } from './voiceCallManager';
import { voiceRoomManager } from './voiceRoomManager';
import { useVoiceCall } from '../../store/useVoiceCall';

const POLL_MS = 2000;
const HISTORY_LEN = 30; 

export function usePingStats(mode) {
  const [raw, setRaw] = useState({ ping: null, packetLoss: 0, connectionType: 'unknown', status: 'connecting' });
  const [history, setHistory] = useState([]);
  const timerRef = useRef(null);

  const poll = useCallback(async () => {
    try {
      const data = mode === 'call'
        ? await voiceCallManager.getStats()
        : await voiceRoomManager.getStats();
      if (!data) return;

      if (mode === 'call' && useVoiceCall.getState().reconnecting) {
        data.status = 'reconnecting';
      }

      setRaw(data);
      setHistory((prev) => {
        const next = [...prev, data.ping ?? null];
        return next.length > HISTORY_LEN ? next.slice(-HISTORY_LEN) : next;
      });
    } catch {}
  }, [mode]);

  useEffect(() => {
    poll();
    timerRef.current = setInterval(poll, POLL_MS);
    return () => clearInterval(timerRef.current);
  }, [poll]);

  const validHistory = history.filter((v) => v != null && v >= 0);
  const avgPing = validHistory.length > 0
    ? Math.round(validHistory.reduce((a, b) => a + b, 0) / validHistory.length)
    : null;

  return { ...raw, history, avgPing };
}
