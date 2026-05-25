#!/usr/bin/env bash
# Acompanha em tempo real os logs de todos os serviços.
# Sai com Ctrl+C (não para os serviços).

cd "$(dirname "$0")"

RUN_DIR=".run"

files=()
for n in publisher subscriber api dashboard; do
  [[ -f "$RUN_DIR/$n.log" ]] && files+=("$RUN_DIR/$n.log")
done

if [[ ${#files[@]} -eq 0 ]]; then
  echo "Nenhum log encontrado em $RUN_DIR/. Rode ./start.sh primeiro."
  exit 1
fi

tail -F "${files[@]}"
