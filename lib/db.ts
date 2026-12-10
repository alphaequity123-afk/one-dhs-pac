import "server-only";
import postgres from "postgres";
import { googleDatabasePassword } from "./db-identity";

let client: postgres.Sql | undefined;

export function sql(): postgres.Sql {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set.");
    client = postgres(url, { max: 5, ...(process.env.COMBINED_REVIEW === "1" ? { connection: { default_transaction_read_only: true } } : {}), idle_timeout: 20, prepare: false, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require",
      // Google Cloud: no stored password; each new connection signs in as the service itself.
      ...(process.env.DB_AUTH === "google" ? { password: () => googleDatabasePassword() } : {}),
    });
  }
  return client;
}

export function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
