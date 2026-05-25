import type { SensorConfig } from '../lib/sensors';
import type { SensorReading } from '../hooks/useMqtt';
import { SensorCard } from './SensorCard';
import { GaugeTemperature } from './GaugeTemperature';
import { LevelBar } from './LevelBar';
import { NumericPressure } from './NumericPressure';
import { AnalogFlow } from './AnalogFlow';

interface Props {
  sensor: SensorConfig;
  reading?: SensorReading;
}

export function SensorWidget({ sensor, reading }: Props) {
  const value = reading?.value;

  return (
    <SensorCard sensor={sensor} reading={reading}>
      {sensor.variable === 'temperatura' && <GaugeTemperature sensor={sensor} value={value} />}
      {sensor.variable === 'nivel' && <LevelBar sensor={sensor} value={value} />}
      {sensor.variable === 'pressao' && <NumericPressure sensor={sensor} value={value} />}
      {sensor.variable === 'vazao' && <AnalogFlow sensor={sensor} value={value} />}
    </SensorCard>
  );
}
