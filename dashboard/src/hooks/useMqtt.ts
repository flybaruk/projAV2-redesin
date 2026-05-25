import { useEffect, useRef, useState } from 'react';
import mqtt, { type MqttClient } from 'mqtt';
import { SENSOR_LIST, type VariableName } from '../lib/sensors';

const BROKER_URL = import.meta.env.VITE_MQTT_URL ?? `ws://${location.hostname}:9001`;
const TOPIC_FILTER = 'industria/tanque/#';

export interface SensorReading {
  variable: VariableName;
  value: number;
  unit: string;
  topic: string;
  timestamp: string; // ISO do publisher
  receivedAt: number; // performance.now() local
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

const VARIABLE_SET = new Set<string>(SENSOR_LIST.map((s) => s.variable));

export function useMqtt() {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [readings, setReadings] = useState<Partial<Record<VariableName, SensorReading>>>({});
  const [lastPacketAt, setLastPacketAt] = useState<number | null>(null);
  const clientRef = useRef<MqttClient | null>(null);

  useEffect(() => {
    const client = mqtt.connect(BROKER_URL, {
      clientId: `dashboard-${Math.random().toString(16).slice(2, 10)}`,
      reconnectPeriod: 3000,
      clean: true,
    });
    clientRef.current = client;

    client.on('connect', () => {
      setStatus('connected');
      client.subscribe(TOPIC_FILTER);
    });

    client.on('reconnect', () => setStatus('connecting'));
    client.on('close', () => setStatus('disconnected'));
    client.on('error', () => setStatus('error'));

    client.on('message', (_topic, payload) => {
      try {
        const data = JSON.parse(payload.toString()) as {
          variable: string;
          value: number;
          unit: string;
          topic: string;
          timestamp: string;
        };
        if (!VARIABLE_SET.has(data.variable)) return;
        const reading: SensorReading = {
          variable: data.variable as VariableName,
          value: data.value,
          unit: data.unit,
          topic: data.topic,
          timestamp: data.timestamp,
          receivedAt: performance.now(),
        };
        setReadings((prev) => ({ ...prev, [reading.variable]: reading }));
        setLastPacketAt(Date.now());
      } catch (err) {
        console.error('Erro ao parsear mensagem MQTT:', err);
      }
    });

    return () => {
      client.end(true);
      clientRef.current = null;
    };
  }, []);

  return { status, readings, lastPacketAt, brokerUrl: BROKER_URL };
}
