#!/bin/bash
# NeoFlame Database Restore Script

set -e

BACKUP_DIR="./backups"

# If a file is provided, use it, otherwise find the latest backup
if [ -n "$1" ]; then
    BACKUP_FILE="$1"
else
    echo "No specific backup file provided, searching for the latest in $BACKUP_DIR..."
    BACKUP_FILE=$(ls -t "$BACKUP_DIR"/*.sql.gz 2>/dev/null | head -n 1)
fi

if [ -z "$BACKUP_FILE" ]; then
    echo "Error: No backup files found in $BACKUP_DIR."
    echo "Usage: ./restore_db.sh [path_to_backup.sql.gz]"
    exit 1
fi

if [ ! -f "$BACKUP_FILE" ]; then
    echo "Error: Backup file $BACKUP_FILE does not exist."
    exit 1
fi

echo "=========================================================="
echo "WARNING: You are about to overwrite the current database."
echo "Target backup file: $BACKUP_FILE"
echo "=========================================================="
read -p "Are you sure you want to proceed? (y/N) " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Restore cancelled."
    exit 1
fi

echo "Extracting and restoring database..."
# We use gzip to decompress, and pipe it directly to the neoflame-db container via docker exec
gunzip -c "$BACKUP_FILE" | docker exec -i neoflame-db mysql -uroot -proot neoflame

echo "Restore completed successfully!"
