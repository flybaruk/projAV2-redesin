# Como rodar o sistema (passo a passo)

Guia prático de operação. Cada bloco abaixo é um conjunto de comandos a executar **no terminal**, na pasta raiz do projeto (`projAV2/`), salvo indicação contrária.

> ℹ️ Para a **primeira execução** num computador novo, siga a [Seção 2](#2-primeira-execucao-setup-completo). Para o **dia a dia**, use a [Seção 3](#3-uso-diario).

---

## 1. TL;DR (resumo dos comandos)

**Modo automático** (recomendado — sobe tudo com 1 comando):

```bash
./start.sh             # sobe Docker + publisher + subscriber + API + dashboard
./logs.sh              # acompanha logs em tempo real (Ctrl+C pra sair, sem parar nada)
./stop.sh              # para os 4 serviços (mantém Docker)
./stop.sh --all        # para os 4 serviços E derruba os containers Docker
```

Acessar: **PC** http://localhost:5173 · **celular** http://`<IP-DO-PC>`:5173 (o IP é impresso no fim do `start.sh`).

**Modo manual** (5 terminais, útil pra ver os logs ao vivo de cada serviço):

```bash
docker compose up -d
cd publisher  && .venv/bin/python publisher.py
cd subscriber && .venv/bin/python subscriber.py
cd api        && .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
cd dashboard  && npm run dev
```

---

## 2. Primeira execução (setup completo)

Necessário apenas **uma vez** por máquina (cria os venvs Python e baixa as dependências do Node).

### 2.1. Pré-requisitos

```bash
# Verifique se tem tudo instalado
docker --version
docker compose version
python3 --version       # precisa ser 3.10+
node --version          # precisa ser 20+
npm --version
```

Se faltar algum:

```bash
# Docker (Ubuntu/Debian)
sudo apt update
sudo apt install -y docker.io docker-compose-plugin
sudo usermod -aG docker $USER     # permite rodar docker sem sudo (precisa fazer logout)

# Python venv
sudo apt install -y python3-venv

# Node 20 via nvm (recomendado)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
nvm install 20

# mosquitto-clients (opcional, pra testar broker manualmente)
sudo apt install -y mosquitto-clients
```

### 2.2. Subir os containers Docker

```bash
docker compose up -d
```

O `-d` (detached) faz rodar em background. Saída esperada:

```
✔ Container tanque_mosquitto  Started
✔ Container tanque_postgres   Started
```

Conferir status:

```bash
docker compose ps
```

Espera-se ver os dois com `STATUS: Up`.

### 2.3. Criar os venvs Python e instalar dependências

**Publisher:**
```bash
cd publisher
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt
cd ..
```

**Subscriber:**
```bash
cd subscriber
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt
cd ..
```

**API:**
```bash
cd api
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt
cd ..
```

### 2.4. Instalar dependências do Dashboard

```bash
cd dashboard
npm install
cd ..
```

Setup completo. A partir daqui basta seguir a [Seção 3](#3-uso-diario).

---

## 3. Uso diário

Você vai precisar de **5 terminais abertos** (ou 1 terminal + tudo em background — ver [Seção 6](#6-rodar-tudo-em-background)).

### Terminal 1 — Docker (Mosquitto + Postgres)

```bash
docker compose up -d
docker compose ps          # confere que ambos estão "Up"
```

Esse comando só precisa ser rodado se os containers estiverem parados. Após `up -d`, os containers reiniciam sozinhos com a máquina (pela diretiva `restart: unless-stopped`).

### Terminal 2 — Publisher (gera os dados)

```bash
cd publisher
.venv/bin/python publisher.py
```

Saída esperada (1 ciclo por segundo):

```
[INFO] Conectado ao broker localhost:1883
[INFO] industria/tanque/temperatura -> 64.08 °C
[INFO] industria/tanque/nivel -> 70.29 %
[INFO] industria/tanque/pressao -> 4.48 bar
[INFO] industria/tanque/vazao -> 115.69 L/min
```

**Parar:** `Ctrl+C`.

### Terminal 3 — Subscriber (grava no Postgres)

```bash
cd subscriber
.venv/bin/python subscriber.py
```

Saída esperada:

```
[INFO] Conectado ao Postgres localhost:5433/tanque_db
[INFO] Conectado ao broker localhost:1883
[INFO] Assinado: industria/tanque/#
[INFO] GRAVADO temperatura=64.08 °C
[INFO] GRAVADO nivel=70.29 %
...
```

**Parar:** `Ctrl+C`.

### Terminal 4 — API REST

```bash
cd api
.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
```

Saída esperada:

```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Application startup complete.
```

Documentação interativa em **http://localhost:8000/docs**.

**Parar:** `Ctrl+C`.

### Terminal 5 — Dashboard

```bash
cd dashboard
npm run dev
```

Saída esperada:

```
VITE v8.0.13  ready in 489 ms
➜  Local:   http://localhost:5173/
➜  Network: http://172.28.43.23:5173/      ← anote este IP pro celular
```

**Parar:** `Ctrl+C`.

### Acessar

- 🖥️ **PC:** http://localhost:5173
- 📱 **Celular:** abra o IP que aparece após `Network:` na saída do Vite (precisa estar na mesma rede Wi-Fi)

---

## 4. Verificar se está funcionando

Comandos rápidos pra validar cada camada (com o sistema rodando):

### Docker
```bash
docker compose ps                          # ambos containers "Up"
docker compose logs --tail=20 mosquitto    # logs do broker
docker compose logs --tail=20 postgres     # logs do banco
```

### Broker MQTT (com `mosquitto-clients`)
```bash
mosquitto_sub -h localhost -t 'industria/tanque/#' -v
```

Se o publisher estiver rodando, você verá mensagens entrando.

### API REST
```bash
curl -s http://localhost:8000/health
curl -s http://localhost:8000/latest | python3 -m json.tool
curl -s 'http://localhost:8000/history?variable=temperatura&limit=5' | python3 -m json.tool
```

### Banco de dados (Postgres)
```bash
# Quantos registros temos por sensor
docker exec tanque_postgres psql -U tanque -d tanque_db -c \
  "SELECT variable, COUNT(*) AS total FROM readings GROUP BY variable ORDER BY variable;"

# Últimas 5 leituras
docker exec tanque_postgres psql -U tanque -d tanque_db -c \
  "SELECT variable, value, unit, timestamp_sensor FROM readings ORDER BY id DESC LIMIT 5;"
```

---

## 5. Parar o sistema

### Parada normal (mantém os dados)

1. **Ctrl+C** em cada terminal Python/Node (Terminais 2 a 5)
2. Parar os containers Docker:
   ```bash
   docker compose down
   ```

O volume do Postgres **continua intacto** — quando você subir de novo, os dados históricos estarão lá.

### Parar só os containers (sem mexer nos processos Python/Node)
```bash
docker compose stop          # para mas não remove
docker compose start         # sobe de novo onde parou
```

### Parar só um container específico
```bash
docker compose stop mosquitto    # útil pra testar o "broker desconectado"
docker compose start mosquitto
```

---

## 6. Rodar tudo em background (1 terminal só)

Útil pra apresentação. Use por sua conta e risco — se algo falhar, os logs ficam em `/tmp/` em vez do terminal.

```bash
# Sobe infra
docker compose up -d

# Sobe os 4 serviços em background, gravando logs em /tmp
cd publisher  && nohup .venv/bin/python -u publisher.py  > /tmp/publisher.log  2>&1 & echo $! > /tmp/pub.pid  && cd ..
cd subscriber && nohup .venv/bin/python -u subscriber.py > /tmp/subscriber.log 2>&1 & echo $! > /tmp/sub.pid  && cd ..
cd api        && nohup .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 > /tmp/api.log 2>&1 & echo $! > /tmp/api.pid && cd ..
cd dashboard  && nohup npm run dev > /tmp/vite.log 2>&1 & echo $! > /tmp/vite.pid && cd ..

echo "Logs: tail -f /tmp/publisher.log /tmp/subscriber.log /tmp/api.log /tmp/vite.log"
```

**Parar tudo:**
```bash
kill $(cat /tmp/pub.pid /tmp/sub.pid /tmp/api.pid /tmp/vite.pid)
rm /tmp/*.pid
docker compose down
```

---

## 7. Reset completo (apagar tudo e começar do zero)

Use se algo ficar corrompido e você quiser limpar o estado.

```bash
# Para tudo
docker compose down -v                    # -v apaga o volume do Postgres (perde os dados!)

# Remove venvs e node_modules (opcional, força reinstalação total)
rm -rf publisher/.venv subscriber/.venv api/.venv
rm -rf dashboard/node_modules dashboard/dist

# Volta para a Seção 2 e refaça o setup
```

---

## 8. Troubleshooting

### "port is already allocated" ao rodar `docker compose up`

Outro container ou serviço está usando a porta. Descobrir quem:

```bash
docker ps --format 'table {{.Names}}\t{{.Ports}}' | grep -E '1883|9001|5433'
sudo ss -tlnp | grep -E ':1883|:9001|:5433'
```

Solução: parar o conflitante (`docker stop <nome>`) **ou** mudar a porta no [`docker-compose.yml`](docker-compose.yml).

### Subscriber não conecta no Postgres

Verifique que o Postgres está pronto:

```bash
docker compose logs postgres | tail -5
# Espera ver: "database system is ready to accept connections"
```

Se aparecer erro de senha, verifique se o `.env` do subscriber bate com o `docker-compose.yml`.

### Dashboard mostra "Broker desconectado"

```bash
docker compose ps mosquitto                            # confirma que está Up
docker compose logs --tail=20 mosquitto                # procura por erros
mosquitto_sub -h localhost -t 'industria/#' -v &       # testa se broker responde
```

Se for via celular, confira que o IP da máquina está acessível na Wi-Fi e que **o firewall do PC libera a porta 9001**:

```bash
sudo ufw status                                        # se ativo, libere:
sudo ufw allow 9001/tcp
sudo ufw allow 5173/tcp
sudo ufw allow 8000/tcp
```

### "Cannot find module 'mqtt'" no dashboard

```bash
cd dashboard
rm -rf node_modules package-lock.json
npm install
```

### Beep do alarme não toca

Comportamento esperado: navegadores bloqueiam áudio até a **primeira interação** do usuário com a página. Clique em qualquer lugar do dashboard antes de aguardar o alarme.

### Quero forçar um alarme pra demonstrar

Edite [`dashboard/src/lib/sensors.ts`](dashboard/src/lib/sensors.ts) temporariamente:

```ts
temperatura: {
  // ...
  alarm: { type: 'above', threshold: 60, severity: 'alarm' },   // era 80
},
```

O Vite recarrega a página automaticamente. Reverta antes da entrega.

---

## 9. Ordem recomendada para a demonstração

1. Abra **2 terminais visíveis**: um com o publisher rodando, outro com o subscriber.
2. Abra o dashboard **no PC** num browser maximizado.
3. Abra o dashboard **no celular** (mesma Wi-Fi).
4. Mostre: cards atualizando ao vivo, gráficos crescendo, status MQTT verde.
5. Pare o Mosquitto com `docker compose stop mosquitto` — o status vira vermelho nos dois dispositivos.
6. Religue: `docker compose start mosquitto` — reconecta automaticamente.
7. Para o alarme, deixe o sistema rodando por uns minutos até a temperatura subir naturalmente — ou edite o threshold conforme [Seção 8](#quero-forcar-um-alarme-pra-demonstrar).
8. Mostre o banco: `docker exec tanque_postgres psql -U tanque -d tanque_db -c "SELECT COUNT(*) FROM readings;"`.
9. Mostre a API: abra http://localhost:8000/docs e execute o `/history` ali mesmo.
