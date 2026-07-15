#!/bin/zsh

set -eu

PROJECT_DIR="${0:A:h}"
PORT=5173
HOST="127.0.0.1"
URL="http://${HOST}:${PORT}"
SERVER_PID=""

cd "$PROJECT_DIR"

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    print -u2 "Не найдена команда '$1'. Установите Node.js 24 или новее и попробуйте снова."
    return 1
  fi
}

preflight() {
  require_command node
  require_command npm
  require_command curl
  require_command lsof
  require_command open

  if [[ ! -x "$PROJECT_DIR/node_modules/.bin/vite" ]]; then
    print -u2 "Зависимости игры не установлены. В папке проекта выполните: npm install"
    return 1
  fi
}

cleanup() {
  if [[ -z "$SERVER_PID" ]] || ! kill -0 "$SERVER_PID" 2>/dev/null; then
    return
  fi

  # Завершаем только дерево процесса, запущенного этим файлом.
  local child_pids
  child_pids="$(pgrep -P "$SERVER_PID" 2>/dev/null || true)"
  if [[ -n "$child_pids" ]]; then
    kill ${(f)child_pids} 2>/dev/null || true
  fi
  kill "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
}

preflight

if [[ "${1:-}" == "--check" ]]; then
  print "Проверка запуска пройдена: $URL"
  exit 0
fi

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  existing_page="$(curl --silent --fail --max-time 1 "$URL" 2>/dev/null || true)"
  if [[ "$existing_page" == *'<title>Ксюша и Замок пяти тайн</title>'* ]]; then
    print "Игра уже запущена. Открываю $URL"
    open "$URL"
    exit 0
  fi
  print -u2 "Порт $PORT занят другим локальным приложением. Закройте его и запустите игру снова."
  exit 1
fi

trap cleanup EXIT INT TERM HUP

npm run dev -- --host "$HOST" --port "$PORT" --strictPort &
SERVER_PID=$!

for _ in {1..75}; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    wait "$SERVER_PID"
    print -u2 "Сервер игры завершился до запуска."
    exit 1
  fi
  if curl --silent --fail --max-time 1 "$URL" >/dev/null 2>&1; then
    print "Игра готова. Открываю $URL"
    open "$URL"
    wait "$SERVER_PID"
    exit $?
  fi
  sleep 0.2
done

print -u2 "Не удалось запустить игру за 15 секунд."
exit 1
