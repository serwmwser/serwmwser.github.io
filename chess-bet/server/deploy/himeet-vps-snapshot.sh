#!/usr/bin/env bash
# HiMeet: READ-ONLY снимок VPS. Только читает и печатает, ничего не меняет и не перезапускает.
# Запуск со своего компьютера:
#   ssh root@84.200.80.66 'bash -s' < himeet-vps-snapshot.sh > himeet-vps-snapshot.txt
# Значения секретов (ключи, токены, пароли) не печатаются: только имена переменных.
set -u
SERVICE=chessbet

echo "=== HiMeet VPS read-only snapshot ==="
date -u
echo "=== host ==="
hostname 2>/dev/null; uname -a
echo "=== disk / memory ==="
df -h / /opt 2>/dev/null | sort -u
free -m
echo "=== service state ==="
systemctl is-active "$SERVICE" 2>&1; systemctl is-enabled "$SERVICE" 2>&1
systemctl show "$SERVICE" -p MainPID -p ActiveEnterTimestamp -p NRestarts -p WorkingDirectory -p ExecStart -p EnvironmentFiles -p User 2>&1
echo "=== unit (секретные значения скрыты) ==="
systemctl cat "$SERVICE" --no-pager 2>&1 | sed -E 's/^([A-Za-z_]*(KEY|SECRET|TOKEN|PASSWORD|PK)[A-Za-z0-9_]*)=.*/\1=<скрыто>/'

WD="$(systemctl show -p WorkingDirectory --value "$SERVICE" 2>/dev/null)"
TOP=""
if [ -n "$WD" ] && [ -d "$WD" ]; then
  TOP="$(git -C "$WD" rev-parse --show-toplevel 2>/dev/null || echo "$WD")"
fi
if [ -n "$TOP" ]; then
  echo "=== repo on VPS ==="
  echo "git top: $TOP"
  echo -n "origin: "; git -C "$TOP" remote get-url origin 2>/dev/null | sed -E 's#://[^/@]+@#://***@#'
  echo -n "HEAD: "; git -C "$TOP" log -1 --format='%H %ci %s' 2>&1
  echo -n "branch: "; git -C "$TOP" branch --show-current 2>&1
  echo "local changes:"; git -C "$TOP" status --porcelain 2>&1 | head -30
  echo "last commits:"; git -C "$TOP" log --oneline -5 2>&1
  echo "node: $(node -v 2>&1) npm: $(npm -v 2>&1)"
  echo "server dir listing:"; ls -la "$WD" 2>&1 | head -30
fi

echo "=== env files (только имена переменных) ==="
ENVFILES="$(systemctl show -p EnvironmentFiles --value "$SERVICE" 2>/dev/null | tr ' ' '\n' | sed -E 's/\(ignore_errors=[^)]*\)//' | grep -v '^$')"
for f in $ENVFILES /etc/chessbet.env; do
  [ -f "$f" ] || continue
  echo "-- $f"
  ls -l "$f" | awk '{print $1, $3, $4, $5}' | sed "s#^#   права/владелец/размер: #"
  echo -n "   изменён: "; stat -c '%y' "$f"
  echo -n "   sha256 (первые 16): "; sha256sum "$f" | cut -c1-16
  echo -n "   имена: "; sed -n -E 's/^([A-Za-z_][A-Za-z0-9_]*)=.*/\1/p' "$f" | tr '\n' ' '; echo
done

echo "=== database ==="
DB=""
for f in $ENVFILES /etc/chessbet.env; do
  [ -f "$f" ] || continue
  v="$(awk -F= '/^SOCIAL_DB=/{print $2}' "$f" | tail -1)"
  [ -n "$v" ] && DB="$v"
done
[ -n "$DB" ] || DB="$WD/data/social.db"
if [ ! -f "$DB" ] && [ -n "$TOP" ]; then
  DB="$(find "$TOP" -maxdepth 5 -name social.db -not -path '*/node_modules/*' 2>/dev/null | head -1)"
fi
if [ -n "$DB" ] && [ -f "$DB" ]; then
  echo "db: $DB"
  ls -l "$DB" | awk '{print $1, $3, $4, $5}' | sed "s#^#   права/владелец/размер: #"
  echo -n "   изменён: "; stat -c '%y' "$DB"
  echo -n "   sha256 (первые 16): "; sha256sum "$DB" | cut -c1-16
  if command -v sqlite3 >/dev/null 2>&1; then
    echo -n "   quick_check: "; sqlite3 "file:$DB?mode=ro" "PRAGMA quick_check;" 2>&1
    echo -n "   таблиц: "; sqlite3 "file:$DB?mode=ro" "SELECT count(*) FROM sqlite_master WHERE type='table';" 2>&1
    echo "   таблицы:"; sqlite3 "file:$DB?mode=ro" "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;" 2>&1 | tr '\n' ' '; echo
  else
    echo "   sqlite3 CLI не установлен (это нормально, если сервер его не ставит)"
  fi
else
  echo "social.db не найдена по путям по умолчанию"
fi

echo "=== listening ports ==="
ss -ltnp 2>/dev/null | sed -E 's/pid=[0-9]+//' | head -20

echo "=== HTTP checks ==="
for p in 8080; do
  curl -sS -m 8 -o /dev/null -w "127.0.0.1:$p/api/publish/status -> %{http_code}\n" "http://127.0.0.1:$p/api/publish/status" 2>&1
  curl -sS -m 8 -o /dev/null -w "127.0.0.1:$p/api/communities/pricing -> %{http_code}\n" "http://127.0.0.1:$p/api/communities/pricing" 2>&1
done
for u in https://api.himeet.online/api/publish/status https://api.himeet.online/api/communities/pricing; do
  curl -sS -m 10 -o /dev/null -w "$u -> %{http_code}\n" "$u" 2>&1
done
echo -n "caddy: "; systemctl is-active caddy 2>&1

echo "=== journal: последние 120 строк ==="
journalctl -u "$SERVICE" -n 120 --no-pager -o short-iso 2>&1
echo "=== end of snapshot ==="
