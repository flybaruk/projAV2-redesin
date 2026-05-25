import { useEffect, useState } from 'react';
import { fetchHistory } from '../lib/api';
import type { SensorReading } from './useMqtt';
import type { VariableName } from '../lib/sensors';

export interface SeriesPoint {
  t: number; // epoch ms
  value: number;
}

const MAX_POINTS = 60;

/**
 * Para cada variável: começa com histórico do banco (via API) e depois
 * vai recebendo pontos novos do MQTT. Mantém os últimos MAX_POINTS pontos.
 */
export function useSeries(reading: SensorReading | undefined, variable: VariableName) {
  const [points, setPoints] = useState<SeriesPoint[]>([]);

  // Carga inicial via API
  useEffect(() => {
    let cancelled = false;
    fetchHistory(variable, MAX_POINTS)
      .then((rows) => {
        if (cancelled) return;
        const initial = rows.map<SeriesPoint>((r) => ({
          t: new Date(r.timestamp_sensor).getTime(),
          value: r.value,
        }));
        setPoints(initial);
      })
      .catch((err) => console.warn(`Histórico inicial de ${variable} indisponível:`, err));
    return () => {
      cancelled = true;
    };
  }, [variable]);

  // Append em tempo real
  useEffect(() => {
    if (!reading) return;
    const t = new Date(reading.timestamp).getTime();
    setPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.t === t) return prev; // dedupe (retained delivery)
      const next = [...prev, { t, value: reading.value }];
      return next.length > MAX_POINTS ? next.slice(next.length - MAX_POINTS) : next;
    });
  }, [reading]);

  return points;
}
