#!/bin/sh
set -e

if [ "${SKIP_MIGRATIONS:-false}" != "true" ]; then
    echo "Running database migrations..."
    python manage.py migrate --noinput

    if [ "$SEED_DEV_DATA" = "true" ]; then
        echo "Seeding development sample data (no-op if data already exists)..."
        python manage.py seed_dev_data
    fi
fi

exec "$@"
