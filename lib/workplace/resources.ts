import "server-only";
import { sql } from "../db";
import { undated } from "../source-dates";
import { workplaceSlugs } from "./catalog";
export type WorkplaceResource = {slug:string;title:string;summary:string;kind:string};
/** Explicitly curated records include tools, practice notes and courses. */
export async function workplaceResources() {
 return sql()<WorkplaceResource[]>`select slug,title,summary,kind from resources where slug=any(${workplaceSlugs()}) and status='published' and parent_id is null`.then(rows => rows.map(undated));
}
