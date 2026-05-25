import type { SensorConfig } from '../lib/sensors';

interface Props {
  sensor: SensorConfig;
  value: number | undefined;
}

export function NumericPressure({ sensor, value }: Props) {
  const threshold = sensor.alarm?.threshold ?? sensor.max;
  const overLimit = value !== undefined && value > threshold;
  const color = overLimit ? '#ef4444' : sensor.color;

  return (
    <div className="flex flex-col items-center">
      <div
        className="font-mono text-6xl font-bold tabular-nums transition-colors duration-300 sm:text-7xl"
        style={{ color }}
      >
        {value !== undefined ? value.toFixed(2) : '—'}
      </div>
      <div className="mt-1 text-lg text-text-muted">{sensor.unit}</div>
      <div className="mt-3 flex items-center gap-2 text-xs">
        <span className="text-text-muted">limite:</span>
        <span className="font-mono">{threshold} {sensor.unit}</span>
      </div>
    </div>
  );
}
