# One DHS People, Access and Culture

The new build of One DHS People, Access and Culture. It holds the One DSD learning content in one knowledge base, organized into blocks and joined by a knowledge graph, so that Ask can find and reason over it.

This repository does not deploy over the live One DSD or One DHS sites. It needs its own database and its own Railway service.

## What is here

| Folder | What it holds |
| --- | --- |
| `app/`, `components/`, `lib/` | The application: Learn, Library, Ask, and the owner screens under `/manage` (sign-in, Edit, Unpublish, Publish, Archive, Restore). |
| `supabase/migrations/` | The database design. `0001` is the knowledge base. `0002` adds blocks, topics, competencies, job families and the knowledge graph. |
| `data/kb/source/` | The One DSD content export the import is built from, and `added-courses/` for courses written after it. |
| `data/media/` | One media manifest per course with video: each part's video, audio, captions, transcript, poster and chapters. |
| `data/kb/classification.json.gz` | The classification of that export. |
| `data/blocks/` | One manifest per block (75 blocks, 3,800 items) and the shared taxonomy in `_taxonomy.json`. |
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

The Docker build generates the import file. Railway's web service must run
`npm run deploy:prepare` before deployment: this migrates the database, loads the
curated resources and blocks, and fills missing search vectors. Running migrations
alone creates an empty catalog that cannot answer questions. The preparation step
requires the server-side OpenAI key and stops the release if indexing fails.
Existing passage vectors are retained, and publication states are preserved by the
resource loader. Set the service's pre-deploy timeout to allow the initial import.

Run these in order. Each can be run again safely.

```
npm run db:migrate             # create the tables and functions
npm run kb:build               # build data/kb/resources.jsonl from the export (no database needed)
npm run kb:load                # load resources and split them into passages
npm run kb:blocks              # load every block, its tags and its connections
npm run kb:embed               # create embeddings (needs OPENAI_API_KEY)
```

`npm run kb:blocks` validates every manifest first. A block with a problem is rejected whole and the others still load. It then checks the no-orphan rule in the database and exits with an error if any item has no topic, level, competency, job family or connection. The expected result is 75 blocks accepted, 3,800 items, 5,777 connections, no orphans, and nothing outside a block.

To check the manifests without a database: `node scripts/kb/load-blocks.ts --check`.

Profiles of individual people in the community research are left out of the import on purpose.

## Blocks

Course, deck and book manifests are written by `scripts/curation/manifests.py`. Reference blocks (job aids, policy summaries, the calendar, the directories, recordings) are written by `node scripts/kb/reference-blocks.ts`, which tags each item from its collection and connects it to the main course on its topic.

## Courses added after the export

A course written after the One DSD export is a JSON file in `data/kb/source/added-courses/`, taken word for word from its approved script (summary, key points per part, transcript by chapter, sources). Register it in `lib/kb/added-courses.ts`. `npm run kb:build` adds it as a course with one lesson per part, and its block in `data/blocks/added-courses.json` connects it to related courses.

Part 2 of Assertive Communication includes eight illustrated teaching chapters based on the established Water We Swim In visual pattern. The eight original portraits in `public/images/learning-guides` are recurring visual guides, not research participants or community spokespeople. Each chapter's `teaching` object carries its questions, actions, practice feedback, and annotated source links. These fields are included in the searchable course text so Ask can retrieve the same guidance learners see. The written lesson does not mark an unrecorded video as ready. Keep research findings, limitations, and practice inferences distinct when revising it.

A course written here in the Rise format (story, practice situations, checks) is one JSON file in `data/kb/source/authored-courses/`, registered in `lib/kb/authored-courses.ts`. See "Courses written in this repository" in `docs/RISE-COURSE-FORMAT.md`.

## Course media

A course's video and audio are listed in `data/media/<course>.json`. Each part has a `ready` flag, and the page shows the player only for ready parts, so the course is complete before the recordings exist. When the finished files are in a folder with `v1`, `v2` and so on, run `node scripts/media/mark-ready.ts <course> --from <folder> --base <where the files are served>` to copy in the chapters and mark the parts ready (`--check` reports without writing). The large files are not kept in this repository; `public/media/` is ignored by git.

## Develop and test

```
npm run dev                    # http://127.0.0.1:8920
npm run typecheck
npm test
```
