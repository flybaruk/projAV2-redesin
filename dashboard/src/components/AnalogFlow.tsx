import type { SensorConfig } from '../lib/sensors';

interface Props {
  sensor: SensorConfig;
  value: number | undefined;
}

const SIZE = 200;
const CX = SIZE / 2;
const CY = SIZE / 2 + 10;
const RADIUS = 80;

/** Converte um valor em ângulo (-180° à esquerda, 0° à direita), em radianos. */
function valueToAngle(value: number, min: number, max: number): number {
  const pct = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return Math.PI + pct * Math.PI; // de 180° a 360°
}

function polar(angle: number, r: number): [number, number] {
  return [CX + r * Math.cos(angle), CY + r * Math.sin(angle)];
}

export function AnalogFlow({ sensor, value }: Props) {
  const v = value ?? sensor.min;
  const angle = valueToAngle(v, sensor.min, sensor.max);
  const [tipX, tipY] = polar(angle, RADIUS - 10);

  // Marcações a cada 25%
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const a = Math.PI + t * Math.PI;
    const [x1, y1] = polar(a, RADIUS);
    const [x2, y2] = polar(a, RADIUS - 8);
    const [lx, ly] = polar(a, RADIUS - 22);
    const label = Math.round(sensor.min + t * (sensor.max - sensor.min));
    return { x1, y1, x2, y2, lx, ly, label, key: t };
  });

  return (
    <div className="flex flex-col items-center">
      <svg width={SIZE} height={CY + 10} viewBox={`0 0 ${SIZE} ${CY + 10}`}>
        {/* Arco externo */}
        <path
          d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`}
          fill="none"
          stroke="#233151"
          strokeWidth={3}
        />
        {/* Marcações */}
        {ticks.map((t) => (
          <g key={t.key}>
            <line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="#94a3b8" strokeWidth={2} />
            <text
              x={t.lx}
              y={t.ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="10"
              fill="#94a3b8"
              fontFamily="monospace"
            >
              {t.label}
            </text>
          </g>
        ))}
        {/* Agulha */}
        <line
          x1={CX}
          y1={CY}
          x2={tipX}
          y2={tipY}
          stroke={sensor.color}
          strokeWidth={3}
          strokeLinecap="round"
          style={{ transition: 'x2 0.4s ease-out, y2 0.4s ease-out' }}
        />
        <circle cx={CX} cy={CY} r={6} fill={sensor.color} />
      </svg>
      <div className="-mt-2 text-center">
        <div className="font-mono text-3xl font-semibold" style={{ color: sensor.color }}>
          {value !== undefined ? value.toFixed(1) : '—'}
          <span className="ml-1 text-sm text-text-muted">{sensor.unit}</span>
        </div>
      </div>
    </div>
  );
}
