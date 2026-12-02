//! Ask about this page (owner, 2026-12-01): every page except the home page and Ask itself gets a panel under
//! its own content where the person can question the page they are reading. The published pages are kept as
//! they were exported; the panel's script and style are added when a page is served, and the script adds the
//! panel only after the page's own script has finished setting up the page. Set PAGE_ASK=off to leave it out.

const SCRIPT: &str = include_str!("page_ask.js");
const STYLE: &str = include_str!("page_ask.css");
const WITHOUT: &[&str] = &["/ask", "/embedded-tools", "/share", "/owner", "/manage", "/login", "/search", "/api", "/_next", "/dsd-static"];

/// The welcome page has no Ask panel (owner, 2026-12-02): it is the slide, Open and the code, and people go into
/// the site to discover things. The saved welcome page was exported with the application's own panel in it, so
/// that panel is hidden with a style rule, the way a photo fix hides a picture: the page's markup and its script
/// still agree. Ask is unchanged on every other page.
const WELCOME_HIDE: &str = "<style id=\"pac-welcome-no-ask\">#page-ask,[data-ask-panel]{display:none!important}</style>";

fn welcome(path: &str) -> bool {
    let path = path.split(['?', '#']).next().unwrap_or("/");
    path == "/welcome" || path == "/welcome/"
}

fn enabled() -> bool {
    std::env::var("PAGE_ASK").map(|v| v != "off").unwrap_or(true)
}

/// Whether a page at this address gets the panel.
pub fn wanted(path: &str) -> bool {
    let path = path.split(['?', '#']).next().unwrap_or("/");
    path != "/" && !WITHOUT.iter().any(|p| path == *p || path.starts_with(&format!("{p}/")))
}

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn rfind(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).rposition(|w| w == needle)
}

/// Adds the panel's style and script just before the page's closing body tag. A page with no main content,
/// one that already has its own Ask panel, or one already given this panel is left as it is.
pub fn inject(path: &str, body: Vec<u8>) -> Vec<u8> {
    if welcome(path) {
        if find(&body, b"data-ask-panel").is_none() || find(&body, b"id=\"pac-welcome-no-ask\"").is_some() {
            return body;
        }
        let Some(at) = find(&body, b"</head>") else { return body };
        let mut out = Vec::with_capacity(body.len() + WELCOME_HIDE.len());
        out.extend_from_slice(&body[..at]);
        out.extend_from_slice(WELCOME_HIDE.as_bytes());
        out.extend_from_slice(&body[at..]);
        return out;
    }
    if !enabled() || !wanted(path) || find(&body, b"<main").is_none() || find(&body, b"data-ask-panel").is_some() || find(&body, b"id=\"pac-page-ask-script\"").is_some() {
        return body;
    }
    let Some(at) = rfind(&body, b"</body>") else { return body };
    let addition = format!("<style id=\"pac-page-ask-style\">{STYLE}</style><script id=\"pac-page-ask-script\">{SCRIPT}</script>");
    let mut out = Vec::with_capacity(body.len() + addition.len());
    out.extend_from_slice(&body[..at]);
    out.extend_from_slice(addition.as_bytes());
    out.extend_from_slice(&body[at..]);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const PAGE: &str = "<html><head><title>African American | One DSD</title></head><body><main id=\"main\"><h1>African American</h1></main><script src=\"/_next/x.js\"></script></body></html>";

    #[test]
    fn community_and_resource_pages_get_the_panel_before_the_closing_body_tag() {
        for path in ["/minnesota-communities/african-american", "/r/meeting-notes", "/learn", "/trainings/x?y=1"] {
            let out = String::from_utf8(inject(path, PAGE.as_bytes().to_vec())).unwrap();
            assert!(out.contains("<script id=\"pac-page-ask-script\">"), "{path}");
            assert!(out.ends_with("</script></body></html>"));
            assert!(out.find("pac-page-ask-script").unwrap() > out.find("</main>").unwrap());
            assert_eq!(out.matches("pac-page-ask-script").count(), 1);
        }
    }

    #[test]
    fn the_welcome_page_has_no_panel_and_its_saved_one_is_hidden() {
        // never given the injected panel
        assert_eq!(inject("/welcome", PAGE.as_bytes().to_vec()), PAGE.as_bytes());
        // the application's own saved panel is hidden, once
        let saved = PAGE.replace("<h1>", "<section id=\"page-ask\" data-ask-panel></section><h1>");
        let out = String::from_utf8(inject("/welcome", saved.clone().into_bytes())).unwrap();
        assert!(out.contains("<style id=\"pac-welcome-no-ask\">#page-ask,[data-ask-panel]{display:none!important}</style></head>"));
        assert_eq!(inject("/welcome", out.clone().into_bytes()), out.as_bytes());
        // every other page keeps its own panel untouched
        assert_eq!(inject("/learn", saved.clone().into_bytes()), saved.as_bytes());
        // "What's in it for you" sits under /welcome but is its own page: it keeps Ask
        assert_eq!(inject("/welcome/for-you", saved.clone().into_bytes()), saved.as_bytes());
    }

    #[test]
    fn home_ask_and_pages_without_main_content_are_left_alone() {
        for path in ["/", "/ask", "/ask/history", "/embedded-tools/kelly", "/share/abc", "/search"] {
            assert_eq!(inject(path, PAGE.as_bytes().to_vec()), PAGE.as_bytes(), "{path}");
        }
        let no_main = b"<html><body><p>x</p></body></html>".to_vec();
        assert_eq!(inject("/learn", no_main.clone()), no_main);
        let own_panel = PAGE.replace("<h1>", "<section data-ask-panel></section><h1>");
        assert_eq!(inject("/learn", own_panel.clone().into_bytes()), own_panel.as_bytes());
        let once = inject("/learn", PAGE.as_bytes().to_vec());
        assert_eq!(inject("/learn", once.clone()), once);
    }

    #[test]
    fn the_script_never_contains_a_closing_script_tag() {
        assert!(!SCRIPT.contains("</script"));
        assert!(!STYLE.contains("</style"));
    }
}
