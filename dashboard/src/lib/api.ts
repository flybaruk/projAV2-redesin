import type { VariableName } from './sensors';

const API_BASE = import.meta.env.VITE_API_BASE ?? `http://${location.hostname}:8000`;

export interface Reading {
  id: number;
  variable: VariableName;
  value: number;
  unit: string;
  topic: string;
  timestamp_sensor: string;
  timestamp_received: string;
}

export async function fetchHistory(variable: VariableName, limit = 60): Promise<Reading[]> {
  const url = `${API_BASE}/history?variable=${variable}&limit=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API /history falhou: ${res.status}`);
  return res.json();
}
