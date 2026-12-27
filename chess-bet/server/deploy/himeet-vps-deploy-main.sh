#!/usr/bin/env bash
# HiMeet: доставить серверные изменения из main на VPS, сделав бэкап social.db и env,
# и перезапустить chessbet.service.
# Без аргументов — только показывает план (ничего не меняет).
# Применение: ssh root@84.200.80.66 'bash -s -- --apply' < himeet-vps-deploy-main.sh
set -euo pipefail
SERVICE=chessbet
APPLY=no
FORCE_REMOTE=no
for a in "$@"; do
  case "$a" in
    --apply) APPLY=yes ;;
    --force-remote) FORCE_REMOTE=yes ;;
  esac
done
[ "$(id -u)" = 0 ] || { echo "ОШИБКА: запускать от root"; exit 1; }
systemctl cat "$SERVICE" >/dev/null 2>&1 || { echo "ОШИБКА: служба $SERVICE не найдена"; exit 1; }

WD="$(systemctl show -p WorkingDirectory --value "$SERVICE")"
[ -n "$WD" ] && [ -d "$WD" ] || { echo "ОШИБКА: не найдена рабочая папка службы"; exit 1; }
TOP="$(git -C "$WD" rev-parse --show-toplevel 2>/dev/null || true)"
[ -n "$TOP" ] || { echo "ОШИБКА: $WD не внутри git-репозитория"; exit 1; }

ENVF="$(systemctl show -p EnvironmentFiles --value "$SERVICE" | tr ' ' '\n' | sed -E 's/\(ignore_errors=[^)]*\)//' | grep -v '^$' | head -1 || true)"
[ -n "$ENVF" ] && [ -f "$ENVF" ] || ENVF=/etc/chessbet.env
[ -f "$ENVF" ] || { echo "ОШИБКА: не найден env-файл службы"; exit 1; }

DB="$(awk -F= '/^SOCIAL_DB=/{print $2}' "$ENVF" | tail -1 || true)"
[ -n "$DB" ] || DB="$WD/data/social.db"
[ -f "$DB" ] || DB="$(find "$TOP" -maxdepth 5 -name social.db -not -path '*/node_modules/*' 2>/dev/null | head -1 || true)"
[ -n "$DB" ] && [ -f "$DB" ] || { echo "ОШИБКА: не найдена social.db"; exit 1; }

REMOTE="$(git -C "$TOP" remote get-url origin 2>/dev/null || true)"
REMOTE_SHOWN="$(printf '%s' "$REMOTE" | sed -E 's#://[^/@]+@#://***@#')"
echo "код на VPS:      $TOP"
echo "папка службы:    $WD"
echo "env-файл:        $ENVF"
echo "база:            $DB"
echo "origin:          $REMOTE_SHOWN"
echo "ветка на VPS:    $(git -C "$TOP" branch --show-current || true)"
echo "локальные правки на VPS:"; git -C "$TOP" status --porcelain | head -20 || true

if ! printf '%s' "$REMOTE" | grep -q 'serwmwser.github.io'; then
  echo "ВНИМАНИЕ: origin на VPS не serwmwser/serwmwser.github.io."
  echo "Скорее всего, VPS клонирован из старого репозитория. Обновление из main этого репозитория"
  echo "нельзя применить автоматически: сначала нужно поменять origin вручную:"
  echo "  git -C '$TOP' remote set-url origin https://github.com/serwmwser/serwmwser.github.io.git"
  [ "$FORCE_REMOTE" = yes ] || { echo "Остановлено. Ничего не изменено."; exit 2; }
fi

git -C "$TOP" fetch origin main
CUR="$(git -C "$TOP" rev-parse HEAD)"
NEW="$(git -C "$TOP" rev-parse origin/main)"
echo "сейчас (HEAD):   $CUR"
echo "в origin/main:   $NEW"
if [ "$CUR" = "$NEW" ]; then echo "Код на VPS уже совпадает с origin/main."; fi
if ! git -C "$TOP" merge-base --is-ancestor "$CUR" "$NEW" 2>/dev/null; then
  echo "ОШИБКА: HEAD на VPS не является предком origin/main (расхождение истории). Нужно ручное обновление."
  exit 3
fi
echo "что придёт из main:"; git -C "$TOP" log --oneline "$CUR..$NEW" | head -30 || true

if [ "$APPLY" != yes ]; then
  echo
  echo "Это ПРОБНЫЙ запуск: ничего не изменено. Для применения: ssh root@84.200.80.66 'bash -s -- --apply' < himeet-vps-deploy-main.sh"
  exit 0
fi

[ -z "$(git -C "$TOP" status --porcelain)" ] || { echo "ОШИБКА: на VPS есть незакоммиченные изменения — остановлено, чтобы их не потерять."; exit 1; }

BK="/root/himeet-backups/$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$BK"
chmod 700 "$BK"
echo "=== бэкап в $BK ==="
if command -v sqlite3 >/dev/null 2>&1 && sqlite3 "file:$DB?mode=ro" ".backup '$BK/social.db'" 2>/dev/null; then
  echo "social.db: согласованная копия через sqlite3 .backup"
else
  cp -a "$DB" "$BK/social.db"
  echo "social.db: копия файла (sqlite3 CLI недоступен)"
fi
cp -a "$ENVF" "$BK/$(basename "$ENVF")"
cp -a /etc/systemd/system/chessbet.service "$BK/chessbet.service" 2>/dev/null || true
printf '%s\n' "$CUR" > "$BK/prev-commit.txt"
printf '%s\n' "$DB" > "$BK/db-path.txt"
printf '%s\n' "$ENVF" > "$BK/env-path.txt"
( cd "$BK" && sha256sum social.db "$(basename "$ENVF")" > SHA256SUMS )
chmod -R go-rwx "$BK"
ls -la "$BK"

restore_hint() {
  echo
  echo "--- КАК ОТКАТИТЬСЯ ---"
  echo "Код:  git -C '$TOP' checkout '$CUR' && npm --prefix '$WD' ci --no-audit --no-fund && systemctl restart $SERVICE"
  echo "База: systemctl stop $SERVICE; cp -a '$BK/social.db' '$DB'; systemctl start $SERVICE"
  echo "Env:  cp -a '$BK/$(basename "$ENVF")' '$ENVF'"
  echo "Бэкап: $BK"
}

echo "=== обновление кода ==="
git -C "$TOP" checkout main
git -C "$TOP" merge --ff-only origin/main
git -C "$TOP" log -1 --format='HEAD теперь: %H %ci %s'
# файлы, обновлённые git от root, должны быть читаемы пользователю службы
[ -d "$TOP/chess-bet/server/src" ] && chmod -R u+rwX,go+rX "$TOP/chess-bet/server/src"

echo "=== зависимости сервера (только если изменились package.json/package-lock.json) ==="
if git -C "$TOP" diff --name-only "$CUR" "$NEW" -- 'chess-bet/server/package.json' 'chess-bet/server/package-lock.json' 'server/package.json' 'server/package-lock.json' | grep -q .; then
  npm --prefix "$WD" ci --no-audit --no-fund
else
  echo "не менялись — npm ci не нужен"
fi
if [ -d "$WD/node_modules" ]; then :; else echo "node_modules отсутствует — ставлю зависимости"; npm --prefix "$WD" ci --no-audit --no-fund; fi

echo "=== перезапуск $SERVICE ==="
systemctl restart "$SERVICE"
sleep 4
if ! systemctl is-active --quiet "$SERVICE"; then
  echo "ОШИБКА: служба не запустилась после обновления!"
  journalctl -u "$SERVICE" -n 60 --no-pager -o short-iso
  restore_hint
  exit 1
fi
echo "служба активна"
systemctl show "$SERVICE" -p MainPID -p ActiveEnterTimestamp -p NRestarts
echo "=== журнал службы (последние 40 строк) ==="
journalctl -u "$SERVICE" -n 40 --no-pager -o short-iso

echo "=== проверка API ==="
for u in https://api.himeet.online/api/publish/status https://api.himeet.online/api/communities/pricing; do
  curl -sS -m 10 -o /dev/null -w "$u -> %{http_code}\n" "$u" || true
done
echo -n "publish/status: "; curl -sS -m 10 https://api.himeet.online/api/publish/status; echo
restore_hint
echo "=== ГОТОВО ==="
