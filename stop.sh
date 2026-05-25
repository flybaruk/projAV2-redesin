#!/usr/bin/env bash
# Para todos os serviços iniciados por start.sh e (opcional) os containers Docker.
# Uso:  ./stop.sh           → para serviços e mantém Docker
#       ./stop.sh --all     → para serviços E desce o Docker

set -euo pipefail
cd "$(dirname "$0")"

G='\033[0;32m'; Y='\033[1;33m'; R='\033[0;31m'; N='\033[0m'

RUN_DIR=".run"

stop_one() {
  local name="$1"
  local pidfile="$RUN_DIR/$name.pid"
  if [[ ! -f "$pidfile" ]]; then
    printf "${Y}–${N} $name: sem PID gravado\n"
    return
  fi
  local pid
  pid=$(cat "$pidfile")
  if kill -0 "$pid" 2>/dev/null; then
    # Mata o process group inteiro (setsid garantiu que PID == PGID)
    kill -TERM -- "-$pid" 2>/dev/null || true
    sleep 0.3
    kill -KILL -- "-$pid" 2>/dev/null || true
    printf "${G}✓${N} $name parado (PID $pid)\n"
  else
    printf "${Y}–${N} $name: PID $pid não estava ativo\n"
  fi
  rm -f "$pidfile"
}

stop_one dashboard
stop_one api
stop_one subscriber
stop_one publisher

if [[ "${1:-}" == "--all" ]]; then
  printf "\n${Y}▸${N} Derrubando containers Docker (compose down)\n"
  docker compose down
  printf "${G}✓${N} Docker parado\n"
else
  printf "\n${Y}ℹ${N} Containers Docker continuam rodando. Use ${Y}./stop.sh --all${N} para derrubá-los também.\n"
fi
