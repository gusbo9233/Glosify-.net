#!/usr/bin/env bash
# Deletes all data in GlosifyNextLocal and reapplies migrations. For a normal
# startup that preserves existing data, use ./scripts/dev-local.sh.
#
#   ./scripts/dev-db-reset.sh
#
# The checked-in migration history starts with a complete InitialCreate migration, so
# local development and CI exercise the same supported path as a new deployment.
set -euo pipefail

cd "$(dirname "$0")/.."

CONTAINER=glosify-sql
DB=GlosifyNextLocal
SA_PASSWORD=Local_Dev_Only_1
LOCAL_CONNECTION_STRING="Server=localhost,1433;Database=$DB;User Id=sa;Password=$SA_PASSWORD;Encrypt=True;TrustServerCertificate=True;"
# -C trusts the container's self-signed certificate, -b aborts on the first error, and
# -I enables QUOTED_IDENTIFIER, which the filtered indexes in this schema require.
SQLCMD=(docker exec -i "$CONTAINER" /opt/mssql-tools18/bin/sqlcmd
        -S localhost -U sa -P "$SA_PASSWORD" -C -b -I)

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    echo "The '$CONTAINER' container is not running. Start it with:"
    echo "  docker compose -f docker-compose.dev.yml up -d"
    exit 1
fi

echo "==> Checking the API build and EF tools before resetting [$DB]"
dotnet tool restore >/dev/null
dotnet build Glosify.Api -v:q

echo "==> Dropping and recreating [$DB]"
"${SQLCMD[@]}" -Q "
    IF DB_ID('$DB') IS NOT NULL
    BEGIN
        ALTER DATABASE [$DB] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
        DROP DATABASE [$DB];
    END
    CREATE DATABASE [$DB];" >/dev/null

echo "==> Applying EF Core migrations"
# Do not let user secrets or an inherited environment variable redirect this
# destructive development helper to Azure or any other database.
ConnectionStrings__DefaultConnection="$LOCAL_CONNECTION_STRING" \
dotnet ef database update \
    --project Glosify.Api/Glosify.Api.csproj \
    --no-build

COUNT=$("${SQLCMD[@]}" -d "$DB" -h -1 -W \
    -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.tables;" | tr -d '[:space:]')
MIGRATIONS=$("${SQLCMD[@]}" -d "$DB" -h -1 -W \
    -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM [__EFMigrationsHistory];" | tr -d '[:space:]')

echo
echo "Done. [$DB] has $COUNT tables and $MIGRATIONS migration(s) recorded as applied."
echo "Run './scripts/dev-local.sh' and register a local account at"
echo "https://localhost:3000/Account/Register to sign in."
