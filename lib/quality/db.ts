import "server-only";
import postgres from "postgres";
let client:postgres.Sql|undefined;
/** One bounded inspection connection, separate from the five request/Ask connections. */
export function qualityDb():postgres.Sql {
  if(!client){const url=process.env.DATABASE_URL;if(!url)throw new Error('Quality database is not configured.');
    client=postgres(url,{max:1,prepare:false,idle_timeout:20,connect_timeout:5,
      ssl:/localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url)?false:'require',
      connection:{application_name:'one-dsd-dhs-quality',statement_timeout:20000,lock_timeout:3000}});
  }
  return client;
}
