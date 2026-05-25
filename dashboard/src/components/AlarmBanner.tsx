import { useEffect } from 'react';
import { SENSOR_LIST } from '../lib/sensors';
import { evaluateAlarm, playBeep } from '../lib/alarms';
import type { SensorReading } from '../hooks/useMqtt';
import type { VariableName } from '../lib/sensors';

interface Props {
  readings: Partial<Record<VariableName, SensorReading>>;
}

export function AlarmBanner({ readings }: Props) {
  const active = SENSOR_LIST.map((sensor) => {
    const reading = readings[sensor.variable];
    if (!reading) return null;
    const result = evaluateAlarm(sensor, reading.value);
    if (result.state === 'ok') return null;
    return { sensor, result };
  }).filter((x): x is NonNullable<typeof x> => x !== null);

  useEffect(() => {
    if (active.some((a) => a.result.sound)) {
      playBeep();
    }
  }, [active]);

  if (active.length === 0) {
    return (
      <div className="rounded-lg border border-status-ok/40 bg-status-ok/10 px-4 py-2 text-sm text-status-ok">
        ✓ Sistema operando dentro dos limites
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {active.map(({ sensor, result }) => {
        const isAlarm = result.state === 'alarm';
        const baseClass = isAlarm
          ? 'border-status-alarm/60 bg-status-alarm/15 text-status-alarm'
          : 'border-status-warn/60 bg-status-warn/15 text-status-warn';
        const pulse = isAlarm ? 'animate-pulse' : '';
        return (
          <div
            key={sensor.variable}
            className={`flex items-center gap-3 rounded-lg border px-4 py-2 text-sm ${baseClass} ${pulse}`}
          >
            <span className="text-lg">{isAlarm ? '⚠' : '⚠'}</span>
            <span className="font-medium uppercase tracking-wide">
              {isAlarm ? 'Alarme' : 'Aviso'}
            </span>
            <span className="flex-1">{result.message}</span>
          </div>
        );
      })}
    </div>
  );
}
