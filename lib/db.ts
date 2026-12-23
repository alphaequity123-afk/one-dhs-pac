import "server-only";
import postgres from "postgres";
import { googleDatabasePassword } from "./db-identity";
import { inInteractiveDb, interactiveDbTimeoutMs } from "./db-interactive";

/**
 * REVIEW_COPY=1 marks a separate copy put up for review. It may read the program's database
 * but every connection is read-only, so nothing done on the copy (page counts, feedback, ideas) is saved there.
 */
const reviewCopy = () => process.env.REVIEW_COPY === "1";

let client: postgres.Sql | undefined;
let interactive: postgres.Sql | undefined;

function connect(url: string, extra: postgres.Options<Record<string, never>> = {}): postgres.Sql {
  return postgres(url, { max: 5, idle_timeout: 20, prepare: false, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require",
    // Google Cloud: no stored password; each new connection signs in as the service itself.
    ...(process.env.DB_AUTH === "google" ? { password: () => googleDatabasePassword() } : {}),
    ...extra,
    ...(reviewCopy() ? { connection: { ...extra.connection, default_transaction_read_only: true } } : {}),
  });
}

export function sql(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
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
