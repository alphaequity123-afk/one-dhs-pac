//! Photos that stand for a group must show that group and match the page's subject (owner's rule,
//! December 1, 2026). The published pages are kept exactly as they were exported; this applies the
//! corrections when a page is served, from site/photo-fix/map.json:
//!
//! - `replace`: on one page, a picture (and its description) becomes the corrected one. Both the page's
//!   markup and the data the page's script reads are changed the same way, so the page stays consistent
//!   when its script takes over.
//! - `hide`: pictures withheld on one page. They are hidden with a style rule, so the page's markup and
//!   its script's data still agree; a lesson picture's caption stays, as the program itself shows it.
//! - `hide_figure`: pictures hidden together with their caption (a community page's lead photo).
//! - `band_pool`: the general stock pictures that resource and topic pages showed beside their title.
//!   Those pages show the title alone instead.
//!
//! New pictures are served from site/photo-fix/files.

use serde::Deserialize;
use std::collections::HashMap;
use std::path::Path;

#[derive(Deserialize, Default)]
struct MapFile {
    #[serde(default)]
    replace: Vec<Swap>,
    #[serde(default)]
    hide: HashMap<String, Vec<String>>,
    #[serde(default)]
    hide_figure: HashMap<String, Vec<String>>,
    #[serde(default)]
    band_pool: Vec<String>,
}

#[derive(Deserialize, Clone)]
struct Swap {
    page: String,
    from: String,
    to: String,
    #[serde(default)]
    alt_from: String,
    #[serde(default)]
    alt_to: String,
    /// "dsd" or "dhs" when the change belongs to one site only; empty for both.
    #[serde(default)]
    unit: String,
}

#[derive(Default)]
pub struct PhotoFix {
    replace: HashMap<String, Vec<Swap>>,
    hide: HashMap<String, Vec<String>>,
    hide_figure: HashMap<String, Vec<String>>,
    band_pool: Vec<String>,
}

/// How Next.js writes a picture's address inside an `/_next/image?url=` address.
fn encoded(path: &str) -> String {
    urlencoding::encode(path).into_owned()
}

/// Text as it appears in an HTML attribute written by React.
fn html_attr(text: &str) -> String {
    text.replace('&', "&amp;").replace('"', "&quot;").replace('\'', "&#x27;").replace('<', "&lt;").replace('>', "&gt;")
}

/// Text as it appears in the page's script data: a JSON string inside a JavaScript string.
fn script_data(text: &str) -> String {
    let json = serde_json::to_string(text).unwrap_or_default();
    let inner = &json[1..json.len().saturating_sub(1)];
    inner.replace('\\', "\\\\").replace('"', "\\\"")
}

/// A value safe inside a double-quoted CSS attribute selector.
fn css_value(text: &str) -> String {
    text.replace('\\', "\\\\").replace('"', "\\\"")
}

impl PhotoFix {
    pub fn load(root: &Path, unit: &str) -> Self {
        let path = root.join("photo-fix/map.json");
        let Ok(bytes) = std::fs::read(&path) else { return PhotoFix::default() };
        let map: MapFile = match serde_json::from_slice(&bytes) {
            Ok(map) => map,
            Err(error) => {
                tracing::error!("photo corrections could not be read ({}): {error}", path.display());
                return PhotoFix::default();
            }
        };
        let mut replace: HashMap<String, Vec<Swap>> = HashMap::new();
        for swap in map.replace.into_iter().filter(|swap| swap.unit.is_empty() || swap.unit == unit) {
            replace.entry(swap.page.clone()).or_default().push(swap);
        }
        PhotoFix { replace, hide: map.hide, hide_figure: map.hide_figure, band_pool: map.band_pool }
    }

    pub fn corrections(&self) -> usize {
        self.replace.values().map(Vec::len).sum::<usize>() + self.hide.values().map(Vec::len).sum::<usize>() + self.hide_figure.values().map(Vec::len).sum::<usize>()
    }

    fn band_page(path: &str) -> bool {
        path.starts_with("/r/") || path.starts_with("/topics/")
    }

    fn concerns(&self, path: &str) -> bool {
        self.replace.contains_key(path) || self.hide.contains_key(path) || self.hide_figure.contains_key(path) || (Self::band_page(path) && !self.band_pool.is_empty())
    }

    /// The page with its photo corrections applied. `path` is the page's address without its query.
    pub fn apply(&self, path: &str, body: Vec<u8>) -> Vec<u8> {
        if !self.concerns(path) {
            return body;
        }
        let mut text = match String::from_utf8(body) {
            Ok(text) => text,
            Err(error) => return error.into_bytes(),
        };
        if let Some(swaps) = self.replace.get(path) {
            for swap in swaps {
                text = text.replace(&encoded(&swap.from), &encoded(&swap.to)).replace(&swap.from, &swap.to);
                if !swap.alt_from.is_empty() && swap.alt_from != swap.alt_to {
                    text = text.replace(&html_attr(&swap.alt_from), &html_attr(&swap.alt_to)).replace(&script_data(&swap.alt_from), &script_data(&swap.alt_to));
                }
            }
        }
        let mut rules: Vec<String> = Vec::new();
        let hidden = |src: &String| format!("img[src=\"{}\"],img[src*=\"url={}&\"]", css_value(src), css_value(&encoded(src)));
        if let Some(srcs) = self.hide.get(path) {
            let selectors: Vec<String> = srcs.iter().map(hidden).collect();
            if !selectors.is_empty() {
                rules.push(format!("{}{{display:none!important}}", selectors.join(",")));
            }
        }
        if let Some(srcs) = self.hide_figure.get(path) {
            let selectors: Vec<String> = srcs.iter().map(|src| format!("figure:has(img[src=\"{}\"])", css_value(src))).collect();
            if !selectors.is_empty() {
                rules.push(format!("{}{{display:none!important}}", selectors.join(",")));
            }
        }
        if Self::band_page(path) && text.contains("pac-band-picture") {
            let pooled = self.band_pool.iter().any(|src| text.contains(&encoded(src)) || text.contains(&format!("\\\"src\\\":\\\"{src}\\\"")));
            if pooled {
                rules.push("html body .pac-band-picture{display:none!important}html body main .pac-band.pac-band{grid-template-columns:minmax(0,1fr)!important}".into());
                // The page asked the browser to fetch the band picture early; it is no longer shown.
                for src in &self.band_pool {
                    text = remove_preload(&text, &encoded(src));
                }
            }
        }
        if !rules.is_empty() {
            let style = format!("<style data-photo-fix=\"\">{}</style>", rules.join(""));
            if let Some(at) = text.find("</head>") {
                text.insert_str(at, &style);
            } else {
                text.insert_str(0, &style);
            }
        }
        text.into_bytes()
    }
}

/// Drops `<link rel="preload" as="image" ...>` tags that name the picture.
fn remove_preload(text: &str, needle: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(start) = rest.find("<link rel=\"preload\" as=\"image\"") {
        let Some(len) = rest[start..].find("/>") else { break };
        let tag = &rest[start..start + len + 2];
        out.push_str(&rest[..start]);
        if !tag.contains(needle) {
            out.push_str(tag);
        }
        rest = &rest[start + len + 2..];
    }
    out.push_str(rest);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fix(json: &str) -> PhotoFix {
        let dir = std::env::temp_dir().join(format!("photo-fix-test-{}", std::process::id() as u64 + json.len() as u64));
        std::fs::create_dir_all(dir.join("photo-fix")).unwrap();
        std::fs::write(dir.join("photo-fix/map.json"), json).unwrap();
        PhotoFix::load(&dir, "dsd")
    }

    #[test]
    fn a_cover_and_its_description_change_in_markup_and_script_data() {
        let f = fix(r#"{"replace":[{"page":"/courses/c1","from":"/images/covers/catalog/general-03.webp","to":"/images/covers/title-cards/c1.png","alt_from":"Two staff talk","alt_to":"Course one"}]}"#);
        let page = r#"<head></head><img alt="Two staff talk" src="/_next/image?url=%2Fimages%2Fcovers%2Fcatalog%2Fgeneral-03.webp&amp;w=3840"/><script>push([1,"{\"src\":\"/images/covers/catalog/general-03.webp\",\"alt\":\"Two staff talk\"}"])</script>"#;
        let out = String::from_utf8(f.apply("/courses/c1", page.as_bytes().to_vec())).unwrap();
        assert!(!out.contains("general-03"));
        assert!(out.contains("url=%2Fimages%2Fcovers%2Ftitle-cards%2Fc1.png&amp;"));
        assert!(out.contains(r#"\"src\":\"/images/covers/title-cards/c1.png\""#));
        assert!(out.contains(r#"alt="Course one""#) && out.contains(r#"\"alt\":\"Course one\""#));
        // Another course's page is left alone.
        assert_eq!(String::from_utf8(f.apply("/courses/c2", page.as_bytes().to_vec())).unwrap(), page);
    }

    #[test]
    fn withheld_lesson_pictures_are_hidden_without_changing_the_page() {
        let f = fix(r#"{"hide":{"/courses/c1/l1":["/images/covers/catalog/other-P667.webp"]}}"#);
        let page = r#"<html><head><title>x</title></head><body><figure><img src="/images/covers/catalog/other-P667.webp" alt="a"/><figcaption>Caption</figcaption></figure></body></html>"#;
        let out = String::from_utf8(f.apply("/courses/c1/l1", page.as_bytes().to_vec())).unwrap();
        assert!(out.contains(r#"<style data-photo-fix="">img[src="/images/covers/catalog/other-P667.webp"],img[src*="url=%2Fimages%2Fcovers%2Fcatalog%2Fother-P667.webp&"]{display:none!important}</style></head>"#));
        assert!(out.contains("<figcaption>Caption</figcaption>"));
    }

    #[test]
    fn resource_pages_drop_the_stock_band_picture() {
        let f = fix(r#"{"band_pool":["/images/home/communities.jpg"]}"#);
        let page = r#"<head><link rel="preload" as="image" imageSrcSet="/_next/image?url=%2Fimages%2Fdhs-logo.png&amp;w=384 1x"/><link rel="preload" as="image" imageSrcSet="/_next/image?url=%2Fimages%2Fhome%2Fcommunities.jpg&amp;w=384 384w"/></head><header class="pac-band"><img class="pac-band-picture" src="/_next/image?url=%2Fimages%2Fhome%2Fcommunities.jpg&amp;w=3840"/></header>"#;
        let out = String::from_utf8(f.apply("/r/some-resource", page.as_bytes().to_vec())).unwrap();
        assert!(out.contains(".pac-band-picture{display:none!important}"));
        assert!(out.contains("dhs-logo.png"));
        assert!(!out.contains(r#"imageSrcSet="/_next/image?url=%2Fimages%2Fhome%2Fcommunities.jpg"#));
        // Pages other than resources and topics keep their pictures.
        assert_eq!(String::from_utf8(f.apply("/learn", page.as_bytes().to_vec())).unwrap(), page);
    }

    #[test]
    fn a_community_lead_photo_is_hidden_with_its_caption() {
        let f = fix(r#"{"hide_figure":{"/minnesota-communities/latino/people":["/images/community-collection/c18.jpg"]}}"#);
        let page = "<head></head><figure><img src=\"/images/community-collection/c18.jpg\"/></figure>";
        let out = String::from_utf8(f.apply("/minnesota-communities/latino/people", page.as_bytes().to_vec())).unwrap();
        assert!(out.contains(r#"figure:has(img[src="/images/community-collection/c18.jpg"]){display:none!important}"#));
    }

    #[test]
    fn a_change_for_one_site_leaves_the_other_alone() {
        let json = r#"{"replace":[{"page":"/","from":"/images/home/communities.jpg","to":"/images/home/new.webp","alt_from":"Old","alt_to":"New","unit":"dsd"}]}"#;
        let page = r#"<head></head><img alt="Old" src="/_next/image?url=%2Fimages%2Fhome%2Fcommunities.jpg&amp;w=3840"/>"#;
        let dsd = String::from_utf8(fix(json).apply("/", page.as_bytes().to_vec())).unwrap();
        assert!(dsd.contains("url=%2Fimages%2Fhome%2Fnew.webp") && dsd.contains(r#"alt="New""#));
        let dir = std::env::temp_dir().join(format!("photo-fix-test-dhs-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("photo-fix")).unwrap();
        std::fs::write(dir.join("photo-fix/map.json"), json).unwrap();
        assert_eq!(String::from_utf8(PhotoFix::load(&dir, "dhs").apply("/", page.as_bytes().to_vec())).unwrap(), page);
    }

    #[test]
    fn no_map_changes_nothing() {
        let f = PhotoFix::load(Path::new("/nonexistent"), "dsd");
        assert_eq!(f.apply("/r/x", b"<head></head>pac-band-picture".to_vec()), b"<head></head>pac-band-picture".to_vec());
    }
}
