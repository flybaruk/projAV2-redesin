"""Subscriber MQTT — recebe leituras do tópico industria/tanque/# e persiste no Postgres."""
import json
import logging
import os
import signal
import time

import paho.mqtt.client as mqtt
import psycopg
from psycopg import sql

MQTT_HOST = os.getenv("MQTT_HOST", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
MQTT_TOPIC = os.getenv("MQTT_TOPIC", "industria/tanque/#")

PG_HOST = os.getenv("PG_HOST", "localhost")
PG_PORT = int(os.getenv("PG_PORT", "5433"))
PG_USER = os.getenv("PG_USER", "tanque")
PG_PASSWORD = os.getenv("PG_PASSWORD", "tanque123")
PG_DB = os.getenv("PG_DB", "tanque_db")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
log = logging.getLogger("subscriber")

INSERT_SQL = """
    INSERT INTO readings (variable, value, unit, topic, timestamp_sensor)
    VALUES (%s, %s, %s, %s, %s)
"""


def connect_postgres() -> psycopg.Connection:
    """Conecta no Postgres com retry simples (até o container ficar pronto)."""
    dsn = f"host={PG_HOST} port={PG_PORT} user={PG_USER} password={PG_PASSWORD} dbname={PG_DB}"
    for attempt in range(1, 11):
        try:
            conn = psycopg.connect(dsn, autocommit=True)
            log.info(f"Conectado ao Postgres {PG_HOST}:{PG_PORT}/{PG_DB}")
            return conn
        except psycopg.OperationalError as e:
            log.warning(f"Tentativa {attempt}/10 falhou: {e}")
            time.sleep(2)
    raise RuntimeError("Não foi possível conectar ao Postgres")


def on_connect(client, userdata, flags, reason_code, properties=None):
    if reason_code == 0:
        log.info(f"Conectado ao broker {MQTT_HOST}:{MQTT_PORT}")
        client.subscribe(MQTT_TOPIC, qos=0)
        log.info(f"Assinado: {MQTT_TOPIC}")
    else:
        log.error(f"Falha ao conectar no broker: {reason_code}")


def on_disconnect(client, userdata, flags, reason_code, properties=None):
    log.warning(f"Desconectado do broker: {reason_code}")


def make_on_message(conn: psycopg.Connection):
    def on_message(client, userdata, msg):
        try:
            payload = json.loads(msg.payload.decode("utf-8"))
            with conn.cursor() as cur:
                cur.execute(
                    INSERT_SQL,
                    (
                        payload["variable"],
                        payload["value"],
                        payload["unit"],
                        payload["topic"],
                        payload["timestamp"],
                    ),
                )
            log.info(f"GRAVADO {payload['variable']}={payload['value']} {payload['unit']}")
        except Exception as e:
            log.error(f"Erro ao processar mensagem de {msg.topic}: {e}")
    return on_message


def main() -> None:
    conn = connect_postgres()

    client = mqtt.Client(
        callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
        client_id="tanque-subscriber",
    )
    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = make_on_message(conn)

    log.info(f"Conectando em {MQTT_HOST}:{MQTT_PORT}...")
    client.connect(MQTT_HOST, MQTT_PORT, keepalive=60)

    def stop(signum, frame):
        log.info("Sinal recebido, encerrando...")
        client.disconnect()

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)

    try:
        client.loop_forever()
    finally:
        conn.close()
        log.info("Subscriber encerrado.")


if __name__ == "__main__":
    main()
