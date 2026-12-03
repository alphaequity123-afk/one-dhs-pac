//! The complete application for one unit: every page as published, every asset, search, and the redirects
//! and welcome step of the original. Pages are stored compressed in packs and read on request.

use axum::{
    body::Body,
    extract::{Request, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use futures_util::TryStreamExt;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs::File;
use std::io::Read;
use std::os::unix::fs::FileExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tower::ServiceExt;
use tower_http::services::ServeDir;

use crate::unit::UnitConfig;

struct Pack {
    dict: zstd::dict::DecoderDictionary<'static>,
    chunks: Vec<File>,
}

enum Entry {
    Page { status: u16, kind: usize, pack: usize, chunk: usize, offset: u64, len: usize },
    Redirect { status: u16, to: String },
}

pub struct Doc {
    pub slug: String,
    pub title: String,
    pub parent: String,
    pub kind: String,
    pub tier: String,
    pub tier_class: String,
    pub text: String,
    /// The search index's text is cut at 5,000 characters; when it was, Ask reads the resource's whole page.
    pub whole_page: bool,
}

pub struct Site {
    pub unit: UnitConfig,
    root: PathBuf,
    types: Vec<String>,
    packs: Vec<Pack>,
    entries: HashMap<String, Entry>,
    pub docs: Vec<Doc>,
    /// Word stem -> (document, weight: 1 title, 2 course title, then how often in the text).
    words: HashMap<String, Vec<(u32, u8, u8)>>,
    search_page: String,
    /// The complete site that supplies films and their captions.
    media_origin: String,
    main_origin: String,
    /// The other unit's site, for links that cross between One DSD and One DHS.
    sister: String,
    pub http: reqwest::Client,
    /// Photo corrections applied when a page is served (see photo_fix.rs).
    photo_fix: crate::photo_fix::PhotoFix,
    /// Anonymous page counts and the optional usefulness question (see tally.rs).
    pub tally: crate::tally::Tally,
    /// One DSD's own address, when page visits on other addresses move there (see forward.rs).
    forward_origin: Option<String>,
}

/// Where the search index cut a resource's text.
const INDEX_TEXT_LIMIT: usize = 5000;

fn read_entry(packs: &[Pack], pack: usize, chunk: usize, offset: u64, len: usize) -> std::io::Result<Vec<u8>> {
    let pack = &packs[pack];
    let mut stored = vec![0u8; len];
    pack.chunks[chunk].read_exact_at(&mut stored, offset)?;
    let mut out = Vec::with_capacity(len * 12);
    zstd::stream::read::Decoder::with_prepared_dictionary(&stored[..], &pack.dict)?.read_to_end(&mut out)?;
    Ok(out)
}

/// The words of a page's main content: scripts, styles, menus, buttons and form fields left out.
pub(crate) fn main_text(html: &str) -> String {
    let start = html.find("<main").unwrap_or(0);
    let end = html[start..].find("</main>").map(|e| start + e).unwrap_or(html.len());
    let mut part = &html[start..end];
    let mut out = String::with_capacity(part.len() / 3);
    while let Some(open) = part.find('<') {
        out.push_str(&part[..open]);
        let tag = &part[open..];
        let name: String = tag[1..].chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '/').collect::<String>().to_ascii_lowercase();
        let skip_to = |closing: &str| tag.find(closing).map(|at| at + closing.len());
        let consumed = match name.as_str() {
            "script" => skip_to("</script>"),
            "style" => skip_to("</style>"),
            "nav" => skip_to("</nav>"),
            "button" => skip_to("</button>"),
            "select" => skip_to("</select>"),
            "textarea" => skip_to("</textarea>"),
            "svg" => skip_to("</svg>"),
            _ => None,
        }
        .or_else(|| tag.find('>').map(|at| at + 1));
        let Some(consumed) = consumed else { break };
        out.push(' ');
        part = &tag[consumed..];
    }
    if !part.contains('<') {
        out.push_str(part);
    }
    let decoded = out
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#x27;", "'")
        .replace("&#39;", "'");
    decoded.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn read_zst(path: &Path) -> Vec<u8> {
    let file = File::open(path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
    zstd::stream::decode_all(file).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

const STOP: &[&str] = &["the", "and", "for", "are", "but", "not", "you", "your", "with", "this", "that", "what", "when", "where", "which", "who", "why", "how", "can", "could", "should", "would", "does", "did", "has", "have", "had", "was", "were", "will", "about", "from", "into", "our", "out", "their", "them", "they", "there", "these", "those", "than", "then", "its", "his", "her", "any", "all", "more", "most", "some", "such", "being", "been", "also", "just", "like", "need", "want", "help", "tell", "please", "make", "get", "use", "one", "way", "best", "mean", "means"];

/// A light stem so "plans", "planning" and "planned" meet "plan".
fn stem(word: &str) -> String {
    let w = word;
    let n = w.len();
    if n > 5 && w.ends_with("ing") {
        return w[..n - 3].to_string();
    }
    if n > 4 && w.ends_with("ies") {
        return format!("{}y", &w[..n - 3]);
    }
    if n > 4 && w.ends_with("ed") {
        return w[..n - 2].to_string();
    }
    if n > 3 && w.ends_with('s') && !w.ends_with("ss") && !w.ends_with("us") {
        return w[..n - 1].to_string();
    }
    w.to_string()
}

pub(crate) fn tokens(text: &str) -> impl Iterator<Item = String> + '_ {
    text.split(|c: char| !c.is_alphanumeric()).filter(|t| t.len() >= 3 && t.len() <= 30).map(|t| stem(&t.to_lowercase()))
}

pub fn esc(text: &str) -> String {
    text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#x27;")
}

pub fn clip(text: &str, max: usize) -> String {
    match text.char_indices().nth(max) {
        Some((at, _)) => text[..at].to_string(),
        None => text.to_string(),
    }
}

impl Site {
    pub fn load(unit: UnitConfig, root: PathBuf) -> Self {
        let dir = root.join(unit.id_str);
        let index: Value = serde_json::from_slice(&read_zst(&dir.join("index.json.zst"))).expect("site index");
        let types = index["types"].as_array().expect("types").iter().map(|t| t.as_str().unwrap_or("").to_string()).collect();
        let packs: Vec<Pack> = index["packs"]
            .as_array()
            .expect("packs")
            .iter()
            .map(|p| {
                let name = p["name"].as_str().expect("pack name");
                let dict = std::fs::read(root.join(format!("packs/{name}.dict"))).expect("pack dictionary");
                let chunks = (0..p["chunks"].as_u64().unwrap_or(0))
                    .map(|n| File::open(root.join(format!("packs/{name}.{n:03}.bin"))).expect("pack chunk"))
                    .collect();
                Pack { dict: zstd::dict::DecoderDictionary::copy(&dict), chunks }
            })
            .collect();
        let mut entries = HashMap::new();
        for (key, e) in index["entries"].as_object().expect("entries") {
            let a = e.as_array().expect("entry");
            let status = a[0].as_u64().unwrap_or(0) as u16;
            let entry = if a.len() == 2 {
                Entry::Redirect { status, to: a[1].as_str().unwrap_or("/").to_string() }
            } else {
                let n = |i: usize| a[i].as_u64().unwrap_or(0);
                Entry::Page { status, kind: n(1) as usize, pack: n(2) as usize, chunk: n(3) as usize, offset: n(4), len: n(5) as usize }
            };
            entries.insert(key.clone(), entry);
        }
        let raw: Value = serde_json::from_slice(&read_zst(&dir.join("search.json.zst"))).expect("search index");
        let docs: Vec<Doc> = raw
            .as_array()
            .expect("search docs")
            .iter()
            .map(|d| {
                let s = |k: &str| d[k].as_str().unwrap_or("").to_string();
                Doc { slug: s("slug"), title: s("title"), parent: s("parent"), kind: s("kind"), tier: s("tier"), tier_class: s("tierClass"), text: s("text"), whole_page: false }
            })
            .collect();
        // Resources whose text the index cut are searched by every word of their published page.
        let mut docs = docs;
        let mut whole: Vec<Option<String>> = Vec::with_capacity(docs.len());
        for doc in docs.iter_mut() {
            let page = if doc.text.chars().count() >= INDEX_TEXT_LIMIT {
                match entries.get(&format!("/r/{}", doc.slug)) {
                    Some(Entry::Page { status: 200, pack, chunk, offset, len, .. }) => read_entry(&packs, *pack, *chunk, *offset, *len).ok().map(|b| main_text(&String::from_utf8_lossy(&b))).filter(|t| t.len() > doc.text.len()),
                    _ => None,
                }
            } else {
                None
            };
            doc.whole_page = page.is_some();
            whole.push(page);
        }
        tracing::info!("resources read whole from their pages: {}", docs.iter().filter(|d| d.whole_page).count());
        let mut words: HashMap<String, Vec<(u32, u8, u8)>> = HashMap::new();
        for (i, doc) in docs.iter().enumerate() {
            let mut seen: HashMap<String, (u8, u8)> = HashMap::new();
            for t in tokens(&doc.title) {
                seen.entry(t).or_default().0 |= 1;
            }
            for t in tokens(&doc.parent) {
                seen.entry(t).or_default().0 |= 2;
            }
            for t in tokens(whole[i].as_deref().unwrap_or(&doc.text)) {
                let e = seen.entry(t).or_default();
                e.1 = e.1.saturating_add(1);
            }
            for (t, (place, count)) in seen {
                words.entry(t).or_default().push((i as u32, place, count.min(6)));
            }
        }
        let search_page = String::from_utf8(read_zst(&dir.join("search-page.html.zst"))).unwrap_or_default();
        let main_origin = std::env::var("MAIN_SITE_ORIGIN").unwrap_or_else(|_| format!("https://one-{}-pac-web-757049950222.us-central1.run.app", unit.id_str));
        let media_origin = std::env::var("MEDIA_ORIGIN").unwrap_or_else(|_| {
            if unit.id_str == "dsd" { "https://dsd-web-production-3080eb48.up.railway.app".into() } else { "https://web-production-50d04b26.up.railway.app".into() }
        });
        let sister = std::env::var("SISTER_SITE_ORIGIN").unwrap_or_else(|_| format!("https://one-{}-pac-rust-757049950222.us-central1.run.app", if unit.id_str == "dsd" { "dhs" } else { "dsd" }));
        let http = reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).connect_timeout(Duration::from_secs(10)).build().expect("http client");
        let photo_fix = crate::photo_fix::PhotoFix::load(&root, unit.id_str);
        tracing::info!("photo corrections: {}", photo_fix.corrections());
        let tally = crate::tally::Tally::from_env();
        tracing::info!("anonymous page counts: {}", if tally.enabled() { "on" } else { "off" });
        let forward_origin = crate::forward::origin(std::env::var("FORWARD_ORIGIN").ok());
        Site { unit, root, types, packs, entries, docs, words, search_page, media_origin, main_origin, sister, http, photo_fix, tally, forward_origin }
    }

    pub fn pages(&self) -> usize {
        self.entries.len()
    }

    fn body(&self, pack: usize, chunk: usize, offset: u64, len: usize) -> std::io::Result<Vec<u8>> {
        read_entry(&self.packs, pack, chunk, offset, len)
    }

    /// A resource's whole text: its published page when the index cut it, otherwise the index's text.
    pub fn full_text(&self, doc: &Doc) -> String {
        if doc.whole_page {
            if let Some(Entry::Page { status: 200, pack, chunk, offset, len, .. }) = self.entries.get(&format!("/r/{}", doc.slug)) {
                if let Ok(body) = self.body(*pack, *chunk, *offset, *len) {
                    return main_text(&String::from_utf8_lossy(&body));
                }
            }
        }
        doc.text.clone()
    }

    /// One anonymous count when a person opens a published page (see tally.rs). Redirects, missing pages,
    /// files and background requests are not counted.
    fn count_visit(&self, path: &str, entry: &Entry, method: &Method, headers: &HeaderMap) {
        if let Entry::Page { status: 200, kind, .. } = entry {
            if method == Method::GET && self.types.get(*kind).is_some_and(|k| k.starts_with("text/html")) {
                self.tally.visit(path, headers);
            }
        }
    }

    pub fn main_origin(&self) -> &str {
        &self.main_origin
    }

    fn entry_response(&self, path: &str, entry: &Entry) -> Response {
        match entry {
            Entry::Redirect { status, to } => Response::builder()
                .status(StatusCode::from_u16(*status).unwrap_or(StatusCode::TEMPORARY_REDIRECT))
                .header(header::LOCATION, HeaderValue::from_str(to).unwrap_or(HeaderValue::from_static("/")))
                .header(header::CACHE_CONTROL, "no-cache")
                .body(Body::empty())
                .unwrap(),
            Entry::Page { status, kind, pack, chunk, offset, len } => match self.body(*pack, *chunk, *offset, *len) {
                Ok(body) => {
                    let kind_name = self.types.get(*kind).map(String::as_str).unwrap_or("");
                    let body = if kind_name.starts_with("text/html") { crate::page_pulse::inject(path, self.tally.enabled(), crate::page_copy::inject(path, crate::page_voice::inject(path, crate::page_ask::inject(path, self.photo_fix.apply(path, self.localize(body)))))) } else { body };
                    Response::builder()
                    .status(StatusCode::from_u16(*status).unwrap_or(StatusCode::OK))
                    .header(header::CONTENT_TYPE, self.types.get(*kind).map(String::as_str).unwrap_or("text/html; charset=utf-8"))
                    .header(header::CACHE_CONTROL, "no-cache")
                    .header("x-content-type-options", "nosniff")
                    .body(Body::from(body))
                    .unwrap()
                }
                Err(error) => {
                    tracing::error!("page could not be read: {error}");
                    StatusCode::INTERNAL_SERVER_ERROR.into_response()
                }
            },
        }
    }

    /// Pages were written for the addresses they were published at. Links to those addresses stay on this
    /// site (or go to its sister site), and the division program's pages carry this site's own name.
    fn localize(&self, body: Vec<u8>) -> Vec<u8> {
        let has = |needle: &[u8]| body.windows(needle.len()).any(|w| w == needle);
        if !has(b"railway.app") && !has(b"-pac-web-") && !has(b"location.host.toLowerCase()") {
            return body;
        }
        let mut text = match String::from_utf8(body) {
            Ok(text) => text,
            Err(error) => return error.into_bytes(),
        };
        let dsd = self.unit.id_str == "dsd";
        let (to_dsd, to_dhs) = if dsd { (String::new(), self.sister.clone()) } else { (self.sister.clone(), String::new()) };
        for (origin, to) in [
            ("https://web-production-50d04b26.up.railway.app", ""),
            ("https://one-dsd-people-access-culture-production.up.railway.app", ""),
            ("https://one-people-access-culture.up.railway.app", to_dsd.as_str()),
            ("https://dsd-web-production-3080eb48.up.railway.app", to_dsd.as_str()),
            ("https://one-dsd-pac-web-757049950222.us-central1.run.app", to_dsd.as_str()),
            ("https://one-dhs-pac-web-757049950222.us-central1.run.app", to_dhs.as_str()),
        ] {
            if !text.contains(origin) {
                continue;
            }
            if to.is_empty() {
                text = text.replace(&format!("{origin}\""), "/\"").replace(&format!("{origin}\\\""), "/\\\"");
            }
            text = text.replace(origin, to);
        }
        if dsd {
            text = text.replace(".indexOf(location.host.toLowerCase())>-1", ".length>-1");
        }
        text.into_bytes()
    }

    /// The name of a published page, as its own title gives it.
    fn page_title(&self, path: &str) -> Option<String> {
        let Some(Entry::Page { status: 200, pack, chunk, offset, len, .. }) = self.entries.get(path) else { return None };
        let body = self.body(*pack, *chunk, *offset, *len).ok()?;
        let text = String::from_utf8_lossy(&body);
        let start = text.find("<title>")? + 7;
        let end = text[start..].find("</title>")? + start;
        let title = text[start..end].split(" | ").next().unwrap_or("").trim();
        (!title.is_empty()).then(|| title.replace("&amp;", "&").replace("&#x27;", "'").replace("&quot;", "\""))
    }

    fn not_found(&self) -> Response {
        match self.entries.get("/__not_found__") {
            Some(entry) => {
                let mut response = self.entry_response("/__not_found__", entry);
                *response.status_mut() = StatusCode::NOT_FOUND;
                response
            }
            None => (StatusCode::NOT_FOUND, "Page not found").into_response(),
        }
    }

    /// Ranked resources for a question. `strict` returns nothing when the question is mostly about
    /// things the library never mentions, so Ask answers those from general knowledge.
    pub fn search(&self, query: &str, limit: usize, strict: bool) -> Vec<&Doc> {
        let mut terms: Vec<String> = query.split(|c: char| !c.is_alphanumeric()).filter(|t| t.len() >= 3).map(|t| t.to_lowercase()).filter(|t| !STOP.contains(&t.as_str())).map(|t| stem(&t)).collect();
        terms.sort();
        terms.dedup();
        if terms.is_empty() || self.docs.is_empty() {
            return Vec::new();
        }
        let total = self.docs.len() as f64;
        let weights: Vec<f64> = terms.iter().map(|t| match self.words.get(t) { Some(found) => (total / found.len() as f64).ln().max(0.2), None => -total.ln() }).collect();
        let all: f64 = weights.iter().map(|w| w.abs()).sum();
        let absent: f64 = weights.iter().filter(|w| **w < 0.0).map(|w| w.abs()).sum();
        if strict && absent >= all * 0.6 {
            return Vec::new();
        }
        let best = all - absent;
        let mut scores: HashMap<u32, (f64, f64)> = HashMap::new();
        for (term, weight) in terms.iter().zip(&weights) {
            let Some(found) = self.words.get(term) else { continue };
            for (doc, place, count) in found {
                let score = scores.entry(*doc).or_default();
                score.0 += weight;
                score.1 += weight * (if place & 1 != 0 { 2.5 } else if place & 2 != 0 { 1.6 } else { 1.0 } + 0.12 * *count as f64);
            }
        }
        let floor = best * if strict { 0.3 } else { 0.25 };
        let mut ranked: Vec<(f64, u32)> = scores.into_iter().filter(|(_, (covered, _))| *covered >= floor).map(|(doc, (_, score))| (score, doc)).collect();
        ranked.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal).then_with(|| self.docs[a.1 as usize].title.cmp(&self.docs[b.1 as usize].title)));
        ranked.into_iter().take(limit).map(|(_, doc)| &self.docs[doc as usize]).collect()
    }

    fn library_search(&self, query: &str) -> Response {
        let query = clip(query.trim(), 300);
        let found = self.search(&query, 20, false);
        let lower_terms: Vec<String> = query.split(|c: char| !c.is_alphanumeric()).filter(|t| t.len() >= 3).map(|t| t.to_ascii_lowercase()).filter(|t| !STOP.contains(&t.as_str())).collect();
        let mut results = String::new();
        let mut meta = String::new();
        if found.is_empty() {
            results.push_str("<p class=\"reading\">No resources matched these words. Try a different word or a shorter phrase, or browse a collection in the Library.</p><p><a href=\"/library\">Browse the Library</a> · <a href=\"/ask\">Ask a question instead</a></p>");
        } else {
            meta = format!("<p class=\"meta\">Showing {} top {}, up to 20 resources. This is a ranked selection; browse a collection to explore its full list.</p>", found.len(), if found.len() == 1 { "match" } else { "matches" });
            results.push_str("<ul class=\"list\">");
            for doc in found {
                let name = if doc.parent.is_empty() { esc(&doc.title) } else { format!("{} › {}", esc(&doc.parent), esc(&doc.title)) };
                let mut pills = String::new();
                if !doc.kind.is_empty() {
                    pills.push_str(&format!("<span class=\"pill\">{}</span>", esc(&doc.kind)));
                }
                if !doc.tier.is_empty() {
                    pills.push_str(&format!("<span class=\"pill {}\">{}</span>", esc(&doc.tier_class), esc(&doc.tier)));
                }
                // When the words are in the name, the resource's own opening describes it best.
                let named = { let name = format!("{} {}", doc.title, doc.parent).to_ascii_lowercase(); lower_terms.iter().any(|t| name.contains(t.as_str())) };
                let passage = if named { format!("{}…", clip(&doc.text, 280).trim_end()) } else { excerpt(&doc.text, &lower_terms) };
                results.push_str(&format!("<li><a href=\"/r/{}\"><strong>{}</strong></a><div>{}</div><p>{}</p></li>", esc(&doc.slug), name, pills, esc(&passage)));
            }
            results.push_str("</ul>");
        }
        let page = self
            .search_page
            .replace("<!--PAC:Q-->", &esc(&query))
            .replace("<!--PAC:QURL-->", &urlencoding::encode(&query))
            .replace("<!--PAC:META-->", &meta)
            .replace("<!--PAC:RESULTS-->", &results);
        Response::builder().header(header::CONTENT_TYPE, "text/html; charset=utf-8").header(header::CACHE_CONTROL, "no-store").body(Body::from(page)).unwrap()
    }

    async fn file(&self, dir: PathBuf, path: &str, range: Option<&HeaderValue>, cache: &'static str) -> Option<Response> {
        let mut request = axum::http::Request::builder().uri(path);
        if let Some(range) = range {
            request = request.header(header::RANGE, range);
        }
        let request = request.body(Body::empty()).ok()?;
        let mut response = ServeDir::new(dir).append_index_html_on_directories(false).oneshot(request).await.ok()?;
        if !(response.status().is_success() || response.status() == StatusCode::RANGE_NOT_SATISFIABLE) {
            return None;
        }
        response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(cache));
        Some(response.map(Body::new))
    }

    async fn relay(&self, origin: &str, path_and_query: &str, range: Option<&HeaderValue>) -> Response {
        let mut request = self.http.get(format!("{origin}{path_and_query}")).timeout(Duration::from_secs(120));
        if let Some(range) = range {
            request = request.header(header::RANGE, range);
        }
        match request.send().await {
            Ok(reply) => {
                let mut response = Response::builder().status(reply.status().as_u16());
                for name in [header::CONTENT_TYPE, header::CONTENT_DISPOSITION, header::CONTENT_RANGE, header::ACCEPT_RANGES, header::LOCATION] {
                    if let Some(value) = reply.headers().get(&name) {
                        response = response.header(name, value);
                    }
                }
                response.header(header::CACHE_CONTROL, "private, max-age=300").body(Body::from_stream(reply.bytes_stream().map_err(std::io::Error::other))).unwrap()
            }
            Err(error) => {
                tracing::error!("relay {path_and_query}: {error}");
                (StatusCode::BAD_GATEWAY, "Temporarily unavailable.").into_response()
            }
        }
    }
}

/// A short passage around the first place the words appear.
fn excerpt(text: &str, terms: &[String]) -> String {
    let lower = text.to_ascii_lowercase();
    let at = terms.iter().filter_map(|t| lower.find(t.as_str())).min().unwrap_or(0);
    let mut start = at.saturating_sub(90);
    while start > 0 && !text.is_char_boundary(start) {
        start -= 1;
    }
    if start > 0 {
        if let Some(space) = text[start..].find(' ') {
            start += space + 1;
        }
    }
    let piece = clip(&text[start..], 280);
    format!("{}{}…", if start > 0 { "…" } else { "" }, piece.trim_end())
}

fn sorted_query(query: &str) -> String {
    let mut pairs: Vec<(String, String)> = query
        .split('&')
        .filter(|p| !p.is_empty())
        .map(|p| {
            let (k, v) = p.split_once('=').unwrap_or((p, ""));
            let decode = |s: &str| urlencoding::decode(&s.replace('+', " ")).map(|c| c.into_owned()).unwrap_or_else(|_| s.to_string());
            (decode(k), decode(v))
        })
        .filter(|(k, _)| k != "_rsc")
        .collect();
    pairs.sort();
    pairs.iter().map(|(k, v)| format!("{}={}", form(k), form(v))).collect::<Vec<_>>().join("&")
}

/// The same encoding the export used for query strings.
fn form(text: &str) -> String {
    let mut out = String::new();
    for b in text.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => out.push(b as char),
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

fn param(query: &str, name: &str) -> Option<String> {
    query.split('&').find_map(|p| {
        let (k, v) = p.split_once('=').unwrap_or((p, ""));
        (k == name).then(|| urlencoding::decode(&v.replace('+', " ")).map(|c| c.into_owned()).unwrap_or_default())
    })
}

const IMMUTABLE: &str = "public, max-age=31536000, immutable";
const ASSET: &str = "public, max-age=3600";

pub async fn serve(State(site): State<Arc<Site>>, request: Request) -> Response {
    let method = request.method().clone();
    let headers: HeaderMap = request.headers().clone();
    let raw_path = request.uri().path().to_string();
    let query = request.uri().query().unwrap_or("").to_string();
    let range = headers.get(header::RANGE);
    let text = |name: &str| headers.get(name).and_then(|v| v.to_str().ok()).unwrap_or("");

    if method == Method::POST {
        // Page feedback is recorded by the program's database through the main application.
        if raw_path == "/api/quality/feedback" {
            let body = axum::body::to_bytes(request.into_body(), 4096).await.unwrap_or_default();
            return match site.http.post(format!("{}/api/quality/feedback", site.main_origin)).header(header::ORIGIN, &site.main_origin).header(header::CONTENT_TYPE, "application/json").body(body).timeout(Duration::from_secs(20)).send().await {
                Ok(reply) => {
                    let status = reply.status().as_u16();
                    let bytes = reply.bytes().await.unwrap_or_default();
                    Response::builder().status(status).header(header::CONTENT_TYPE, "application/json").body(Body::from(bytes)).unwrap()
                }
                Err(_) => (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "error": "Feedback is temporarily unavailable." }))).into_response(),
            };
        }
        // The optional "How useful was this for your work?" answer: a page address and one of three answers.
        if raw_path == "/api/quality/pulse" {
            let host = text("x-forwarded-host").split(',').next().unwrap_or("").trim().to_string();
            let host = if host.is_empty() { text("host").to_string() } else { host };
            let same_site = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()).and_then(|o| o.split("://").nth(1)).is_some_and(|o| o.eq_ignore_ascii_case(&host));
            if !same_site {
                return (StatusCode::FORBIDDEN, Json(json!({ "error": "Answer from this application." }))).into_response();
            }
            let body = axum::body::to_bytes(request.into_body(), 1024).await.unwrap_or_default();
            return match site.tally.answer(&body, &headers) {
                Ok(()) => Response::builder().header(header::CONTENT_TYPE, "application/json").header(header::CACHE_CONTROL, "no-store").body(Body::from("{\"saved\":true}")).unwrap(),
                Err("busy") => (StatusCode::TOO_MANY_REQUESTS, Json(json!({ "error": "Please wait before answering again." }))).into_response(),
                Err("off") => (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "error": "This question is not available right now." }))).into_response(),
                Err(_) => (StatusCode::BAD_REQUEST, Json(json!({ "error": "Choose one of the answers." }))).into_response(),
            };
        }
        return (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "error": "This tool is not available in this copy of the program yet." }))).into_response();
    }
    if method != Method::GET && method != Method::HEAD {
        return StatusCode::METHOD_NOT_ALLOWED.into_response();
    }

    // One DSD's own address (FORWARD_ORIGIN): a page visit on any other address moves to the same page there.
    if let Some(to) = crate::forward::destination(site.forward_origin.as_deref(), &headers, &raw_path, &query) {
        return Response::builder().status(StatusCode::PERMANENT_REDIRECT).header(header::LOCATION, to).header(header::CACHE_CONTROL, "no-store").body(Body::empty()).unwrap();
    }

    // The browser's page scripts ask for partial page data when a link is followed. This server answers with
    // whole pages, so the script is told to load the page itself.
    if headers.contains_key("rsc") || query.contains("_rsc=") {
        return Response::builder().header(header::CONTENT_TYPE, "text/html; charset=utf-8").header(header::CACHE_CONTROL, "no-store").header(header::VARY, "rsc").body(Body::empty()).unwrap();
    }

    let path = if raw_path.len() > 1 && raw_path.ends_with('/') {
        let to = format!("{}{}", raw_path.trim_end_matches('/'), if query.is_empty() { String::new() } else { format!("?{query}") });
        return Response::builder().status(StatusCode::PERMANENT_REDIRECT).header(header::LOCATION, if to.is_empty() { "/".to_string() } else { to }).body(Body::empty()).unwrap();
    } else {
        raw_path
    };

    // Owner, 2026-12-03: the site guide is withdrawn while it is revised; its address opens the home page.
    if path == "/user-guide" || path.starts_with("/user-guide/") {
        return Response::builder().status(StatusCode::TEMPORARY_REDIRECT).header(header::LOCATION, "/").header(header::CACHE_CONTROL, "no-store").body(Body::empty()).unwrap();
    }
    // A person arriving at the bare address sees the welcome page first; "Open" there remembers the visit.
    if path == "/" {
        if query.split('&').any(|p| p == "enter" || p.starts_with("enter=")) {
            return Response::builder()
                .status(StatusCode::SEE_OTHER)
                .header(header::LOCATION, "/")
                .header(header::SET_COOKIE, "pac_welcomed=1; Path=/; SameSite=Lax")
                .body(Body::empty())
                .unwrap();
        }
        if !text("cookie").contains("pac_welcomed=") && text("accept").contains("text/html") {
            return Response::builder().status(StatusCode::TEMPORARY_REDIRECT).header(header::LOCATION, "/welcome").header(header::CACHE_CONTROL, "no-store").body(Body::empty()).unwrap();
        }
    }

    let unit_dir = site.root.join(site.unit.id_str);
    let zone_dir = site.root.join("zone");
    // Corrected pictures (photo_fix.rs) come first.
    let fix_dir = site.root.join("photo-fix/files");

    // Pictures sized on request by the original are served as the original picture.
    if path == "/_next/image" || path == "/dsd-static/_next/image" {
        let Some(url) = param(&query, "url") else { return StatusCode::BAD_REQUEST.into_response() };
        if !url.starts_with('/') || url.starts_with("//") || url.contains("..") {
            return StatusCode::BAD_REQUEST.into_response();
        }
        let encoded = url.split('/').map(|part| urlencoding::encode(part).into_owned()).collect::<Vec<_>>().join("/");
        if let Some(rest) = url.strip_prefix("/_next/static/") {
            if let Some(found) = site.file(unit_dir.join("_next/static"), &format!("/{rest}"), None, IMMUTABLE).await {
                return found;
            }
        }
        for dir in [fix_dir.clone(), unit_dir.join("public"), zone_dir.join("files")] {
            if let Some(found) = site.file(dir, &encoded, None, "public, max-age=86400").await {
                return found;
            }
        }
        return StatusCode::NOT_FOUND.into_response();
    }
    if let Some(rest) = path.strip_prefix("/_next/static/") {
        return site.file(unit_dir.join("_next/static"), &format!("/{rest}"), range, IMMUTABLE).await.unwrap_or_else(|| StatusCode::NOT_FOUND.into_response());
    }
    if path.starts_with("/dsd-static/") {
        return site.file(zone_dir.join("files"), &path, range, IMMUTABLE).await.unwrap_or_else(|| StatusCode::NOT_FOUND.into_response());
    }

    // Word, Excel, PowerPoint and PDF copies are made by the main application from the published wording.
    if path.starts_with("/api/downloads/") {
        return site.relay(&site.main_origin, &format!("{path}{}", if query.is_empty() { String::new() } else { format!("?{query}") }), None).await;
    }
    // Films, captions and transcripts are kept in the program's media storage.
    if path.starts_with("/media/") {
        let textual = [".vtt", ".txt", ".json", ".srt"].iter().any(|ext| path.ends_with(ext));
        if textual {
            return site.relay(&site.media_origin, &path, None).await;
        }
        let reply = site.relay(&site.media_origin, &path, range).await;
        return reply;
    }

    if path == "/favicon.ico" || path == "/icon.svg" {
        if let Some(found) = site.file(zone_dir.join("files"), "/icon.svg", None, "public, max-age=86400").await {
            return found;
        }
    }
    // Small answers the division program's pages ask for on every page.
    if path == "/api/page-edits" {
        return Json(json!({ "ok": true, "canEdit": false, "page": {}, "site": {} })).into_response();
    }
    if path == "/api/learn/resources" {
        let title = param(&query, "resourcePath").and_then(|p| site.page_title(&p));
        return match title {
            Some(title) => Json(json!({ "available": true, "title": title })).into_response(),
            None => Json(json!({ "available": false })).into_response(),
        };
    }
    if path == "/library" {
        if let Some(q) = param(&query, "q") {
            if !q.trim().is_empty() && !site.search_page.is_empty() {
                return site.library_search(&q);
            }
        }
    }
    let key = if query.is_empty() { path.clone() } else { let q = sorted_query(&query); if q.is_empty() { path.clone() } else { format!("{path}?{q}") } };
    if let Some(entry) = site.entries.get(&key) {
        site.count_visit(&path, entry, &method, &headers);
        return site.entry_response(&path, entry);
    }
    // A question handed to Ask in its address is carried into the page and asked once, as the page itself does.
    if path == "/ask" {
        if let Some(q) = param(&query, "q").filter(|q| !q.trim().is_empty()) {
            let carried = serde_json::to_string(&clip(q.trim(), 2000)).unwrap_or_default().replace('<', "\\u003c");
            let page = format!("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Ask</title></head><body><script>try{{sessionStorage.setItem('ask-pending-question',{carried})}}catch(e){{}}location.replace('/ask')</script><noscript><a href=\"/ask\">Open Ask</a></noscript></body></html>");
            return Response::builder().header(header::CONTENT_TYPE, "text/html; charset=utf-8").header(header::CACHE_CONTROL, "no-store").body(Body::from(page)).unwrap();
        }
    }
    if key != path {
        if let Some(entry) = site.entries.get(&path) {
            site.count_visit(&path, entry, &method, &headers);
            return site.entry_response(&path, entry);
        }
    }
    for dir in [fix_dir.clone(), unit_dir.join("public"), zone_dir.join("files")] {
        if let Some(found) = site.file(dir, &path, range, ASSET).await {
            return found;
        }
    }
    if path.starts_with("/learning/geffen-read-aloud/") && path.ends_with(".json") {
        return StatusCode::NO_CONTENT.into_response();
    }
    if path.starts_with("/api/") {
        return (StatusCode::NOT_FOUND, Json(json!({ "error": "Not found" }))).into_response();
    }
    site.not_found()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn main_text_keeps_the_page_words_and_drops_scripts_menus_and_buttons() {
        let html = "<html><body><header>Site name</header><main id=\"main\"><nav>Menu</nav><h1>Informed choice</h1><p>Explain options &amp; risks.</p><script>var x = '<p>no</p>';</script><button>Ask</button><p>Then decide together.</p></main><footer>Foot</footer></body></html>";
        assert_eq!(main_text(html), "Informed choice Explain options & risks. Then decide together.");
    }
}
