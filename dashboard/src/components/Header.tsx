import { useEffect, useState } from 'react';
import type { ConnectionStatus } from '../hooks/useMqtt';

interface Props {
  status: ConnectionStatus;
  lastPacketAt: number | null;
  brokerUrl: string;
}

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'Conectando...',
  connected: 'Broker conectado',
  disconnected: 'Broker desconectado',
  error: 'Erro de conexão',
};

const STATUS_COLOR: Record<ConnectionStatus, string> = {
  connecting: 'bg-status-warn',
  connected: 'bg-status-ok',
  disconnected: 'bg-status-alarm',
  error: 'bg-status-alarm',
};

function formatAgo(ms: number): string {
  const sec = Math.floor(ms / 1000);
  if (sec < 2) return 'agora';
  if (sec < 60) return `${sec}s atrás`;
  return `${Math.floor(sec / 60)}min atrás`;
}

export function Header({ status, lastPacketAt, brokerUrl }: Props) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const ago = lastPacketAt ? formatAgo(now - lastPacketAt) : '—';

  return (
    <header className="bg-bg-card border-b border-border-card px-4 py-3 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary sm:text-2xl">
            Monitoramento Tanque Industrial
          </h1>
          <p className="text-xs text-text-muted">
            Broker MQTT · <span className="font-mono">{brokerUrl}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-full bg-bg-elev px-3 py-1.5">
            <span className={`live-dot inline-block h-2.5 w-2.5 rounded-full ${STATUS_COLOR[status]}`} />
            <span className="text-sm">{STATUS_TEXT[status]}</span>
          </div>
          <div className="rounded-full bg-bg-elev px-3 py-1.5 text-sm">
            <span className="text-text-muted">Último pacote:</span>{' '}
            <span className="font-mono">{ago}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
