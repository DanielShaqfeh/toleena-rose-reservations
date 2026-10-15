#!/usr/bin/env bash
# Daily database backup. Run from cron on the server (see deploy/README.md).
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$HOME/toleena-rose-reservations}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
cd "$PROJECT_DIR"

file="$BACKUP_DIR/toleena-$(date +%Y-%m-%d_%H%M).sql.gz"
docker compose exec -T db pg_dump -U toleena toleena_rose | gzip > "$file"

if [ ! -s "$file" ]; then
  echo "Backup failed: $file is empty" >&2
  rm -f "$file"
  exit 1
fi

find "$BACKUP_DIR" -name 'toleena-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "Backup written: $file"
