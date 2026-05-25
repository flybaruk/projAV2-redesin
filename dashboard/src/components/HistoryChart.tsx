import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import type { SensorConfig } from '../lib/sensors';
import type { SeriesPoint } from '../hooks/useSeries';

interface Props {
  sensor: SensorConfig;
  data: SeriesPoint[];
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString('pt-BR', { hour12: false });
}

export function HistoryChart({ sensor, data }: Props) {
  return (
    <article className="rounded-xl border border-border-card bg-bg-card p-4">
      <header className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium uppercase tracking-wider text-text-muted">
          {sensor.label} · histórico
        </h3>
        <span className="font-mono text-xs text-text-muted">{sensor.unit}</span>
      </header>
      <div className="h-48 sm:h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 8, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="#233151" strokeDasharray="3 3" />
            <XAxis
              dataKey="t"
              tickFormatter={formatTime}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              minTickGap={50}
            />
            <YAxis
              domain={[sensor.min, sensor.max]}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              width={40}
            />
            <Tooltip
              labelFormatter={(t) => formatTime(Number(t))}
              formatter={(v) => [`${Number(v).toFixed(2)} ${sensor.unit}`, sensor.label]}
              contentStyle={{ backgroundColor: '#1b2640', border: '1px solid #233151', borderRadius: 8 }}
              labelStyle={{ color: '#e6edf6' }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={sensor.color}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
