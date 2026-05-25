import type { SensorConfig } from '../lib/sensors';

interface Props {
  sensor: SensorConfig;
  value: number | undefined;
}

const SIZE = 180;
const STROKE = 18;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = Math.PI * RADIUS; // meia circunferência

function colorForValue(value: number, threshold: number): string {
  if (value >= threshold) return '#ef4444';
  if (value >= threshold - 10) return '#f59e0b';
  return '#10b981';
}

export function GaugeTemperature({ sensor, value }: Props) {
  const v = value ?? sensor.min;
  const pct = Math.max(0, Math.min(1, (v - sensor.min) / (sensor.max - sensor.min)));
  const threshold = sensor.alarm?.threshold ?? sensor.max;
  const color = colorForValue(v, threshold);
  const dash = pct * CIRCUMFERENCE;

  return (
    <div className="flex flex-col items-center">
      <svg width={SIZE} height={SIZE / 2 + 12} viewBox={`0 0 ${SIZE} ${SIZE / 2 + 12}`}>
        {/* Trilho */}
        <path
          d={`M ${STROKE / 2} ${SIZE / 2} A ${RADIUS} ${RADIUS} 0 0 1 ${SIZE - STROKE / 2} ${SIZE / 2}`}
          fill="none"
          stroke="#233151"
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        {/* Preenchimento */}
        <path
          d={`M ${STROKE / 2} ${SIZE / 2} A ${RADIUS} ${RADIUS} 0 0 1 ${SIZE - STROKE / 2} ${SIZE / 2}`}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${CIRCUMFERENCE}`}
          style={{ transition: 'stroke-dasharray 0.4s ease-out, stroke 0.4s' }}
        />
      </svg>
      <div className="-mt-6 text-center">
        <div className="font-mono text-4xl font-semibold" style={{ color }}>
          {value !== undefined ? value.toFixed(1) : '—'}
        </div>
        <div className="text-xs text-text-muted">
          min {sensor.min} · max {sensor.max} {sensor.unit}
        </div>
      </div>
    </div>
  );
}
