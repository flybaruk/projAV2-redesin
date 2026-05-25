import type { SensorConfig } from '../lib/sensors';

interface Props {
  sensor: SensorConfig;
  value: number | undefined;
}

export function LevelBar({ sensor, value }: Props) {
  const v = value ?? sensor.min;
  const pct = Math.max(0, Math.min(100, ((v - sensor.min) / (sensor.max - sensor.min)) * 100));
  const isLow = sensor.alarm && v < sensor.alarm.threshold;
  const fillColor = isLow ? '#f59e0b' : sensor.color;

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-44 w-16 overflow-hidden rounded-lg border border-border-card bg-bg-elev">
        <div
          className="absolute inset-x-0 bottom-0 transition-all duration-400 ease-out"
          style={{
            height: `${pct}%`,
            background: `linear-gradient(180deg, ${fillColor}cc 0%, ${fillColor} 100%)`,
          }}
        />
        {/* Marcações */}
        {[25, 50, 75].map((m) => (
          <div
            key={m}
            className="absolute inset-x-0 border-t border-border-card/60"
            style={{ bottom: `${m}%` }}
          />
        ))}
      </div>
      <div>
        <div className="font-mono text-4xl font-semibold" style={{ color: fillColor }}>
          {value !== undefined ? value.toFixed(1) : '—'}
          <span className="ml-1 text-lg text-text-muted">{sensor.unit}</span>
        </div>
        <div className="mt-1 text-xs text-text-muted">
          min {sensor.min} · max {sensor.max}
        </div>
      </div>
    </div>
  );
}
