import type { SensorConfig } from './sensors';

export type AlarmState = 'ok' | 'warn' | 'alarm';

export interface AlarmEvaluation {
  state: AlarmState;
  message?: string;
  sound: boolean;
}

export function evaluateAlarm(sensor: SensorConfig, value: number): AlarmEvaluation {
  const alarm = sensor.alarm;
  if (!alarm) return { state: 'ok', sound: false };

  const triggered =
    alarm.type === 'above' ? value > alarm.threshold : value < alarm.threshold;

  if (!triggered) return { state: 'ok', sound: false };

  const op = alarm.type === 'above' ? '>' : '<';
  return {
    state: alarm.severity,
    message: `${sensor.label} ${op} ${alarm.threshold} ${sensor.unit} (atual: ${value.toFixed(2)})`,
    sound: alarm.sound ?? false,
  };
}

/** Beep curto via Web Audio API. Não precisa de arquivo de áudio. */
let audioCtx: AudioContext | null = null;
let lastBeep = 0;

export function playBeep(frequency = 880, durationMs = 250): void {
  // Throttle: não toca mais de 1×/s
  const now = Date.now();
  if (now - lastBeep < 1000) return;
  lastBeep = now;

  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    /* navegadores podem bloquear até a primeira interação do usuário */
  }
}
