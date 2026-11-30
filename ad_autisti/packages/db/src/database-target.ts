export type DatabaseTarget = {
  mode: "development" | "production";
  mysqlDatabase: string;
  postgresDatabase: string;
  logisticsDatabaseUrl: string;
};

const MYSQL_KEYS = ["DATABASE_URL", "DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME", "DB_SSL"] as const;

const EXPECTED = {
  development: { mysql: "adam_dev", postgres: "defaultdb_dev" },
  production: { mysql: "adamdb", postgres: "defaultdb" },
} as const;

let appliedMode: DatabaseTarget["mode"] | null = null;

function readEnv(name: string): string {
  let value = process.env[name]?.trim() ?? "";
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

function databaseMode(): DatabaseTarget["mode"] {
  return readEnv("NODE_ENV") === "production" ? "production" : "development";
}

function postgresDatabaseName(connectionString: string): string {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("LOGISTICS_DATABASE_URL is not a valid Postgres URL.");
  }

  const name = decodeURIComponent(url.pathname.replace(/^\//, "").split("/")[0] ?? "");
  if (!name) {
    throw new Error("LOGISTICS_DATABASE_URL is missing the database name.");
  }

  return name;
}

function applyKey(key: string, suffix: "DEV" | "PROD"): void {
  const specific = readEnv(`${key}_${suffix}`);
  const fallback = readEnv(key);
  const value = specific || fallback;
  if (value) {
    process.env[key] = value;
  }
}

export function applyDatabaseTarget(): DatabaseTarget {
  const mode = databaseMode();
  const suffix = mode === "production" ? "PROD" : "DEV";

  if (appliedMode !== mode) {
    for (const key of MYSQL_KEYS) {
      applyKey(key, suffix);
    }
    applyKey("LOGISTICS_DATABASE_URL", suffix);
    appliedMode = mode;
  }

  const mysqlDatabase = readEnv("DB_NAME");
  const logisticsDatabaseUrl = readEnv("LOGISTICS_DATABASE_URL");
  const expected = EXPECTED[mode];

  if (mysqlDatabase !== expected.mysql) {
    throw new Error(
      `${mode} must use MySQL database ${expected.mysql}, but the selected database is ${mysqlDatabase || "(missing)"}.`,
    );
  }

  if (!logisticsDatabaseUrl) {
    throw new Error(`${mode} requires LOGISTICS_DATABASE_URL_${suffix} for Postgres database ${expected.postgres}.`);
  }

  const postgresDatabase = postgresDatabaseName(logisticsDatabaseUrl);
  if (postgresDatabase !== expected.postgres) {
    throw new Error(
      `${mode} must use Postgres database ${expected.postgres}, but the selected database is ${postgresDatabase}.`,
    );
  }

  return {
    mode,
    mysqlDatabase,
    postgresDatabase,
    logisticsDatabaseUrl,
  };
}
