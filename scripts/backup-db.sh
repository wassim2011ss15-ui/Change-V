#!/usr/bin/env bash
set -Eeuo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL must be set." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

if ! [[ "$BACKUP_RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  echo "BACKUP_RETENTION_DAYS must be a positive integer." >&2
  exit 1
fi

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="$BACKUP_DIR/changev-$timestamp.dump"
temporary_file="$backup_file.partial"

cleanup() {
  rm -f "$temporary_file"
}
trap cleanup EXIT

pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$temporary_file"
test -s "$temporary_file"
mv "$temporary_file" "$backup_file"

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'changev-*.dump' -mtime "+$BACKUP_RETENTION_DAYS" -delete
printf 'Database backup created: %s\n' "$backup_file"
