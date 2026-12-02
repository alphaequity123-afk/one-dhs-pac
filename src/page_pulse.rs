//! The optional question "How useful was this for your work?" on course, resource and guidance pages, and one
//! plain line in every page's footer saying what is counted (owner decision, 2026-12-02). See tally.rs.
//! The published pages are kept as exported; the question and the line are added when a page is served.

const SCRIPT: &str = include_str!("page_pulse.js");
const STYLE: &str = include_str!("page_pulse.css");
pub const PRIVACY_LINE: &str = "We count anonymous page visits to improve the site, never who you are or what you finished.";

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn rfind(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).rposition(|w| w == needle)
}

/// Pages where the question fits: courses, resources, guidance and community pages, not menus, search or tools.
pub fn asks_on(path: &str) -> bool {
    const PLACES: [&str; 12] = ["courses", "r", "learn", "learning", "trainings", "practice", "minnesota-communities", "topics", "equity-centered-practice", "work", "areas", "one-dsd"];
    let mut parts = path.trim_start_matches('/').split('/');
    let first = parts.next().unwrap_or("");
    let deeper = parts.next().is_some_and(|p| !p.is_empty());
    PLACES.contains(&first) && (deeper || first == "equity-centered-practice")
}

fn insert_at(body: Vec<u8>, at: usize, addition: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(body.len() + addition.len());
    out.extend_from_slice(&body[..at]);
    out.extend_from_slice(addition.as_bytes());
    out.extend_from_slice(&body[at..]);
    out
}

pub fn inject(path: &str, counting: bool, body: Vec<u8>) -> Vec<u8> {
    let path = path.split(['?', '#']).next().unwrap_or("/");
    if !counting || path.starts_with("/api/") || path.starts_with("/_next/") || find(&body, b"id=\"pac-pulse-style\"").is_some() {
        return body;
    }
    let mut body = body;
    // The footer line, under the footer's tagline.
    if let Some(tag) = find(&body, b"class=\"pac-footer-tagline\"") {
        if let Some(close) = find(&body[tag..], b"</p>") {
            body = insert_at(body, tag + close + 4, &format!("<p class=\"pac-footer-privacy\">{PRIVACY_LINE}</p>"));
        }
    }
    // The About page's own privacy section says the same thing where people read about taking part.
    if path == "/about" {
        let said = b"They are not turned into a staff score or a supervisor report.";
        if let Some(at) = find(&body, said) {
            body = insert_at(body, at + said.len(), &format!(" {PRIVACY_LINE}"));
        }
    }
    let Some(at) = rfind(&body, b"</body>") else { return body };
    let script = if asks_on(path) { format!("<script id=\"pac-pulse-script\">{SCRIPT}</script>") } else { String::new() };
    insert_at(body, at, &format!("<style id=\"pac-pulse-style\">{STYLE}</style>{script}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const PAGE: &str = "<html><body><main><h1>Course</h1></main><footer><p class=\"pac-footer-tagline\">A place to learn, plan and act.</p></footer></body></html>";

    #[test]
    fn course_pages_get_the_question_and_every_page_gets_the_footer_line_once() {
        let once = inject("/courses/sample", true, PAGE.as_bytes().to_vec());
        let text = String::from_utf8(once.clone()).unwrap();
        assert!(text.contains("How useful was this for your work?"));
        assert!(text.contains("act.</p><p class=\"pac-footer-privacy\">We count anonymous page visits"));
        assert_eq!(inject("/courses/sample", true, once.clone()), once);
        let menu = String::from_utf8(inject("/learn", true, PAGE.as_bytes().to_vec())).unwrap();
        assert!(menu.contains("pac-footer-privacy") && !menu.contains("pac-pulse-script"));
    }

    #[test]
    fn nothing_is_added_when_counting_is_off() {
        assert_eq!(inject("/courses/sample", false, PAGE.as_bytes().to_vec()), PAGE.as_bytes().to_vec());
    }

    #[test]
    fn the_about_page_says_what_is_counted() {
        let about = "<html><body><main><p>They are not turned into a staff score or a supervisor report.</p></main></body></html>";
        let text = String::from_utf8(inject("/about", true, about.as_bytes().to_vec())).unwrap();
        assert!(text.contains("supervisor report. We count anonymous page visits to improve the site, never who you are or what you finished.</p>"));
    }

    #[test]
    fn the_question_shows_on_content_pages_only() {
        for p in ["/courses/a", "/r/a", "/learn/leadership", "/minnesota-communities/somali", "/equity-centered-practice"] {
            assert!(asks_on(p), "{p}");
        }
        for p in ["/", "/learn", "/library", "/ask", "/calendar", "/welcome", "/courses"] {
            assert!(!asks_on(p), "{p}");
        }
    }

    #[test]
    fn the_script_and_style_never_close_their_own_tags() {
        assert!(!SCRIPT.contains("</script"));
        assert!(!STYLE.contains("</style"));
    }
}
