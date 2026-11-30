import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { applyDatabaseTarget } from "@adam/db";
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

function createLogisticsPool(connectionString: string): Pool {
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get("sslmode")?.toLowerCase();
  const wantsSsl =
    sslMode === "require" ||
    sslMode === "required" ||
    sslMode === "verify-ca" ||
    sslMode === "verify-full";

  if (wantsSsl) {
    url.searchParams.delete("sslmode");
  }

  return new Pool({
    connectionString: url.toString(),
    max: 5,
    ssl: wantsSsl ? { rejectUnauthorized: false } : undefined,
  });
}

@Injectable()
export class LogisticsDbService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    const { logisticsDatabaseUrl } = applyDatabaseTarget();
    this.pool = createLogisticsPool(logisticsDatabaseUrl);
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async withClient<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      return await fn(client);
    } finally {
      client.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
