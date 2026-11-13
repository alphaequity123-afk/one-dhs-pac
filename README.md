# One DHS People, Access and Culture

The new build of One DHS People, Access and Culture. It holds the One DSD learning content in one knowledge base, organized into blocks and joined by a knowledge graph, so that Ask can find and reason over it.

This repository does not deploy over the live One DSD or One DHS sites. It needs its own database and its own Railway service.

## What is here

| Folder | What it holds |
| --- | --- |
| `app/`, `components/`, `lib/` | The application: Learn, Library, Ask, and the owner screens under `/manage` (sign-in, Edit, Unpublish, Publish, Archive, Restore). |
| `supabase/migrations/` | The database design. `0001` is the knowledge base. `0002` adds blocks, topics, competencies, job families and the knowledge graph. |
| `data/kb/source/` | The One DSD content export the import is built from. |
| `data/kb/classification.json.gz` | The classification of that export. |
| `data/blocks/` | One manifest per block (74 blocks, 3,799 items) and the shared taxonomy in `_taxonomy.json`. |
| `scripts/kb/` | Build the import set, load it, load the blocks, create embeddings. |
| `scripts/curation/` | The scripts that produced the classification, alignment and course block manifests. |
| `tests/` | Tests, including the manifest and no-orphan rules. |
| `docs/` | The writing standard. |

## Set up

Requires Node 22.18 or later and a Postgres database with the `vector` and `pg_trgm` extensions (Supabase has both).

```
npm install
cp .env.example .env.local     # then fill in DATABASE_URL, OWNER_PASSWORD and SESSION_SECRET
```

`OPENAI_API_KEY` is needed only for embeddings and Ask. Browsing, the import and the owner screens work without it.

## Run the import

Run these in order. Each can be run again safely.

```
npm run db:migrate             # create the tables and functions
npm run kb:build               # build data/kb/resources.jsonl from the export (no database needed)
npm run kb:load                # load resources and split them into passages
npm run kb:blocks              # load every block, its tags and its connections
npm run kb:embed               # create embeddings (needs OPENAI_API_KEY)
```

`npm run kb:blocks` validates every manifest first. A block with a problem is rejected whole and the others still load. It then checks the no-orphan rule in the database and exits with an error if any item has no topic, level, competency, job family or connection. The expected result is 74 blocks accepted, 3,799 items, 5,767 connections, no orphans, and nothing outside a block.

To check the manifests without a database: `node scripts/kb/load-blocks.ts --check`.

Profiles of individual people in the community research are left out of the import on purpose.

## Blocks

Course, deck and book manifests are written by `scripts/curation/manifests.py`. Reference blocks (job aids, policy summaries, the calendar, the directories, recordings) are written by `node scripts/kb/reference-blocks.ts`, which tags each item from its collection and connects it to the main course on its topic.

## Develop and test

```
npm run dev                    # http://127.0.0.1:8920
npm run typecheck
npm test
```
