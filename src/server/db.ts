import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

declare global {
  var _larPostgresPool: Pool | undefined;
}

export interface TenantQueryContext {
  role: string;
  structureId: string | null;
  userEmail?: string | null;
}

function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : null;
}

export function isDatabaseConfigured(): boolean {
  if (getDatabaseUrl()) return true;
  return Boolean(
    process.env.INSTANCE_HOST?.trim() &&
      process.env.DB_USER?.trim() &&
      process.env.DB_NAME?.trim()
  );
}

export function getDbPool(): Pool {
  if (!isDatabaseConfigured()) {
    throw new Error(
      'Database PostgreSQL non configurato (impostare DATABASE_URL oppure INSTANCE_HOST, DB_USER e DB_NAME).'
    );
  }

  if (!global._larPostgresPool) {
    const databaseUrl = getDatabaseUrl();
    if (databaseUrl) {
      const disableSsl =
        /sslmode=disable/i.test(databaseUrl) ||
        /^postgres(ql)?:\/\/[^@]+@(localhost|127\.0\.0\.1)(:|\/)/i.test(databaseUrl);

      global._larPostgresPool = new Pool({
        connectionString: databaseUrl,
        ssl: disableSsl ? undefined : { rejectUnauthorized: false },
        max: 5,
        min: 0,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
      });
    } else {
      const host = process.env.INSTANCE_HOST!.trim();
      const isUnixSocket = host.startsWith('/');
      const parsedPort = Number(process.env.DB_PORT || 5432);

      global._larPostgresPool = new Pool({
        host,
        port: isUnixSocket ? undefined : parsedPort,
        user: process.env.DB_USER!.trim(),
        password: process.env.DB_PASSWORD ?? '',
        database: process.env.DB_NAME!.trim(),
        max: 5,
        min: 0,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
      });
    }

    global._larPostgresPool.on('error', (error: Error) => {
      console.error('Errore inatteso sul pool PostgreSQL:', error.message);
    });
  }

  return global._larPostgresPool;
}

export async function queryDb<T extends QueryResultRow>(
  text: string,
  params: readonly unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getDbPool();
  try {
    return await pool.query<T>(text, [...params]);
  } catch (error) {
    console.error('Esecuzione query PostgreSQL fallita:', error);
    throw new Error('Operazione database non disponibile al momento.', { cause: error });
  }
}

export async function withTenantTransaction<T>(
  tenant: TenantQueryContext,
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getDbPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.current_role', $1, true)", [tenant.role]);
    await client.query("SELECT set_config('app.current_structure_id', $1, true)", [
      tenant.structureId ?? '',
    ]);
    await client.query("SELECT set_config('app.current_user_email', $1, true)", [
      tenant.userEmail ?? '',
    ]);
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    console.error('Transazione multi-tenant PostgreSQL fallita:', error);
    throw new Error('Transazione database non riuscita.', { cause: error });
  } finally {
    client.release();
  }
}

export async function verifyDatabaseConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  tables: string[];
  error?: string;
}> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      tables: [],
      error: 'Variabile DATABASE_URL non configurata.',
    };
  }
  try {
    const pool = getDbPool();
    await pool.query('SELECT 1');
    const tablesRes = await pool.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_type = 'BASE TABLE'
       ORDER BY table_name ASC`
    );
    return {
      configured: true,
      connected: true,
      tables: tablesRes.rows.map((r) => r.table_name),
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      tables: [],
      error: error instanceof Error ? error.message : 'Connessione PostgreSQL non riuscita.',
    };
  }
}
