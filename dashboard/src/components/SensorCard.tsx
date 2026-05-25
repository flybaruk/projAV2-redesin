import type { ReactNode } from 'react';
import type { SensorConfig } from '../lib/sensors';
import type { SensorReading } from '../hooks/useMqtt';
import { evaluateAlarm } from '../lib/alarms';

interface Props {
  sensor: SensorConfig;
  reading?: SensorReading;
  children: ReactNode;
}

const BORDER_BY_STATE = {
  ok: 'border-border-card',
  warn: 'border-status-warn',
  alarm: 'border-status-alarm',
};

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour12: false });
  } catch {
    return iso;
  }
}

export function SensorCard({ sensor, reading, children }: Props) {
  const alarm = reading ? evaluateAlarm(sensor, reading.value) : { state: 'ok' as const };
  const borderClass = BORDER_BY_STATE[alarm.state];

  return (
    <article
      className={`flex flex-col rounded-xl border-2 bg-bg-card p-4 shadow-lg transition-colors ${borderClass}`}
    >
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-wider text-text-muted">
          {sensor.label}
        </h2>
        <span className="font-mono text-xs text-text-muted">{sensor.unit}</span>
      </header>

      <div className="flex flex-1 items-center justify-center">{children}</div>

      <footer className="mt-3 space-y-1 border-t border-border-card pt-2 text-xs text-text-muted">
        <div className="flex justify-between">
          <span>Tópico</span>
          <span className="font-mono text-[10px] truncate ml-2" title={sensor.topic}>
            {sensor.topic}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Timestamp</span>
          <span className="font-mono">
            {reading ? formatTimestamp(reading.timestamp) : '—'}
          </span>
        </div>
      </footer>
    </article>
  );
}
