# Sistema IoT com MQTT para Monitoramento Industrial

**Disciplina:** Redes Industriais — Projeto Unidade II
**Instituição:** Universidade SENAI CIMATEC
**Cenário:** monitoramento remoto de um tanque industrial (temperatura, nível, pressão, vazão) em tempo real, com persistência histórica e dashboards supervisórios para PC e celular.

---

## 1. Arquitetura do sistema

O sistema é composto por seis serviços que se comunicam exclusivamente através do broker MQTT (mensageria pub/sub) e de uma API REST de histórico:

```
   ┌────────────────────────────┐
   │   Sensores simulados       │
   │   (publisher/sensors.py)   │
   └─────────────┬──────────────┘
                 │
                 ▼
   ┌────────────────────────────┐
   │   Publisher MQTT           │   1 mensagem/s por sensor
   │   (publisher/publisher.py) │
   └─────────────┬──────────────┘
                 │ TCP 1883
                 ▼
   ┌────────────────────────────────────────────────────────────┐
   │                  Broker MQTT (Mosquitto v2)                │
   │  listener 1883 (MQTT/TCP)   listener 9001 (MQTT/WebSocket) │
   └────────┬────────────────────────────────────────┬──────────┘
            │ TCP 1883                               │ WebSocket 9001
            ▼                                        ▼
   ┌────────────────────────┐           ┌───────────────────────────┐
   │  Subscriber Python     │           │  Dashboard React          │
   │  (subscriber.py)       │           │  (PC + Mobile responsivo) │
   └──────────┬─────────────┘           └─────────────▲─────────────┘
              │ INSERT                                │ HTTP /history
              ▼                                       │
   ┌────────────────────────┐           ┌─────────────┴─────────────┐
   │ PostgreSQL (Docker)    │◄──────────│   API FastAPI (Python)    │
   │ porta 5433 no host     │  SELECT   │   GET /history, /latest   │
   └────────────────────────┘           └───────────────────────────┘
```

| Camada | Tecnologia | Diretório |
|---|---|---|
| Sensores + Publisher | Python 3 + paho-mqtt | [`publisher/`](publisher/) |
| Broker | Eclipse Mosquitto 2 (Docker) | [`mosquitto/config/`](mosquitto/config/) |
| Subscriber (persistência) | Python 3 + paho-mqtt + psycopg | [`subscriber/`](subscriber/) |
| Banco de dados | PostgreSQL 16 (Docker) | imagem `postgres:16-alpine` |
| API de histórico | FastAPI + uvicorn + psycopg_pool | [`api/`](api/) |
| Dashboard | React 19 + Vite + TypeScript + Tailwind v4 + MQTT.js + Recharts | [`dashboard/`](dashboard/) |

---

## 2. Descrição dos sensores

Os sensores são **simulados** em Python ([`publisher/sensors.py`](publisher/sensors.py)). Cada um mantém um estado interno (valor "real") que evolui por *random walk* com limites; a leitura medida adiciona um ruído gaussiano pra simular imprecisão de medição.

| Sensor | Faixa nominal | Valor inicial | Drift/tick | Ruído σ | Alarme |
|---|---|---|---|---|---|
| Temperatura | 20 °C — 90 °C | 65,0 °C | ±0,8 °C | 0,3 °C | **> 80 °C** (crítico) |
| Nível | 0 % — 100 % | 70,0 % | ±0,5 % | 0,2 % | **< 20 %** (aviso) |
| Pressão | 0 bar — 10 bar | 4,5 bar | ±0,2 bar | 0,05 bar | **> 8 bar** (crítico + som) |
| Vazão | 0 L/min — 200 L/min | 120,0 L/min | ±5,0 L/min | 1,0 L/min | — |

**Frequência de publicação:** 1 mensagem por sensor a cada 1 segundo (`PUBLISH_INTERVAL=1.0`).

---

## 3. Tópicos MQTT

| Tópico | Sensor | QoS | Retained |
|---|---|---|---|
| `industria/tanque/temperatura` | Temperatura | 0 | Sim |
| `industria/tanque/nivel` | Nível | 0 | Sim |
| `industria/tanque/pressao` | Pressão | 0 | Sim |
| `industria/tanque/vazao` | Vazão | 0 | Sim |

**Payload JSON publicado:**

```json
{
  "variable": "temperatura",
  "value": 64.9,
  "unit": "°C",
  "topic": "industria/tanque/temperatura",
  "timestamp": "2026-05-20T22:43:18.327813+00:00"
}
```

O payload carrega **nome da variável, valor, unidade, tópico e timestamp ISO 8601 UTC**, atendendo aos requisitos da Parte 3 do enunciado.

**Por que `retain=True`?** Quando o dashboard se conecta, recebe imediatamente a última leitura de cada tópico — sem precisar esperar 1 segundo pelo próximo ciclo de publicação.

**Por que QoS 0?** Telemetria de alta frequência: a perda eventual de uma amostra a cada 1 Hz não compromete o monitoramento, e QoS 0 reduz o overhead do broker.

---

## 4. Códigos

### 4.1. Estrutura de pastas

```
projAV2/
├── docker-compose.yml         # Mosquitto + Postgres
├── mosquitto/config/
│   └── mosquitto.conf         # listeners TCP + WebSocket
├── publisher/                 # simulador + publisher MQTT (Python)
│   ├── sensors.py
│   ├── publisher.py
│   └── requirements.txt
├── subscriber/                # subscriber MQTT → Postgres (Python)
│   ├── init.sql               # CREATE TABLE readings
│   ├── subscriber.py
│   └── requirements.txt
├── api/                       # FastAPI — endpoints /health /latest /history
│   ├── main.py
│   └── requirements.txt
└── dashboard/                 # React + Vite responsivo
    ├── index.html
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── index.css           # tema Tailwind v4
        ├── lib/
        │   ├── sensors.ts      # config de cada sensor + alarmes
        │   ├── alarms.ts       # avaliação + beep via Web Audio API
        │   └── api.ts          # cliente da API REST
        ├── hooks/
        │   ├── useMqtt.ts      # conexão MQTT via WebSocket
        │   └── useSeries.ts    # série histórica (API + tempo real)
        └── components/
            ├── Header.tsx              # título + status do broker
            ├── AlarmBanner.tsx         # banners coloridos + som
            ├── SensorCard.tsx          # wrapper com unidade/tópico/timestamp
            ├── SensorWidget.tsx        # escolhe o widget por variável
            ├── GaugeTemperature.tsx    # gauge semicircular
            ├── LevelBar.tsx            # barra vertical
            ├── NumericPressure.tsx     # número grande
            ├── AnalogFlow.tsx          # medidor analógico com agulha
            └── HistoryChart.tsx        # gráfico histórico (Recharts)
```

### 4.2. Trechos principais

**Random walk + ruído** ([`publisher/sensors.py`](publisher/sensors.py)):

```python
def step(self) -> float:
    self.value += random.uniform(-self.drift, self.drift)
    self.value = max(self.min_value, min(self.max_value, self.value))
    measured = self.value + random.gauss(0, self.noise)
    measured = max(self.min_value, min(self.max_value, measured))
    return round(measured, 2)
```

**Publicação MQTT** ([`publisher/publisher.py`](publisher/publisher.py)):

```python
payload = {
    "variable": sensor.name,
    "value": value,
    "unit": sensor.unit,
    "topic": topic,
    "timestamp": timestamp,
}
client.publish(topic, json.dumps(payload), qos=0, retain=True)
```

**Schema Postgres** ([`subscriber/init.sql`](subscriber/init.sql)):

```sql
CREATE TABLE IF NOT EXISTS readings (
    id                  BIGSERIAL PRIMARY KEY,
    variable            TEXT        NOT NULL,
    value               DOUBLE PRECISION NOT NULL,
    unit                TEXT        NOT NULL,
    topic               TEXT        NOT NULL,
    timestamp_sensor    TIMESTAMPTZ NOT NULL,
    timestamp_received  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_readings_variable_received
    ON readings (variable, timestamp_received DESC);
```

**Endpoint de histórico** ([`api/main.py`](api/main.py)):

```python
@app.get("/history", response_model=list[Reading])
def history(variable: Variable, limit: int = Query(100, ge=1, le=1000)):
    sql = """
        SELECT id, variable, value, unit, topic, timestamp_sensor, timestamp_received
        FROM readings
        WHERE variable = %s
        ORDER BY timestamp_received DESC
        LIMIT %s
    """
    with pool.connection() as conn, conn.cursor() as cur:
        cur.execute(sql, (variable, limit))
        rows = cur.fetchall()
    rows.reverse()
    return [_row_to_reading(r) for r in rows]
```

**Hook MQTT via WebSocket** ([`dashboard/src/hooks/useMqtt.ts`](dashboard/src/hooks/useMqtt.ts)):

```ts
const client = mqtt.connect(BROKER_URL, {
  clientId: `dashboard-${Math.random().toString(16).slice(2, 10)}`,
  reconnectPeriod: 3000,
});
client.on('connect', () => {
  setStatus('connected');
  client.subscribe('industria/tanque/#');
});
client.on('message', (_topic, payload) => {
  const data = JSON.parse(payload.toString());
  setReadings((prev) => ({ ...prev, [data.variable]: { ...data, receivedAt: performance.now() } }));
});
```

---

## 5. Prints das telas

> Os prints devem ser capturados após executar o sistema (ver seção 8) e salvos em [`docs/screenshots/`](docs/screenshots/) com os nomes abaixo:

| Arquivo | Conteúdo | Observações |
|---|---|---|
| `01-dashboard-pc.png` | Visão geral no PC, broker conectado, sem alarmes | Janela do navegador em 1366×768 ou maior |
| `02-dashboard-mobile.png` | Mesma tela no celular | Use DevTools (modo responsivo) ou celular real na mesma Wi-Fi |
| `03-alarme-temperatura.png` | Banner vermelho com Temperatura > 80 °C | Aguarde o random walk subir ou reduza o `threshold` temporariamente |
| `04-alarme-nivel.png` | Banner amarelo com Nível < 20 % | Idem |
| `05-graficos-historicos.png` | Os 4 gráficos com mais de 1 min de histórico | Deixe o publisher rodar um pouco antes |
| `06-broker-desconectado.png` | Bolinha vermelha "Broker desconectado" | Pare o Mosquitto com `docker compose stop mosquitto` |
| `07-postgres-readings.png` | Tabela `readings` populada | Captura do output de `psql -c "SELECT * FROM readings LIMIT 20;"` |
| `08-arquitetura-fluxograma.png` | Fluxograma da seção 6 exportado como imagem | Mermaid renderizado em PNG ou print do diagrama |

Para inseri-los no relatório técnico, use a referência:

```markdown
![Dashboard PC](docs/screenshots/01-dashboard-pc.png)
```

---

## 6. Fluxograma

Diagrama em sintaxe **Mermaid** (renderiza nativamente no GitHub e VS Code com a extensão "Markdown Preview Mermaid Support"):

```mermaid
flowchart TB
    subgraph Producao[Camada de Produção de Dados]
        S1[Sensor Temperatura<br/>20-90 °C]
        S2[Sensor Nível<br/>0-100 %]
        S3[Sensor Pressão<br/>0-10 bar]
        S4[Sensor Vazão<br/>0-200 L/min]
        PUB[Publisher Python<br/>publisher.py<br/>1 msg/s]
        S1 --> PUB
        S2 --> PUB
        S3 --> PUB
        S4 --> PUB
    end

    subgraph Mensageria[Camada de Mensageria]
        BROKER[Broker MQTT<br/>Mosquitto v2<br/>TCP:1883 · WS:9001]
    end

    subgraph Persistencia[Camada de Persistência]
        SUB[Subscriber Python<br/>subscriber.py]
        DB[(PostgreSQL<br/>tabela readings)]
        API[API FastAPI<br/>GET /history<br/>GET /latest]
    end

    subgraph Consumo[Camada de Consumo - Dashboards]
        WEB[Dashboard React<br/>responsivo PC + Mobile]
        BROWSER1[Browser PC]
        BROWSER2[Browser Celular]
    end

    PUB -->|publish<br/>JSON| BROKER
    BROKER -->|subscribe<br/>industria/tanque/#| SUB
    SUB -->|INSERT| DB
    API -->|SELECT| DB
    BROKER -.WebSocket.-> WEB
    API -->|HTTP REST| WEB
    WEB --> BROWSER1
    WEB --> BROWSER2

    style Producao fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style Mensageria fill:#7c2d12,stroke:#ea580c,color:#fff
    style Persistencia fill:#14532d,stroke:#16a34a,color:#fff
    style Consumo fill:#581c87,stroke:#a855f7,color:#fff
```

### Fluxo de uma mensagem (do sensor ao gráfico)

```
 t=0,000 s   Publisher gera leitura via Sensor.step()
 t=0,001 s   Empacota JSON e chama client.publish(topic, payload, retain=True)
 t=0,002 s   Mosquitto recebe e armazena retained
 t=0,003 s   Mosquitto distribui para TODOS os subscribers do filtro
                ├── Subscriber Python  → INSERT em readings (autocommit)
                └── Dashboard (WebSocket) → setReadings() → re-render
 t=0,004 s   useSeries acrescenta o ponto à série, Recharts re-desenha
 t=0,005 s   AlarmBanner avalia evaluateAlarm() e (se necessário) playBeep()
```

---

## 7. Dificuldades encontradas

| # | Problema | Diagnóstico | Solução |
|---|---|---|---|
| 1 | Porta 5432 já alocada ao subir o Compose | Outro container Postgres (`projportal-postgres-dev`) já estava rodando | Mapear o Postgres deste projeto para **5433** no host (dentro do Docker continua 5432) |
| 2 | `subscriber/init.sql` virou diretório (root-owned) | O Compose montou o arquivo como bind antes do arquivo existir; Docker criou um diretório no lugar | Parar o Postgres, `sudo rm -rf` no diretório, criar o `.sql` real e recriar o container com `docker volume rm` para reexecutar o script de init |
| 3 | `init.sql` não rodou na 2ª subida do Postgres | O `docker-entrypoint-initdb.d` só executa quando o volume de dados está vazio | `docker volume rm projav2_postgres_data` antes do `docker compose up -d postgres` |
| 4 | Mosquitto v2 recusava conexões | Diferente da v1, a v2 exige `allow_anonymous true` explícito quando não há `passwd_file` configurado | Adicionar diretiva no `mosquitto.conf` |
| 5 | Browser não conecta no broker | Browsers não falam MQTT puro (TCP), apenas WebSocket | Configurar **segundo listener** no Mosquitto: `listener 9001 / protocol websockets` |
| 6 | Erros de tipo no `Tooltip` do Recharts | Os formatters do Recharts esperam `ValueType` (genérico) em vez de `number` | Trocar assinaturas explícitas por `(t) => formatTime(Number(t))` |
| 7 | Beep do alarme não tocava | Navegadores bloqueiam `AudioContext.start()` antes da primeira interação do usuário | Documentar comportamento; o som passa a funcionar após qualquer clique na página |
| 8 | Subscriber falhava no startup | O subscriber subia antes do Postgres aceitar conexões | Loop de retry (10×, 2 s entre tentativas) na função `connect_postgres()` |
| 9 | Mensagens duplicadas no gráfico após reconexão | O broker entrega retained novamente, o que repetia o último ponto | Deduplicação por timestamp em `useSeries.ts` |
| 10 | Stdout do Python sem buffer não aparecia em `docker logs`/`tail` | Buffering padrão do Python | Rodar com `python -u` ou `PYTHONUNBUFFERED=1` |

---

## 8. Como executar

### Pré-requisitos

- Docker + Docker Compose
- Python 3.10+
- Node.js 20+
- `mosquitto-clients` (opcional, para testes manuais com `mosquitto_pub`)

### Passo 1 — Infraestrutura

```bash
docker compose up -d
docker compose ps   # confere mosquitto e postgres "running"
```

### Passo 2 — Publisher

```bash
cd publisher
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python publisher.py
```

### Passo 3 — Subscriber (outro terminal)

```bash
cd subscriber
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python subscriber.py
```

### Passo 4 — API (outro terminal)

```bash
cd api
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
```

Verifique em `http://localhost:8000/docs` (Swagger UI gerado pelo FastAPI).

### Passo 5 — Dashboard (outro terminal)

```bash
cd dashboard
npm install
npm run dev
```

- **PC:** http://localhost:5173
- **Celular** (mesma Wi-Fi): http://`IP_DO_PC`:5173 — o IP aparece no log do Vite

Para acessar do celular, certifique-se de que:
- Mosquitto está exposto em `0.0.0.0:9001` (já configurado em `docker-compose.yml`)
- O firewall do PC libera as portas 5173, 8000 e 9001

### Parar tudo

```bash
# Encerra os processos Python e Node nos terminais com Ctrl+C
docker compose down          # mantém os dados do banco
docker compose down -v       # apaga também o volume do Postgres
```

---

## 9. Critérios atendidos do enunciado

| Requisito do PDF | Status | Onde |
|---|---|---|
| Simulação de sensores (4 variáveis, faixas corretas) | ✅ | [`publisher/sensors.py`](publisher/sensors.py) |
| Publicação MQTT 1×/s | ✅ | [`publisher/publisher.py`](publisher/publisher.py) |
| Tópicos no formato `industria/tanque/<variavel>` | ✅ | seção 3 |
| Indicadores em tempo real (gauge, barra, numérico, analógico) | ✅ | componentes em [`dashboard/src/components/`](dashboard/src/components/) |
| ≥ 2 gráficos históricos | ✅ | 4 gráficos no dashboard |
| Alarme Temperatura > 80 °C (vermelho) | ✅ | [`AlarmBanner.tsx`](dashboard/src/components/AlarmBanner.tsx) |
| Aviso Nível < 20 % | ✅ | idem |
| Alerta sonoro Pressão > limite | ✅ | `playBeep()` em [`lib/alarms.ts`](dashboard/src/lib/alarms.ts) |
| Indicador de Status MQTT (conectado/desconectado/último pacote) | ✅ | [`Header.tsx`](dashboard/src/components/Header.tsx) |
| Identificação dos dados (variável, unidade, timestamp, tópico) | ✅ | rodapé de cada [`SensorCard.tsx`](dashboard/src/components/SensorCard.tsx) |
| Dashboard mobile responsivo | ✅ | grid Tailwind `grid-cols-1 sm:grid-cols-2 xl:grid-cols-4` |
| Banco de dados | ✅ | PostgreSQL + tabela `readings` |

---

## 10. Limitações e melhorias futuras

- **Sem autenticação no broker** (`allow_anonymous true`). Em produção, configurar `passwd_file` e ACLs.
- **CORS aberto na API** (`allow_origins=["*"]`). Restringir ao domínio do dashboard.
- **Dashboard mantém apenas 60 pontos em memória**. Para janelas históricas maiores, paginar via API.
- **Sem TLS** entre os componentes. Mosquitto e FastAPI suportam (porta 8883 para MQTT/TLS e HTTPS para a API).
- **Subscriber single-threaded**. Para taxas muito maiores, considerar batch inserts ou `COPY`.
