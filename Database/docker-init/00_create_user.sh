#!/bin/bash
set -e

: "${APP_DB_PASSWORD:?APP_DB_PASSWORD is required}"

if [[ ! "$APP_DB_PASSWORD" =~ ^[a-zA-Z0-9_@.-]+$ ]]; then
    echo "Unsupported characters in APP_DB_PASSWORD"
    exit 1
fi

MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket -uroot <<SQL
CREATE USER IF NOT EXISTS 'bisnis_app'@'%'
IDENTIFIED BY '${APP_DB_PASSWORD}';
SQL