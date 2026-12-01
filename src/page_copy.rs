//! Printed and saved pages (owner, 2026-12-01): every page prints with only its own content, without the
//! site's header, menus, Ask panel, feedback box or footer, and reading pages offer "Save this page" as a
//! clean PDF or Word copy. The published pages are kept as exported; the style and script are added when a
//! page is served, just before the closing body tag.

const SCRIPT: &str = include_str!("page_copy.js");
const STYLE: &str = include_str!("page_copy.css");

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn rfind(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).rposition(|w| w == needle)
}

pub fn inject(path: &str, body: Vec<u8>) -> Vec<u8> {
    let path = path.split(['?', '#']).next().unwrap_or("/");
    if path.starts_with("/api/") || path.starts_with("/_next/") || find(&body, b"id=\"pac-page-copy-style\"").is_some() {
        return body;
    }
    let Some(at) = rfind(&body, b"</body>") else { return body };
    let addition = format!("<style id=\"pac-page-copy-style\">{STYLE}</style><script id=\"pac-page-copy-script\">{SCRIPT}</script>");
    let mut out = Vec::with_capacity(body.len() + addition.len());
    out.extend_from_slice(&body[..at]);
    out.extend_from_slice(addition.as_bytes());
    out.extend_from_slice(&body[at..]);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_page_gets_the_print_style_once_before_the_closing_body_tag() {
        let page = b"<html><body><main><h1>Title</h1></main></body></html>".to_vec();
        let once = inject("/learn", page);
        let text = String::from_utf8(once.clone()).unwrap();
        assert!(text.contains("@media print"));
        assert!(text.ends_with("</script></body></html>"));
        assert_eq!(inject("/learn", once.clone()), once);
    }

    #[test]
    fn the_script_and_style_never_close_their_own_tags() {
        assert!(!SCRIPT.contains("</script"));
        assert!(!STYLE.contains("</style"));
    }
}
