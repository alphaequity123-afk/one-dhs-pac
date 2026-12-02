//! One DSD's own address. When FORWARD_ORIGIN is set (for One DSD, https://dsd.peopleaccessculture.com), a person
//! who opens a page on any other address of this service, such as its run.app address, is sent to the same page
//! there. Only top-level page visits move: API calls, media, files, prefetches and requests from other servers are
//! answered as before.

use axum::http::HeaderMap;

/// The configured origin, or None when it is unset or not a plain https origin.
pub fn origin(value: Option<String>) -> Option<String> {
    let value = value?.trim().trim_end_matches('/').to_string();
    let host = value.strip_prefix("https://")?;
    (!host.is_empty() && !host.contains(['/', '@', '?', '#', ' '])).then_some(value)
}

/// Where to send this request, or None to answer it here.
pub fn destination(origin: Option<&str>, headers: &HeaderMap, path: &str, query: &str) -> Option<String> {
    let origin = origin?;
    let text = |name: &str| headers.get(name).and_then(|v| v.to_str().ok()).unwrap_or("");
    let host = text("x-forwarded-host");
    let host = if host.is_empty() { text("host") } else { host };
    if host.eq_ignore_ascii_case(origin.trim_start_matches("https://")) {
        return None;
    }
    if text("sec-fetch-dest") != "document" || text("sec-fetch-mode") != "navigate" {
        return None;
    }
    if !text("sec-purpose").is_empty() || text("purpose") == "prefetch" {
        return None;
    }
    if path.starts_with("/api/") || path.starts_with("/media/") || path.starts_with("/_next/") || path.starts_with("/dsd-static/") {
        return None;
    }
    let last = path.rsplit('/').next().unwrap_or("");
    if let Some((_, ext)) = last.rsplit_once('.') {
        if FILES.contains(&ext.to_ascii_lowercase().as_str()) {
            return None;
        }
    }
    Some(format!("{origin}{path}{}", if query.is_empty() { String::new() } else { format!("?{query}") }))
}

const FILES: &[&str] = &[
    "ico", "png", "jpg", "jpeg", "webp", "avif", "gif", "svg", "mp3", "m4a", "wav", "mp4", "webm", "vtt", "pdf", "txt", "xml", "json", "js",
    "css", "map", "woff", "woff2", "ttf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "zip",
];

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    const NEW: &str = "https://dsd.peopleaccessculture.com";

    fn visit(host: &str) -> HeaderMap {
        let mut h = HeaderMap::new();
        h.insert("host", HeaderValue::from_str(host).unwrap());
        h.insert("sec-fetch-dest", HeaderValue::from_static("document"));
        h.insert("sec-fetch-mode", HeaderValue::from_static("navigate"));
        h
    }

    #[test]
    fn off_unless_a_plain_https_origin_is_set() {
        assert_eq!(origin(None), None);
        assert_eq!(origin(Some("".into())), None);
        assert_eq!(origin(Some("http://dsd.peopleaccessculture.com".into())), None);
        assert_eq!(origin(Some("https://dsd.peopleaccessculture.com/learn".into())), None);
        assert_eq!(origin(Some("https://dsd.peopleaccessculture.com/".into())).as_deref(), Some(NEW));
    }

    #[test]
    fn sends_a_page_visit_to_the_same_page() {
        let h = visit("one-dsd-pac-rust-757049950222.us-central1.run.app");
        assert_eq!(destination(Some(NEW), &h, "/learn", "browse=all").as_deref(), Some("https://dsd.peopleaccessculture.com/learn?browse=all"));
        assert_eq!(destination(Some(NEW), &h, "/", "").as_deref(), Some("https://dsd.peopleaccessculture.com/"));
    }

    #[test]
    fn answers_visits_on_its_own_address_and_when_unset() {
        assert_eq!(destination(Some(NEW), &visit("dsd.peopleaccessculture.com"), "/learn", ""), None);
        assert_eq!(destination(None, &visit("x.run.app"), "/learn", ""), None);
    }

    #[test]
    fn leaves_other_requests_alone() {
        let h = visit("x.run.app");
        for path in ["/api/ask", "/media/a.mp4", "/_next/static/a.js", "/dsd-static/a.css", "/images/a.webp", "/r/a.pdf"] {
            assert_eq!(destination(Some(NEW), &h, path, ""), None, "{path}");
        }
        let mut fetch = h.clone();
        fetch.insert("sec-fetch-dest", HeaderValue::from_static("empty"));
        assert_eq!(destination(Some(NEW), &fetch, "/learn", ""), None);
        let mut pre = h.clone();
        pre.insert("sec-purpose", HeaderValue::from_static("prefetch"));
        assert_eq!(destination(Some(NEW), &pre, "/learn", ""), None);
        let mut server = HeaderMap::new();
        server.insert("host", HeaderValue::from_static("x.run.app"));
        assert_eq!(destination(Some(NEW), &server, "/learn", ""), None);
    }
}
