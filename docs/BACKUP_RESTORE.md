# Database backup and restore

This runbook describes an operator-managed PostgreSQL backup. It does not configure a hosted scheduler or prove that backups are being executed.

## Daily backup

Requirements: PostgreSQL client tools matching the deployed PostgreSQL major version, a reachable database, and a protected environment containing `DATABASE_URL`.

Run once manually:

```sh
BACKUP_DIR=/var/backups/change-v BACKUP_RETENTION_DAYS=14 bash scripts/backup-db.sh
```

Schedule the same command daily at 02:00 UTC using the host's scheduler (for example, cron). The scheduler must load `DATABASE_URL` from a protected secret store or root-readable environment file; never put credentials in the crontab or commit them.

Example cron entry (after configuring a protected environment file):

```cron
0 2 * * * . /etc/change-v/backup.env && cd /srv/change-v && BACKUP_DIR=/var/backups/change-v BACKUP_RETENTION_DAYS=14 bash scripts/backup-db.sh >> /var/log/change-v-backup.log 2>&1
```

The script creates a PostgreSQL custom-format dump, restricts the backup directory to its owner, writes to a temporary file before publishing the completed dump, and removes matching dumps older than the configured retention period. Store backups on encrypted storage with access restricted to operators. Copy at least one backup to a separate failure domain; retention on the same disk is not disaster recovery.

## Restore test

**Restore is destructive to the target database.** Use a fresh, isolated recovery database and verify its connection target before running any restore command.

```sh
pg_restore --list /var/backups/change-v/changev-YYYYMMDDTHHMMSSZ.dump
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$RECOVERY_DATABASE_URL" /var/backups/change-v/changev-YYYYMMDDTHHMMSSZ.dump
```

After restore, run application smoke tests and verify expected tables and recent records. Record the dump timestamp, restore duration, and any errors. Do not test restore against production.

## Operational checks

- Alert when the daily job fails or the latest successful dump is older than 26 hours.
- Periodically test restoration in an isolated database.
- Encrypt backups at rest and in transit; restrict access and audit downloads.
- Set retention according to legal and operational requirements. The 14-day default is a starter value, not a compliance guarantee.
- Backups contain personal data. Apply the project's privacy and deletion policies to backup retention as well.
