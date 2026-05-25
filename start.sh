#!/usr/bin/env bash
# Sobe todo o sistema (Docker + publisher + subscriber + API + dashboard) com um comando.
# Logs ficam em ./.run/*.log  ·  PIDs em ./.run/*.pid

set -euo pipefail
cd "$(dirname "$0")"

# Cores
G='\033[0;32m'  # verde
Y='\033[1;33m'  # amarelo
R='\033[0;31m'  # vermelho
N='\033[0m'     # reset

RUN_DIR=".run"
mkdir -p "$RUN_DIR"

step()  { printf "${Y}▸${N} %s\n" "$1"; }
ok()    { printf "${G}✓${N} %s\n" "$1"; }
fail()  { printf "${R}✗${N} %s\n" "$1" >&2; exit 1; }

# ─────────────────────────────────────────────────────────
# 1) Pré-checagens
# ─────────────────────────────────────────────────────────
command -v docker >/dev/null || fail "Docker não encontrado"
command -v python3 >/dev/null || fail "python3 não encontrado"
command -v npm >/dev/null || fail "npm não encontrado"

# ─────────────────────────────────────────────────────────
# 2) Sobe containers Docker
# ─────────────────────────────────────────────────────────
step "Subindo Mosquitto + Postgres (Docker)"
docker compose up -d >/dev/null
ok "Docker pronto"

# Aguarda Postgres aceitar conexões (até 20s)
step "Aguardando Postgres aceitar conexões"
for i in {1..20}; do
  if docker exec tanque_postgres pg_isready -U tanque -d tanque_db >/dev/null 2>&1; then
    ok "Postgres pronto"
    break
  fi
  sleep 1
  [[ $i -eq 20 ]] && fail "Postgres não respondeu em 20s"
done

# ─────────────────────────────────────────────────────────
# 3) Garante venvs Python e node_modules (idempotente)
# ─────────────────────────────────────────────────────────
ensure_venv() {
  local dir="$1"
  if [[ ! -d "$dir/.venv" ]]; then
    step "Criando venv em $dir/"
    python3 -m venv "$dir/.venv"
    "$dir/.venv/bin/pip" install --upgrade pip --quiet
    "$dir/.venv/bin/pip" install -r "$dir/requirements.txt" --quiet
    ok "$dir/.venv criado"
  fi
}
ensure_venv publisher
ensure_venv subscriber
ensure_venv api

if [[ ! -d "dashboard/node_modules" ]]; then
  step "Instalando dependências do dashboard"
  (cd dashboard && npm install --silent)
  ok "node_modules instalado"
fi

# ─────────────────────────────────────────────────────────
# 4) Inicia os 4 serviços em background
# ─────────────────────────────────────────────────────────
start_bg() {
  local name="$1"
  local cmd="$2"
  local logfile="$RUN_DIR/$name.log"
  local pidfile="$RUN_DIR/$name.pid"
  if [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    ok "$name já em execução (PID $(cat "$pidfile"))"
    return
  fi
  step "Iniciando $name"
  nohup setsid bash -c "$cmd" > "$logfile" 2>&1 &
  local pid=$!
  echo "$pid" > "$pidfile"
  sleep 0.5
  ok "$name iniciado (PID $pid) · log: $logfile"
}

start_bg publisher  "cd publisher  && .venv/bin/python -u publisher.py"
start_bg subscriber "cd subscriber && .venv/bin/python -u subscriber.py"
start_bg api        "cd api        && .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000"
start_bg dashboard  "cd dashboard  && npm run dev"

# Aguarda Vite ficar pronto pra mostrar URL
sleep 3

# ─────────────────────────────────────────────────────────
# 5) Mostra resumo
# ─────────────────────────────────────────────────────────
IP=$(ip -4 addr show | awk '/inet .* scope global/ && !/docker|br-/ {print $2; exit}' | sed 's|/.*||')

printf "\n${G}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${N}\n"
printf "${G} Sistema rodando${N}\n"
printf "${G}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${N}\n\n"
printf "  Dashboard PC      : ${G}http://localhost:5173${N}\n"
[[ -n "$IP" ]] && printf "  Dashboard celular : ${G}http://$IP:5173${N}\n"
printf "  API (Swagger)     : ${G}http://localhost:8000/docs${N}\n"
printf "  Broker MQTT       : ${G}tcp://localhost:1883${N}  ·  ${G}ws://localhost:9001${N}\n"
printf "  Postgres          : ${G}localhost:5433${N} (user=tanque db=tanque_db)\n\n"
printf "  Ver logs ao vivo  : ${Y}./logs.sh${N}\n"
printf "  Parar tudo        : ${Y}./stop.sh${N}\n\n"
