"""Build a portable One DSD reference index from the published export and companion audit tables.
Usage: python build_knowledge_store.py <snapshot-dir> <catalogue-xlsx> <purpose-map-json> <new-output.sqlite>
"""

import sys, pathlib, sqlite3, json, gzip, hashlib, os, tempfile


def read_catalogue(file):
    """Read the saved row values, restoring full destinations from native Excel hyperlinks."""
    import posixpath, zipfile
    from xml.etree import ElementTree as ET

    main = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    rel = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"

    def targets(archive, part):
        relpart = posixpath.join(
            posixpath.dirname(part), "_rels", posixpath.basename(part) + ".rels"
        )
        if relpart not in archive.namelist():
            return {}
        return {
            x.get("Id"): x.get("Target") for x in ET.fromstring(archive.read(relpart))
        }

    wanted = {
        "Published resources",
        "Application pages",
        "Files and media",
        "Media placements",
        "Embedded activities",
        "Generated downloads",
        "External sources",
    }
    result = {}
    with zipfile.ZipFile(file) as archive:
        sheetpaths = targets(archive, "xl/workbook.xml")
        for sheet in ET.fromstring(archive.read("xl/workbook.xml")).iter(
            main + "sheet"
        ):
            name = sheet.get("name")
            if name not in wanted:
                continue
            target = sheetpaths[sheet.get(rel)]
            part = (
                target.lstrip("/")
                if target.startswith("/")
                else posixpath.normpath(posixpath.join("xl", target))
            )
            xml = ET.fromstring(archive.read(part))
            dest = targets(archive, part)
            links = {
                x.get("ref"): dest[x.get(rel)]
                for x in xml.iter(main + "hyperlink")
                if x.get(rel) in dest
            }
            rows = []
            for row in xml.iter(main + "row"):
                if int(row.get("r")) < 5:
                    continue
                values = []
                for c in row.findall(main + "c"):
                    coord = c.get("r")
                    col = 0
                    for letter in coord.rstrip("0123456789"):
                        col = col * 26 + ord(letter) - 64
                    if col < 2:
                        continue
                    while len(values) < col - 1:
                        values.append(None)
                    value = c.findtext(main + "v")
                    if c.get("t") == "inlineStr":
                        value = "".join(x.text or "" for x in c.iter(main + "t"))
                    elif value is not None and c.get("t", "n") == "n":
                        value = int(value) if value.isdigit() else float(value)
                    values[col - 2] = links.get(coord, value)
                if values:
                    rows.append(values)
            result[name] = rows
    if set(result) != wanted:
        raise ValueError("Catalogue is missing required worksheets")
    return result


def build(snapshot, catalogue, purpose_map, output):
    data = json.load(gzip.open(snapshot / "published.json.gz"))
    tables = read_catalogue(catalogue)
    purposes = {
        c: g["title"]
        for g in json.loads(purpose_map.read_text(encoding="utf8"))
        for c in g["collections"]
    }
    db = sqlite3.connect(output)
    db.executescript("""
      PRAGMA foreign_keys=ON;
      CREATE TABLE work(id TEXT PRIMARY KEY,slug TEXT UNIQUE NOT NULL,title TEXT NOT NULL,kind TEXT,collection TEXT,task TEXT,
        parent_id TEXT REFERENCES work(id) DEFERRABLE INITIALLY DEFERRED,topic TEXT,audience TEXT,summary TEXT,body TEXT,
        source_url TEXT,attributed_url TEXT,classification TEXT,owner TEXT,position INTEGER);
      CREATE INDEX work_family ON work(parent_id,position);
      CREATE INDEX work_name ON work(title COLLATE NOCASE);
      CREATE INDEX work_task ON work(task,kind);
      CREATE TABLE passage_text(id INTEGER PRIMARY KEY,digest TEXT UNIQUE NOT NULL,content TEXT NOT NULL);
      CREATE TABLE passage_use(passage_id INTEGER PRIMARY KEY,work_id TEXT NOT NULL REFERENCES work(id),ordinal INTEGER,
        heading TEXT,text_id INTEGER NOT NULL REFERENCES passage_text(id));
      CREATE INDEX usage_text ON passage_use(text_id);
      CREATE INDEX usage_work ON passage_use(work_id,ordinal);
      CREATE VIRTUAL TABLE passage_search USING fts5(content,content='passage_text',content_rowid='id',tokenize='unicode61');
      CREATE VIRTUAL TABLE work_search USING fts5(title,summary,task,kind,content='work',content_rowid='rowid');
      CREATE TABLE relation(from_id TEXT REFERENCES work(id),to_id TEXT REFERENCES work(id),kind TEXT,note TEXT);
      CREATE INDEX relation_from ON relation(from_id,kind);
      CREATE TABLE application_page(url TEXT PRIMARY KEY,title TEXT,task TEXT,route_family TEXT,placement TEXT,matched_slugs TEXT,status INTEGER);
      CREATE TABLE file_asset(url TEXT PRIMARY KEY,title TEXT,format TEXT,status TEXT,series TEXT,http INTEGER,response_type TEXT,origin TEXT);
      CREATE TABLE media_placement(url TEXT,host TEXT,title TEXT,format TEXT,host_title TEXT,delivery TEXT,PRIMARY KEY(url,host));
      CREATE TABLE activity(host TEXT,locator TEXT,title TEXT,format TEXT,parent_title TEXT,task TEXT,evidence TEXT);
      CREATE TABLE export_family(example_url TEXT,host TEXT,formats TEXT,label TEXT,host_count INTEGER);
      CREATE TABLE reference(url TEXT PRIMARY KEY,label TEXT,example_host TEXT,host_count INTEGER);
      CREATE VIEW cited_passages AS SELECT u.passage_id,w.id as work_id,w.slug,w.title,w.task,w.kind,w.classification,
        u.ordinal,u.heading,t.content,w.source_url,w.attributed_url FROM passage_use u JOIN work w ON w.id=u.work_id JOIN passage_text t ON t.id=u.text_id;
    """)
    reg = {x[13]: x for x in tables["Published resources"][1:]}
    for x in data["resources"]:
        a = reg[x["id"]]
        db.execute(
            "insert into work values (" + ",".join("?" * 16) + ")",
            (
                x["id"],
                x["slug"],
                x["title"],
                x["kind"],
                x["collection_id"],
                purposes[x["collection_id"]],
                x["parent_id"],
                x["topic_id"],
                json.dumps(x["audience"]),
                x["summary"],
                x["body"],
                x["source_url"],
                a[10] or None,
                a[9],
                x["owner"],
                x["position"],
            ),
        )
    seen = {}
    n = 0
    for part in sorted(snapshot.glob("passages-*.json.gz")):
        for x in json.load(gzip.open(part)):
            text = x["content"]
            digest = hashlib.sha256(text.encode("utf8")).hexdigest()
            if digest not in seen:
                seen[digest] = db.execute(
                    "insert into passage_text(digest,content) values (?,?)",
                    (digest, text),
                ).lastrowid
            db.execute(
                "insert into passage_use values (?,?,?,?,?)",
                (
                    int(x["id"]),
                    x["resource_id"],
                    x["ordinal"],
                    x["heading"],
                    seen[digest],
                ),
            )
            n += 1
    db.executemany(
        "insert into relation values (?,?,?,?)",
        [(x["from_id"], x["to_id"], x["kind"], x["note"]) for x in data["related"]],
    )
    for a in tables["Application pages"][1:]:
        db.execute(
            "insert into application_page values (?,?,?,?,?,?,?)", (a[5], *a[:5], a[6])
        )
    for a in tables["Files and media"][1:]:
        db.execute(
            "insert into file_asset values (?,?,?,?,?,?,?,?)",
            (a[6], *a[:4], a[7], a[8], a[9]),
        )
    for a in tables["Media placements"][1:]:
        db.execute(
            "insert into media_placement values (?,?,?,?,?,?)",
            (a[4], a[3], a[0], a[1], a[2], a[5]),
        )
    for a in tables["Embedded activities"][1:]:
        db.execute(
            "insert into activity values (?,?,?,?,?,?,?)",
            (a[4], a[5], a[0], a[1], a[2], a[3], a[6]),
        )
    for a in tables["Generated downloads"][1:]:
        db.execute(
            "insert into export_family values (?,?,?,?,?)",
            (a[3], a[1], a[2], a[0], a[4]),
        )
    for a in tables["External sources"][1:]:
        db.execute("insert into reference values (?,?,?,?)", (a[4], a[1], a[3], a[2]))
    for name in ("passage_search", "work_search"):
        db.execute(f"insert into {name}({name}) values ('rebuild')")
        db.execute(f"insert into {name}({name},rank) values ('integrity-check',1)")
    db.commit()
    assert db.execute("pragma integrity_check").fetchone()[0] == "ok"
    assert not db.execute("pragma foreign_key_check").fetchall()
    assert db.execute("select count(*) from cited_passages").fetchone()[0] == n
    print(
        "Passage citations:",
        n,
        "Exact stored texts:",
        len(seen),
        "Repeated copies avoided:",
        n - len(seen),
    )
    print(
        "Works:",
        db.execute("select count(*) from work").fetchone()[0],
        "Relations:",
        db.execute("select count(*) from relation").fetchone()[0],
    )
    print(
        "Example search:",
        db.execute(
            "select w.title from work_search s join work w on w.rowid=s.rowid where work_search match ? order by rank limit 3",
            ('title:"Accessible Word documents"',),
        ).fetchall(),
    )
    db.close()


def main():
    if len(sys.argv) != 5:
        raise SystemExit(__doc__)
    snapshot, catalogue, purpose_map, output = map(pathlib.Path, sys.argv[1:])
    if output.exists():
        raise SystemExit("Choose a new output path.")
    with tempfile.TemporaryDirectory(dir=output.parent) as directory:
        staged = pathlib.Path(directory) / "knowledge.sqlite"
        build(snapshot, catalogue, purpose_map, staged)
        # Atomically publish the checked file. A concurrent build cannot overwrite it.
        os.link(staged, output)


if __name__ == "__main__":
    main()
