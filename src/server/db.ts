import { neon, Pool as NeonPool, type NeonQueryFunction } from '@neondatabase/serverless';
import { Pool as PgPool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

declare global {
  var _larNeonPool: NeonPool | undefined;
  var _larPgPool: PgPool | undefined;
  var _larNeonHttp: NeonQueryFunction<false, true> | undefined;
}

export interface TenantQueryContext {
  role: string;
  structureId: string | null;
  structureIds?: string[];
  userEmail?: string | null;
}

function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : null;
}

function isLocalPostgresUrl(url: string): boolean {
  return /^postgres(ql)?:\/\/[^@]+@(localhost|127\.0\.0\.1)(:|\/)/i.test(url);
}

export function isNeonDatabaseUrl(): boolean {
  const url = getDatabaseUrl();
  return Boolean(url && !isLocalPostgresUrl(url));
}

export function isDatabaseConfigured(): boolean {
  if (getDatabaseUrl()) return true;
  return Boolean(
    process.env.INSTANCE_HOST?.trim() &&
      process.env.DB_USER?.trim() &&
      process.env.DB_NAME?.trim()
  );
}

export function getNeonSql(): NeonQueryFunction<false, true> | null {
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl || isLocalPostgresUrl(databaseUrl)) {
    return null;
  }
  if (!global._larNeonHttp) {
    global._larNeonHttp = neon(databaseUrl, { fullResults: true });
  }
  return global._larNeonHttp;
}

export function getDbPool(): NeonPool | PgPool {
  if (!isDatabaseConfigured()) {
    throw new Error(
      'Database PostgreSQL non configurato (impostare DATABASE_URL per Neon oppure INSTANCE_HOST, DB_USER e DB_NAME).'
    );
  }

  const databaseUrl = getDatabaseUrl();
  if (databaseUrl && !isLocalPostgresUrl(databaseUrl)) {
    if (!global._larNeonPool) {
      global._larNeonPool = new NeonPool({
        connectionString: databaseUrl,
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });
      global._larNeonPool.on('error', (error: Error) => {
        console.error('Errore inatteso sul pool Neon PostgreSQL:', error.message);
      });
    }
    return global._larNeonPool;
  }

  if (!global._larPgPool) {
    if (databaseUrl) {
      const disableSsl = /sslmode=disable/i.test(databaseUrl) || isLocalPostgresUrl(databaseUrl);
      global._larPgPool = new PgPool({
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
      global._larPgPool = new PgPool({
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

    global._larPgPool.on('error', (error: Error) => {
      console.error('Errore inatteso sul pool PostgreSQL:', error.message);
    });
  }

  return global._larPgPool;
}

export async function queryDb<T extends QueryResultRow>(
  text: string,
  params: readonly unknown[] = []
): Promise<QueryResult<T>> {
  const neonSql = getNeonSql();
  if (neonSql) {
    try {
      const result = await neonSql.query(text, [...params]);
      return {
        rows: result.rows as T[],
        rowCount: result.rowCount ?? result.rows.length,
        command: result.command ?? '',
        oid: 0,
        fields: result.fields ?? [],
      };
    } catch (error) {
      console.error('Esecuzione query Neon HTTP fallita:', error);
      throw new Error('Operazione database non disponibile al momento.', { cause: error });
    }
  }

  const pool = getDbPool();
  try {
    return await (pool as PgPool).query<T>(text, [...params]);
  } catch (error) {
    console.error('Esecuzione query PostgreSQL fallita:', error);
    throw new Error('Operazione database non disponibile al momento.', { cause: error });
  }
}

export interface TxQueryClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[]
  ): Promise<{ rows: T[]; rowCount: number | null }>;
}

export async function withTenantTransaction<T>(
  tenant: TenantQueryContext,
  callback: (client: TxQueryClient) => Promise<T>
): Promise<T> {
  const pool = getDbPool();
  let client: PoolClient | null = null;
  try {
    client = (await (pool as PgPool).connect()) as PoolClient;
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.current_role', $1, true)", [tenant.role]);
    await client.query("SELECT set_config('app.current_structure_id', $1, true)", [
      tenant.structureId ?? '',
    ]);
    await client.query("SELECT set_config('app.current_structure_ids', $1, true)", [
      (tenant.structureIds ?? (tenant.structureId ? [tenant.structureId] : [])).join(','),
    ]);
    await client.query("SELECT set_config('app.current_user_email', $1, true)", [
      tenant.userEmail ?? '',
    ]);
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    } else if (getNeonSql()) {
      // Fallback via Neon HTTP serverless se WebSocket non è raggiungibile in questo runtime
      try {
        const neonClient: TxQueryClient = {
          query: async <R extends QueryResultRow>(sqlText: string, params: readonly unknown[] = []) => {
            const res = await queryDb<R>(sqlText, params);
            return { rows: res.rows, rowCount: res.rowCount };
          },
        };
        return await callback(neonClient);
      } catch (httpErr) {
        console.error('Fallback HTTP multi-tenant Neon fallito:', httpErr);
        throw new Error('Transazione database non riuscita.', { cause: httpErr });
      }
    }
    console.error('Transazione multi-tenant PostgreSQL fallita:', error);
    throw new Error('Transazione database non riuscita.', { cause: error });
  } finally {
    if (client) {
      client.release();
    }
  }
}

export async function executeSqlScript(sqlScript: string): Promise<void> {
  const neonSql = getNeonSql();
  if (neonSql) {
    // Esegue gli statement DDL/DML idempotenti uno alla volta sul driver HTTPS di Neon
    const statements = splitSqlStatements(sqlScript);
    for (const stmt of statements) {
      await neonSql.query(stmt);
    }
    return;
  }

  const pool = getDbPool();
  await (pool as PgPool).query(sqlScript);
}

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inSingleQuote = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next = sql[i + 1] ?? '';

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        current += ch;
      }
      continue;
    }

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 1;
      }
      continue;
    }

    if (!inSingleQuote && ch === '-' && next === '-') {
      inLineComment = true;
      i += 1;
      continue;
    }

    if (!inSingleQuote && ch === '/' && next === '*') {
      inBlockComment = true;
      i += 1;
      continue;
    }

    if (ch === "'") {
      if (inSingleQuote && next === "'") {
        current += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      current += ch;
      continue;
    }

    if (!inSingleQuote && ch === ';') {
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        statements.push(trimmed);
      }
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail.length > 0) {
    statements.push(tail);
  }
  return statements;
}

export async function verifyDatabaseConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  driver: 'neon-serverless' | 'pg-pool' | 'none';
  tables: string[];
  error?: string;
}> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      driver: 'none',
      tables: [],
      error: 'Variabile DATABASE_URL non configurata.',
    };
  }
  const driver = isNeonDatabaseUrl() ? 'neon-serverless' : 'pg-pool';
  try {
    await queryDb('SELECT 1');
    const tablesRes = await queryDb<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_type = 'BASE TABLE'
       ORDER BY table_name ASC`
    );
    return {
      configured: true,
      connected: true,
      driver,
      tables: tablesRes.rows.map((r) => r.table_name),
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      driver,
      tables: [],
      error: error instanceof Error ? error.message : 'Connessione PostgreSQL non riuscita.',
    };
  }
}
