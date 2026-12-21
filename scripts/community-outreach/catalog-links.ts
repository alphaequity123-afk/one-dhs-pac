/**
 * Builds data/community-outreach/catalog-links.json: for each item on the Community Outreach and Engagement pages
 * (a policy summary, a county agency, an organization, a designated provider, a system connection, a group of places
 * to reach people), the slug of its published library record, so the pages link straight to /r/<slug>.
 *
 *   node scripts/community-outreach/catalog-links.ts [--resources data/kb/resources.jsonl]
 *
 * The records come from the import file (npm run kb:build). An item is linked only when exactly one published record
 * matches it; the build stops if a record would be matched twice. tests/community-outreach.test.ts checks the result
 * against the import file whenever that file exists.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { catalogLinkKeys, type CatalogRecord } from "../../lib/community-outreach/catalog-keys.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ""), process.argv[i + 1]);
const resourcesPath = args.get("resources") ?? `${root}data/kb/resources.jsonl`;

const records: CatalogRecord[] = readFileSync(resourcesPath, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
const read = (file: string) => JSON.parse(readFileSync(`${root}data/community-outreach/${file}`, "utf8"));
const connections = read("system-connections.json");
const { links, unmatched } = catalogLinkKeys(records, {
  policies: read("policies.json").policies,
  counties: read("county-agencies.json").counties,
  organizations: read("organizations.json").organizations,
  providerCategories: read("providers.json").categories,
  connections,
  sourceCategories: read("sourcing.json").categories,
});
writeFileSync(`${root}data/community-outreach/catalog-links.json`, `${JSON.stringify(links, null, 1)}\n`);
const counts = Object.fromEntries(Object.entries(links).map(([group, map]) => [group, Object.keys(map).length]));
console.log(JSON.stringify({ counts, unmatched }, null, 2));
