//! The leadership teaching is read aloud by John (owner, 2026-12-02). The saved leadership module pages still carry
//! the earlier read-aloud buttons, which spoke in the device's built-in voice. Until those pages are saved again
//! from the corrected application, the same three buttons are taken over as a page is served and read by John
//! through /api/ask/read-aloud. A page saved from the corrected application no longer carries the earlier wording
//! and is left exactly as saved, so this retires itself.

const SCRIPT: &str = include_str!("page_voice.js");
/// What the earlier component printed on the saved page before its buttons appeared.
const EARLIER: &[u8] = b"The complete teaching is available as text below.";
const MARK: &[u8] = b"id=\"pac-page-voice-script\"";

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn rfind(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).rposition(|w| w == needle)
}

pub fn inject(path: &str, body: Vec<u8>) -> Vec<u8> {
    let path = path.split(['?', '#']).next().unwrap_or("/");
    if !path.starts_with("/learn/leadership/development/") || find(&body, EARLIER).is_none() || find(&body, MARK).is_some() {
        return body;
    }
    let Some(at) = rfind(&body, b"</body>") else { return body };
    let addition = format!("<script id=\"pac-page-voice-script\">{SCRIPT}</script>");
    let mut out = Vec::with_capacity(body.len() + addition.len());
    out.extend_from_slice(&body[..at]);
    out.extend_from_slice(addition.as_bytes());
    out.extend_from_slice(&body[at..]);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAVED: &str = "<html><body><main><h1>What your authority makes possible</h1><section class=\"development-reading\"><h2>Understand the decision</h2><p>The complete teaching is available as text below.</p><p>Leadership begins.</p></section></main></body></html>";

    #[test]
    fn a_saved_leadership_module_gets_johns_reading_once() {
        let once = inject("/learn/leadership/development/purpose-and-power", SAVED.as_bytes().to_vec());
        let text = String::from_utf8(once.clone()).unwrap();
        assert!(text.contains("voice: \"john\""));
        assert!(text.ends_with("</script></body></html>"));
        assert_eq!(inject("/learn/leadership/development/purpose-and-power?x=1", once.clone()), once);
    }

    #[test]
    fn other_pages_and_corrected_pages_are_left_as_saved() {
        let page = SAVED.as_bytes().to_vec();
        assert_eq!(inject("/learn/leadership", page.clone()), page);
        assert_eq!(inject("/learn/leadership/styles/directive", page.clone()), page);
        let corrected = SAVED.replace("The complete teaching is available as text below.", "Hear the core teaching read aloud.").into_bytes();
        assert_eq!(inject("/learn/leadership/development/purpose-and-power", corrected.clone()), corrected);
    }

    #[test]
    fn the_script_never_closes_its_own_tag_and_never_uses_the_device_voice() {
        assert!(!SCRIPT.contains("</script"));
        assert!(!SCRIPT.contains("speechSynthesis"));
    }
}
