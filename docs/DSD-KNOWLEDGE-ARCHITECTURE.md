# One DSD knowledge architecture

This branch serves the DSD Library through six task groups and the existing subject homes. Each of the 21 current collections belongs to one task in `data/discovery/dsd-collection-purposes.json`. Unassigned future collections remain accessible under More collections. Published resource IDs and old URLs continue to identify their original work.

## Reading and retrieval

The job-aid and reflection directories query the published database. They include standalone records and exact instructional section labels in resource bodies. Search by course or resource title. Page links point into the source reading. These directories cover the named fields in the database. Additional activities in simulations and other application pages appear in the audit workbook.

Ask resolves a whole-question format request or a unique, visible title directly. Ambiguous titles and topical questions continue into existing retrieval. Before model selection, repeated passages share a slot only when their wording and source context match. Policy summaries recover an explicitly attributed original-source URL when exactly one usable URL appears on a Source line. Existing link repairs apply. Synthesis instructions distinguish examples, interpretation, uncertainty and source authority.

Apply the additive published-title index with the application's normal migration process. The lookup also works before migration. The optional SQLite catalogue described below is a reference build for inspection and offline retrieval. The web application continues to use PostgreSQL and its existing semantic search.

## Rebuilding the portable reference index

Run the following from the application checkout with Python 3 and SQLite FTS5. Supply the published dump directory containing `published.json.gz` and `passages-*.json.gz`, and the released Excel workbook. Use a new output filename. The tool validates SQLite integrity and foreign keys and checks that all passage occurrences resolve to a work.

```text
python scripts/kb/build_knowledge_store.py SNAPSHOT_DIR "One DSD knowledge catalogue.xlsx" data/discovery/dsd-collection-purposes.json rebuilt.sqlite
```

The `work` table contains published text and task, collection and parent assignments. `passage_text` stores each exact passage once. `passage_use` holds every passage ID, work ID, heading and sequence. The `cited_passages` view recovers the full attribution. `application_page`, `activity`, `file_asset`, `media_placement`, `reference` and `export_family` catalogue the surrounding application. `relation` records the source graph, including unreviewed overlap hints.

Find a resource by title in a read-only SQLite client.

```sql
SELECT w.title, w.slug, w.task
FROM work_search s JOIN work w ON w.rowid = s.rowid
WHERE work_search MATCH 'title:"accessible word documents"'
ORDER BY rank LIMIT 10;
```

Find relevant text first, then recover each citable use and its original source.

```sql
WITH found AS (
  SELECT rowid, rank FROM passage_search
  WHERE passage_search MATCH '"accessible documents"'
  ORDER BY rank LIMIT 5
)
SELECT w.title, w.slug, u.passage_id, u.heading, w.attributed_url
FROM found
JOIN passage_use u ON u.text_id = found.rowid
JOIN work w ON w.id = u.work_id
ORDER BY found.rank, w.title, u.ordinal;
```

## Release decision

Run the existing Ask, source and Library regressions, test source authority and compare the same production-like questions against both releases. Review retrieval recall, citation support, first-text and complete-answer latency by intent. Test page-aware and spoken paths, captions and transcript access. Retain the previous application and index for rollback. The Word report and workbook contain proposed acceptance thresholds and the pair-by-pair editorial queue.