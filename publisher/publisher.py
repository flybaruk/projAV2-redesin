"""Publisher MQTT — publica leituras dos sensores simulados a cada 1s.

Tópicos: industria/tanque/<temperatura|nivel|pressao|vazao>
Payload JSON contém: variable, value, unit, topic, timestamp (ISO 8601 UTC).
"""
import json
import logging
import os
import signal
import time
from datetime import datetime, timezone

import paho.mqtt.client as mqtt

from sensors import build_sensors

BROKER_HOST = os.getenv("MQTT_HOST", "localhost")
BROKER_PORT = int(os.getenv("MQTT_PORT", "1883"))
TOPIC_PREFIX = os.getenv("MQTT_TOPIC_PREFIX", "industria/tanque")
PUBLISH_INTERVAL = float(os.getenv("PUBLISH_INTERVAL", "1.0"))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
log = logging.getLogger("publisher")


def on_connect(client, userdata, flags, reason_code, properties=None):
    if reason_code == 0:
        log.info(f"Conectado ao broker {BROKER_HOST}:{BROKER_PORT}")
    else:
        log.error(f"Falha ao conectar: reason_code={reason_code}")


def on_disconnect(client, userdata, flags, reason_code, properties=None):
    log.warning(f"Desconectado do broker: {reason_code}")


def main() -> None:
    sensors = build_sensors()

    client = mqtt.Client(
        callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
        client_id="tanque-publisher",
    )
    client.on_connect = on_connect
    client.on_disconnect = on_disconnect

    log.info(f"Conectando em {BROKER_HOST}:{BROKER_PORT}...")
    client.connect(BROKER_HOST, BROKER_PORT, keepalive=60)
    client.loop_start()

    running = True

    def stop(signum, frame):
        nonlocal running
        log.info("Sinal recebido, encerrando...")
        running = False

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)

    try:
        while running:
            timestamp = datetime.now(timezone.utc).isoformat()
            for sensor in sensors:
                topic = f"{TOPIC_PREFIX}/{sensor.name}"
                value = sensor.step()
                payload = {
                    "variable": sensor.name,
                    "value": value,
                    "unit": sensor.unit,
                    "topic": topic,
                    "timestamp": timestamp,
                }
                client.publish(topic, json.dumps(payload), qos=0, retain=True)
                log.info(f"{topic} -> {value} {sensor.unit}")
            time.sleep(PUBLISH_INTERVAL)
    finally:
        client.loop_stop()
        client.disconnect()
        log.info("Publisher encerrado.")


if __name__ == "__main__":
    main()
