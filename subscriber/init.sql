-- Schema do banco para histórico de leituras dos sensores do tanque
-- Executado automaticamente pelo Postgres na primeira inicialização do container

CREATE TABLE IF NOT EXISTS readings (
    id                  BIGSERIAL PRIMARY KEY,
    variable            TEXT        NOT NULL,           -- temperatura, nivel, pressao, vazao
    value               DOUBLE PRECISION NOT NULL,      -- leitura medida
    unit                TEXT        NOT NULL,           -- °C, %, bar, L/min
    topic               TEXT        NOT NULL,           -- industria/tanque/<variavel>
    timestamp_sensor    TIMESTAMPTZ NOT NULL,           -- timestamp gerado pelo publisher
    timestamp_received  TIMESTAMPTZ NOT NULL DEFAULT NOW()  -- chegada no subscriber
);

-- Índice para consultas de histórico por variável (usado pela API /history)
CREATE INDEX IF NOT EXISTS idx_readings_variable_received
    ON readings (variable, timestamp_received DESC);
