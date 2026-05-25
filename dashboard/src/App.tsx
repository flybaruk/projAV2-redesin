import { useMqtt } from './hooks/useMqtt';
import { useSeries } from './hooks/useSeries';
import { SENSORS, SENSOR_LIST } from './lib/sensors';
import { Header } from './components/Header';
import { SensorWidget } from './components/SensorWidget';
import { HistoryChart } from './components/HistoryChart';
import { AlarmBanner } from './components/AlarmBanner';

function App() {
  const { status, readings, lastPacketAt, brokerUrl } = useMqtt();

  // Históricos das 4 variáveis (alimentados por API no boot + MQTT em tempo real)
  const temperatureSeries = useSeries(readings.temperatura, 'temperatura');
  const levelSeries = useSeries(readings.nivel, 'nivel');
  const pressureSeries = useSeries(readings.pressao, 'pressao');
  const flowSeries = useSeries(readings.vazao, 'vazao');

  return (
    <div className="min-h-full flex flex-col">
      <Header status={status} lastPacketAt={lastPacketAt} brokerUrl={brokerUrl} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 sm:px-6 sm:py-6">
        <section className="mb-4">
          <AlarmBanner readings={readings} />
        </section>

        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {SENSOR_LIST.map((sensor) => (
            <SensorWidget
              key={sensor.variable}
              sensor={sensor}
              reading={readings[sensor.variable]}
            />
          ))}
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <HistoryChart sensor={SENSORS.temperatura} data={temperatureSeries} />
          <HistoryChart sensor={SENSORS.nivel} data={levelSeries} />
          <HistoryChart sensor={SENSORS.pressao} data={pressureSeries} />
          <HistoryChart sensor={SENSORS.vazao} data={flowSeries} />
        </section>

        <footer className="mt-6 text-center text-xs text-text-muted">
          Universidade SENAI CIMATEC · Sistema IoT com MQTT para Monitoramento Industrial
        </footer>
      </main>
    </div>
  );
}

export default App;
