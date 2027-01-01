import "server-only";
import postgres from "postgres";
import { googleDatabasePassword } from "./db-identity";
import { inInteractiveDb, interactiveDbTimeoutMs } from "./db-interactive";

let client: postgres.Sql | undefined;
let interactive: postgres.Sql | undefined;

function connect(url: string, extra: postgres.Options<Record<string, never>> = {}): postgres.Sql {
  return postgres(url, { max: 5, idle_timeout: 20, prepare: false, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require",
    // Google Cloud: no stored password; each new connection signs in as the service itself.
    ...(process.env.DB_AUTH === "google" ? { password: () => googleDatabasePassword() } : {}),
    ...extra,
  });
}

export function sql(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  // A local PGlite socket represents a single database session. Serialize queries
  // even across development reloads so separate requests cannot exchange results.
  if (process.env.PAC_LOCAL_PGLITE === "1" && new URL(url).hostname === "127.0.0.1") {
    const shared = globalThis as typeof globalThis & { pacPreviewSql?: Map<string, postgres.Sql> };
    const pool = shared.pacPreviewSql ??= new Map<string, postgres.Sql>();
    let preview = pool.get(url);
    if (!preview) {
      preview = connect(url, { max: 1 });
      pool.set(url, preview);
    }
    return preview;
  }
  // Work a person is waiting on (lib/db-interactive.ts) uses a few connections that the database limits per
  // statement. The limit is a setting of those connections only, so nothing else in the application changes.
  if (inInteractiveDb() && interactiveDbTimeoutMs() > 0) {
    interactive ??= connect(url, { max: 4, connect_timeout: 10, connection: { statement_timeout: interactiveDbTimeoutMs() } });
    return interactive;
  }
  client ??= connect(url);
  return client;
}

export function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
