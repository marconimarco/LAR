import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

declare global {
  var _larPostgresPool: Pool | undefined;
}

export interface TenantQueryContext {
  role: string;
  structureId: string | null;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env.INSTANCE_HOST?.trim() &&
      process.env.DB_USER?.trim() &&
      process.env.DB_NAME?.trim()
  );
}

export function getDbPool(): Pool {
  if (!isDatabaseConfigured()) {
    throw new Error('Database PostgreSQL non configurato (variabili INSTANCE_HOST, DB_USER, DB_NAME mancanti).');
  }

  if (!global._larPostgresPool) {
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
      connectionTimeoutMillis: 5000,
    });

    global._larPostgresPool.on('error', (error: Error) => {
      console.error('Errore inatteso sul pool PostgreSQL Cloud SQL:', error.message);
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
