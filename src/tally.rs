//! Anonymous page counts and the optional "How useful was this for your work?" question (owner decision,
//! 2026-12-02: keep the promise that learning is private, and measure the content rather than the people).
//!
//! What is counted: how often each published page is opened, and the three-way answer to the optional question.
//! What is never counted or kept: names, accounts, IP addresses, cookies, device IDs, progress, completions,
//! downloads, Ask questions or lesson answers. Totals are held in memory as page address -> number, then added
//! to the program database's monthly totals by the main application about once a minute.
//!
//! A sender's network address is used only to stop one browser from flooding the question: it is mixed with a
//! key made fresh each time the program starts, the original is never stored, and the mixed value is dropped
//! after ten minutes.

use axum::http::{header, HeaderMap};
use serde_json::{json, Value};
use std::collections::hash_map::RandomState;
use std::collections::HashMap;
use std::hash::BuildHasher;
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// Most different pages or answers held between sends; past this, new pages wait for the next send.
const HELD_LIMIT: usize = 20_000;
/// Most rows in one send.
const BATCH_ROWS: usize = 2_000;
/// Answers one browser can send in ten minutes.
const ANSWERS_PER_WINDOW: u32 = 30;
const WINDOW: Duration = Duration::from_secs(600);

pub const ANSWERS: [&str; 3] = ["very", "somewhat", "not_yet"];

pub struct Tally {
    enabled: bool,
    key: Option<String>,
    visits: Mutex<HashMap<String, u32>>,
    pulse: Mutex<HashMap<(String, &'static str), u32>>,
    limits: Mutex<HashMap<u64, (u32, Instant)>>,
    mixer: RandomState,
}

/// A published page address, as the program database accepts it: lower-case words joined by hyphens, no query,
/// no repeated or trailing slash, and never the owner's or the program's own working addresses.
pub fn page_address(path: &str) -> bool {
    if path.is_empty() || path.len() > 240 || !path.starts_with('/') {
        return false;
    }
    if path == "/" {
        return true;
    }
    let mut parts = path[1..].split('/');
    let first = parts.clone().next().unwrap_or("");
    if ["api", "manage", "_next", "dsd-static", "media"].contains(&first) {
        return false;
    }
    parts.all(|part| {
        let mut chars = part.chars();
        matches!(chars.next(), Some(c) if c.is_ascii_lowercase() || c.is_ascii_digit()) && chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
    })
}

/// A person opening a page in a browser, not a robot, a link preview, a prefetch or a page's own background request.
pub fn person_opening_a_page(headers: &HeaderMap) -> bool {
    let text = |name: &str| headers.get(name).and_then(|v| v.to_str().ok()).unwrap_or("").to_ascii_lowercase();
    let dest = text("sec-fetch-dest");
    if !dest.is_empty() && dest != "document" {
        return false;
    }
    if text("sec-purpose").contains("prefetch") || text("purpose").contains("prefetch") || headers.contains_key("next-router-prefetch") || headers.contains_key("rsc") {
        return false;
    }
    if !text("accept").contains("text/html") {
        return false;
    }
    let agent = text(header::USER_AGENT.as_str());
    if !agent.starts_with("mozilla/") {
        return false;
    }
    const ROBOTS: [&str; 18] = ["bot", "crawl", "spider", "slurp", "headless", "preview", "monitor", "uptime", "lighthouse", "pingdom", "scan", "fetch", "python", "curl", "wget", "java/", "facebookexternalhit", "embedly"];
    !ROBOTS.iter().any(|word| agent.contains(word))
}

impl Tally {
    pub fn from_env() -> Self {
        let setting = std::env::var("PAC_PAGE_COUNTS").unwrap_or_default().to_ascii_lowercase();
        Tally {
            enabled: !matches!(setting.as_str(), "off" | "false" | "0" | "no"),
            key: std::env::var("PAC_TALLY_KEY").ok().filter(|k| !k.is_empty()),
            visits: Mutex::new(HashMap::new()),
            pulse: Mutex::new(HashMap::new()),
            limits: Mutex::new(HashMap::new()),
            mixer: RandomState::new(),
        }
    }

    pub fn enabled(&self) -> bool {
        self.enabled
    }

    /// Count one opening of a published page.
    pub fn visit(&self, path: &str, headers: &HeaderMap) {
        if !self.enabled || !page_address(path) || !person_opening_a_page(headers) {
            return;
        }
        let mut visits = self.visits.lock().unwrap();
        if let Some(count) = visits.get_mut(path) {
            *count = count.saturating_add(1);
        } else if visits.len() < HELD_LIMIT {
            visits.insert(path.to_string(), 1);
        }
    }

    /// Whether this browser may send another answer now. The address is mixed and forgotten (see the top).
    fn allow(&self, address: &str) -> bool {
        let id = self.mixer.hash_one(address);
        let now = Instant::now();
        let mut limits = self.limits.lock().unwrap();
        if limits.len() >= 5_000 {
            limits.retain(|_, (_, until)| *until > now);
        }
        match limits.get_mut(&id) {
            Some((count, until)) if *until > now => {
                if *count >= ANSWERS_PER_WINDOW {
                    return false;
                }
                *count += 1;
                true
            }
            _ => {
                if limits.len() >= 5_000 {
                    return false;
                }
                limits.insert(id, (1, now + WINDOW));
                true
            }
        }
    }

    /// Count one answer to "How useful was this for your work?". Returns a short reason when it is not taken.
    pub fn answer(&self, body: &[u8], headers: &HeaderMap) -> Result<(), &'static str> {
        if !self.enabled {
            return Err("off");
        }
        let value: Value = serde_json::from_slice(body).map_err(|_| "invalid")?;
        let fields = value.as_object().ok_or("invalid")?;
        if fields.keys().any(|k| k != "target" && k != "answer") {
            return Err("invalid");
        }
        let target = fields.get("target").and_then(Value::as_str).ok_or("invalid")?;
        let answer = fields.get("answer").and_then(Value::as_str).ok_or("invalid")?;
        let answer = ANSWERS.iter().find(|a| **a == answer).copied().ok_or("invalid")?;
        if !page_address(target) {
            return Err("invalid");
        }
        let address = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()).and_then(|v| v.split(',').next()).unwrap_or("").trim().to_string();
        if !self.allow(&address) {
            return Err("busy");
        }
        let mut pulse = self.pulse.lock().unwrap();
        let held = pulse.len();
        let key = (target.to_string(), answer);
        if let Some(count) = pulse.get_mut(&key) {
            *count = count.saturating_add(1);
        } else if held < HELD_LIMIT {
            pulse.insert(key, 1);
        }
        Ok(())
    }

    fn take(&self) -> (HashMap<String, u32>, HashMap<(String, &'static str), u32>) {
        (std::mem::take(&mut *self.visits.lock().unwrap()), std::mem::take(&mut *self.pulse.lock().unwrap()))
    }

    fn put_back(&self, visits: HashMap<String, u32>, pulse: HashMap<(String, &'static str), u32>) {
        let mut held = self.visits.lock().unwrap();
        for (k, v) in visits {
            if let Some(count) = held.get_mut(&k) {
                *count = count.saturating_add(v);
            } else if held.len() < HELD_LIMIT {
                held.insert(k, v);
            }
        }
        let mut held = self.pulse.lock().unwrap();
        for (k, v) in pulse {
            if let Some(count) = held.get_mut(&k) {
                *count = count.saturating_add(v);
            } else if held.len() < HELD_LIMIT {
                held.insert(k, v);
            }
        }
    }

    /// Send the totals held since the last send to the main application, which adds them to this month's totals.
    /// Totals that could not be delivered are kept for the next send.
    pub async fn send(&self, http: &reqwest::Client, main_origin: &str) {
        if !self.enabled {
            return;
        }
        let (visits, pulse) = self.take();
        if visits.is_empty() && pulse.is_empty() {
            return;
        }
        let visit_rows: Vec<(String, u32)> = visits.iter().map(|(k, v)| (k.clone(), *v)).collect();
        let pulse_rows: Vec<(String, &'static str, u32)> = pulse.iter().map(|((t, a), v)| (t.clone(), *a, *v)).collect();
        let mut failed = false;
        let batches = visit_rows.len().div_ceil(BATCH_ROWS).max(pulse_rows.len().div_ceil(BATCH_ROWS));
        for n in 0..batches {
            let vs: Vec<Value> = visit_rows.iter().skip(n * BATCH_ROWS).take(BATCH_ROWS).map(|(t, c)| json!({ "target": t, "count": c })).collect();
            let ps: Vec<Value> = pulse_rows.iter().skip(n * BATCH_ROWS).take(BATCH_ROWS).map(|(t, a, c)| json!({ "target": t, "answer": a, "count": c })).collect();
            let mut request = http
                .post(format!("{main_origin}/api/quality/tallies"))
                .header(header::ORIGIN, main_origin)
                .header(header::CONTENT_TYPE, "application/json")
                .body(json!({ "visits": vs, "pulse": ps }).to_string())
                .timeout(Duration::from_secs(15));
            if let Some(key) = &self.key {
                request = request.header("x-pac-tally-key", key);
            }
            match request.send().await {
                Ok(reply) if reply.status().is_success() => {}
                Ok(reply) => {
                    tracing::warn!("page counts were not accepted: {}", reply.status());
                    failed = true;
                    break;
                }
                Err(error) => {
                    tracing::warn!("page counts could not be sent: {error}");
                    failed = true;
                    break;
                }
            }
        }
        if failed {
            // A batch that failed part way may have been added; keeping all for the next send could count some
            // twice. Totals are review signals, so the rare double count is preferred over losing a minute.
            self.put_back(visits, pulse);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    fn browser() -> HeaderMap {
        let mut h = HeaderMap::new();
        h.insert(header::USER_AGENT, HeaderValue::from_static("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"));
        h.insert(header::ACCEPT, HeaderValue::from_static("text/html,application/xhtml+xml"));
        h.insert("sec-fetch-dest", HeaderValue::from_static("document"));
        h
    }

    fn on() -> Tally {
        Tally { enabled: true, key: None, visits: Mutex::new(HashMap::new()), pulse: Mutex::new(HashMap::new()), limits: Mutex::new(HashMap::new()), mixer: RandomState::new() }
    }

    #[test]
    fn page_addresses_are_published_pages_only() {
        for p in ["/", "/learn", "/courses/lgbtq-inclusion-in-disability-services", "/r/community-african-american"] {
            assert!(page_address(p), "{p}");
        }
        for p in ["", "learn", "/Learn", "/learn/", "/a//b", "/library?q=alice", "/api/ask", "/manage/quality", "/_next/static/x", "/r/person@example.org"] {
            assert!(!page_address(p), "{p}");
        }
    }

    #[test]
    fn robots_prefetches_and_background_requests_are_not_counted() {
        let tally = on();
        tally.visit("/learn", &browser());
        let mut robot = browser();
        robot.insert(header::USER_AGENT, HeaderValue::from_static("Mozilla/5.0 (compatible; Googlebot/2.1)"));
        tally.visit("/learn", &robot);
        let mut prefetch = browser();
        prefetch.insert("sec-purpose", HeaderValue::from_static("prefetch"));
        tally.visit("/learn", &prefetch);
        let mut image = browser();
        image.insert("sec-fetch-dest", HeaderValue::from_static("image"));
        tally.visit("/learn", &image);
        tally.visit("/learn", &HeaderMap::new());
        tally.visit("/learn", &browser());
        assert_eq!(tally.visits.lock().unwrap().get("/learn"), Some(&2));
    }

    #[test]
    fn answers_hold_a_page_and_one_of_three_answers_and_nothing_about_the_sender() {
        let tally = on();
        let mut h = browser();
        h.insert("x-forwarded-for", HeaderValue::from_static("203.0.113.9, 10.0.0.1"));
        assert!(tally.answer(br#"{"target":"/learn","answer":"very"}"#, &h).is_ok());
        assert_eq!(tally.answer(br#"{"target":"/learn","answer":"score"}"#, &h), Err("invalid"));
        assert_eq!(tally.answer(br#"{"target":"/learn","answer":"very","name":"x"}"#, &h), Err("invalid"));
        assert_eq!(tally.answer(br#"{"target":"/manage","answer":"very"}"#, &h), Err("invalid"));
        let pulse = tally.pulse.lock().unwrap();
        assert_eq!(pulse.get(&("/learn".to_string(), "very")), Some(&1));
        let limits = tally.limits.lock().unwrap();
        assert_eq!(limits.len(), 1);
        drop(limits);
        let debug = format!("{:?}", tally.limits.lock().unwrap());
        assert!(!debug.contains("203.0.113.9"));
    }

    #[test]
    fn one_browser_cannot_flood_the_answers() {
        let tally = on();
        let h = browser();
        for _ in 0..ANSWERS_PER_WINDOW {
            assert!(tally.answer(br#"{"target":"/learn","answer":"somewhat"}"#, &h).is_ok());
        }
        assert_eq!(tally.answer(br#"{"target":"/learn","answer":"somewhat"}"#, &h), Err("busy"));
    }

    #[test]
    fn counting_can_be_switched_off() {
        let tally = Tally { enabled: false, ..on() };
        tally.visit("/learn", &browser());
        assert!(tally.visits.lock().unwrap().is_empty());
        assert_eq!(tally.answer(br#"{"target":"/learn","answer":"very"}"#, &browser()), Err("off"));
    }
}
