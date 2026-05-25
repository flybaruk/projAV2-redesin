export type VariableName = 'temperatura' | 'nivel' | 'pressao' | 'vazao';

export interface SensorConfig {
  variable: VariableName;
  label: string;
  unit: string;
  topic: string;
  min: number;
  max: number;
  /** cor principal pra UI */
  color: string;
  /** limites de alarme (avaliados em lib/alarms.ts) */
  alarm?: {
    type: 'above' | 'below';
    threshold: number;
    severity: 'warn' | 'alarm';
    sound?: boolean;
  };
}

export const TOPIC_PREFIX = 'industria/tanque';

export const SENSORS: Record<VariableName, SensorConfig> = {
  temperatura: {
    variable: 'temperatura',
    label: 'Temperatura',
    unit: '°C',
    topic: `${TOPIC_PREFIX}/temperatura`,
    min: 20,
    max: 90,
    color: '#ef4444',
    alarm: { type: 'above', threshold: 80, severity: 'alarm' },
  },
  nivel: {
    variable: 'nivel',
    label: 'Nível',
    unit: '%',
    topic: `${TOPIC_PREFIX}/nivel`,
    min: 0,
    max: 100,
    color: '#3b82f6',
    alarm: { type: 'below', threshold: 20, severity: 'warn' },
  },
  pressao: {
    variable: 'pressao',
    label: 'Pressão',
    unit: 'bar',
    topic: `${TOPIC_PREFIX}/pressao`,
    min: 0,
    max: 10,
    color: '#f59e0b',
    alarm: { type: 'above', threshold: 8, severity: 'alarm', sound: true },
  },
  vazao: {
    variable: 'vazao',
    label: 'Vazão',
    unit: 'L/min',
    topic: `${TOPIC_PREFIX}/vazao`,
    min: 0,
    max: 200,
    color: '#10b981',
  },
};

export const SENSOR_LIST: SensorConfig[] = Object.values(SENSORS);
