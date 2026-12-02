//! The optional question "How useful was this for your work?" on course, resource and guidance pages (owner
//! decision, 2026-12-02). See tally.rs. No added notes or explanatory lines on the pages (owner, 2026-12-02). The
//! published pages are kept as exported: the question is added by a script once the page's own script has set up
//! the page, because changing the page's markup on the server makes the page's script rebuild it.

const SCRIPT: &str = include_str!("page_pulse.js");
const STYLE: &str = include_str!("page_pulse.css");

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn rfind(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).rposition(|w| w == needle)
}

pub fn inject(path: &str, counting: bool, body: Vec<u8>) -> Vec<u8> {
    let path = path.split(['?', '#']).next().unwrap_or("/");
    if !counting || path.starts_with("/api/") || path.starts_with("/_next/") || find(&body, b"id=\"pac-pulse-style\"").is_some() {
        return body;
    }
    let Some(at) = rfind(&body, b"</body>") else { return body };
    let addition = format!("<style id=\"pac-pulse-style\">{STYLE}</style><script id=\"pac-pulse-script\">{SCRIPT}</script>");
    let mut out = Vec::with_capacity(body.len() + addition.len());
    out.extend_from_slice(&body[..at]);
    out.extend_from_slice(addition.as_bytes());
    out.extend_from_slice(&body[at..]);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const PAGE: &str = "<html><body><main><h1>Course</h1></main><footer><p class=\"pac-footer-tagline\">A place to learn, plan and act.</p></footer></body></html>";

    #[test]
    fn the_page_markup_is_left_as_published_and_the_script_is_added_once_before_the_closing_body_tag() {
        let once = inject("/courses/sample", true, PAGE.as_bytes().to_vec());
        let text = String::from_utf8(once.clone()).unwrap();
        assert!(text.starts_with("<html><body><main><h1>Course</h1></main><footer><p class=\"pac-footer-tagline\">A place to learn, plan and act.</p></footer><style id=\"pac-pulse-style\">"));
        assert!(text.ends_with("</script></body></html>"));
        assert_eq!(inject("/courses/sample", true, once.clone()), once);
    }

    #[test]
    fn the_script_asks_the_question_on_content_pages_and_adds_no_other_wording() {
        assert!(SCRIPT.contains("How useful was this for your work?"));
        for gone in ["We count anonymous", "pac-footer-privacy", "pac-about-privacy", "pac-pulse-note", "never who you are"] {
            assert!(!SCRIPT.contains(gone) && !STYLE.contains(gone), "{gone}");
        }
        assert!(SCRIPT.contains("courses|r|learn|learning|trainings|practice|minnesota-communities|topics|work|areas|one-dsd"));
    }

    #[test]
    fn nothing_is_added_when_counting_is_off() {
        assert_eq!(inject("/courses/sample", false, PAGE.as_bytes().to_vec()), PAGE.as_bytes().to_vec());
    }

    #[test]
    fn the_script_and_style_never_close_their_own_tags() {
        assert!(!SCRIPT.contains("</script"));
        assert!(!STYLE.contains("</style"));
    }
}
