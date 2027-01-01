import "server-only";
import { databaseConfigured, sql } from "./db";
import type { InsideUpdate } from "./inside-dsd";

const offline = { updates: [] as InsideUpdate[], available: false };

export async function readInsideUpdates() {
  if (!databaseConfigured()) return offline;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const query = sql()<InsideUpdate[]>`select id,title,summary from inside_dsd_updates order by published_at desc limit 20`;
    const updates = await Promise.race([
      query,
      new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 3500); }),
    ]);
    if (updates === null) {
      query.cancel();
      return offline;
    }
    return { updates, available: true };
  } catch {
    return offline;
  } finally {
    clearTimeout(timer);
  }
}
