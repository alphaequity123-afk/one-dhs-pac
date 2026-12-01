//! Read aloud for Ask.
//!
//! * `GET  /api/ask/live/config`  whether read aloud is available here (no secrets).
//! * `POST /api/ask/speak`        reads a written answer aloud in Kelly's approved voice.
//!
//! Ask itself is text only: questions are typed and answered in writing by the application's own Ask.

use crate::{env_opt, env_or, AppState};
use axum::{
    body::Body,
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use futures_util::TryStreamExt;
use serde::Deserialize;
use serde_json::json;
use std::{sync::Arc, time::Duration};

const MAX_SPEAK_CHARACTERS: usize = 10_000;

const KELLY_DEFAULT_URL: &str = "https://alphaequity123-afk--one-dsd-kelly-live-voice-kellyvoice-web.us-east.modal.run";
const KELLY_DEFAULT_AUDIENCE: &str = "https://alphaequity123-afk--one-dsd-kelly-live-voice-kellyvoice-web.modal.run";

/// How this deployment proves itself to Kelly's voice service.
enum Kelly {
    /// Google Cloud: the service's own identity, checked by the voice service. No stored key.
    Google { url: String, audience: String },
    /// A Modal proxy key and secret.
    Keyed { url: String, key: String, secret: String },
}

fn kelly() -> Option<Kelly> {
    if let (Some(url), Some(key), Some(secret)) = (env_opt("PAC_HOSTED_VOICE_URL"), env_opt("PAC_HOSTED_VOICE_KEY"), env_opt("PAC_HOSTED_VOICE_SECRET")) {
        return url.starts_with("https://").then_some(Kelly::Keyed { url, key, secret });
    }
    // On Cloud Run (K_SERVICE is set there) the approved Kelly service is used unless turned off.
    let on_cloud_run = env_opt("K_SERVICE").is_some();
    let url = env_opt("KELLY_VOICE_URL").or_else(|| on_cloud_run.then(|| KELLY_DEFAULT_URL.to_string()))?;
    if url == "off" || !url.starts_with("https://") { return None; }
    let audience = env_or("KELLY_VOICE_AUDIENCE", KELLY_DEFAULT_AUDIENCE);
    Some(Kelly::Google { url: url.trim_end_matches('/').to_string(), audience })
}

async fn google_identity_token(client: &reqwest::Client, audience: &str) -> Option<String> {
    let reply = client
        .get("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity")
        .query(&[("audience", audience), ("format", "full")])
        .header("Metadata-Flavor", "Google")
        .timeout(Duration::from_secs(5))
        .send().await.ok()?;
    if !reply.status().is_success() { return None; }
    reply.text().await.ok().map(|t| t.trim().to_string()).filter(|t| !t.is_empty())
}

/// A request made by this site's own pages (same host in Origin), not by another website.
fn same_origin(headers: &HeaderMap) -> bool {
    let host = headers
        .get("x-forwarded-host")
        .or_else(|| headers.get(header::HOST))
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    match headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) {
        Some(origin) => origin.split("://").nth(1).map(|o| o.eq_ignore_ascii_case(host)).unwrap_or(false),
        None => false,
    }
}

pub async fn config() -> Response {
    (
        [(header::CACHE_CONTROL, "no-store")],
        Json(json!({
            "unit": env_or("PAC_UNIT", "dhs"),
            "kellyVoice": kelly().is_some(),
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct SpeakBody {
    text: String,
}

fn speak_error(status: StatusCode, message: &str) -> Response {
    (status, [(header::CACHE_CONTROL, "no-store")], Json(json!({ "error": message }))).into_response()
}

/// Reads text aloud in Kelly's voice. The Kelly service streams server-sent events, each carrying one
/// verified WAV clip; they are passed through unchanged. Slow starts answer 303 to the same address.
pub async fn speak(State(state): State<Arc<AppState>>, headers: HeaderMap, Json(body): Json<SpeakBody>) -> Response {
    if !same_origin(&headers) {
        return speak_error(StatusCode::FORBIDDEN, "Please use Ask from its page on this site.");
    }
    let text = body.text.trim();
    if text.is_empty() || text.chars().count() > MAX_SPEAK_CHARACTERS {
        return speak_error(StatusCode::BAD_REQUEST, "Only answers of up to 10,000 characters can be read aloud.");
    }
    let Some(kelly) = kelly() else {
        return speak_error(StatusCode::SERVICE_UNAVAILABLE, "Listening is not available yet. The written answer is still here.");
    };
    let Ok(_slot) = state.speech_slots.try_acquire() else {
        return speak_error(StatusCode::TOO_MANY_REQUESTS, "Please wait a moment before listening again.");
    };
    let unavailable = || speak_error(StatusCode::SERVICE_UNAVAILABLE, "Listening is not available right now, but the written answer is still here.");
    let client = &state.forward; // does not follow redirects, so each one is checked here
    let (url, credentials): (String, Vec<(&str, String)>) = match kelly {
        Kelly::Keyed { url, key, secret } => (url, vec![("Modal-Key", key), ("Modal-Secret", secret)]),
        Kelly::Google { url, audience } => match google_identity_token(&state.providers, &audience).await {
            Some(token) => (format!("{url}/speech"), vec![("Authorization", format!("Bearer {token}"))]),
            None => { tracing::warn!("no Google identity for Kelly's voice service"); return unavailable(); }
        },
    };
    let with_credentials = |mut request: reqwest::RequestBuilder| { for (name, value) in &credentials { request = request.header(*name, value); } request.timeout(Duration::from_secs(580)) };
    let mut response = match with_credentials(client.post(&url)).json(&json!({ "text": text })).send().await {
        Ok(r) => r,
        Err(error) => { tracing::warn!(%error, "Kelly voice service did not answer"); return unavailable(); }
    };
    for _ in 0..3 {
        if response.status() != StatusCode::SEE_OTHER { break; }
        let next = response.headers().get(header::LOCATION).and_then(|v| v.to_str().ok())
            .and_then(|location| reqwest::Url::parse(&url).ok()?.join(location).ok())
            .filter(|next| reqwest::Url::parse(&url).map(|base| base.origin() == next.origin() && base.path() == next.path()).unwrap_or(false));
        let Some(next) = next else { return unavailable(); };
        response = match with_credentials(client.get(next)).send().await { Ok(r) => r, Err(_) => return unavailable() };
    }
    let content_type = response.headers().get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    if !response.status().is_success() || !(content_type.starts_with("text/event-stream") || content_type.starts_with("audio/")) {
        tracing::warn!(status = %response.status(), "Kelly voice service refused the request");
        return speak_error(StatusCode::SERVICE_UNAVAILABLE, "This answer could not be played, but the written answer is still here.");
    }
    Response::builder()
        .header(header::CONTENT_TYPE, content_type)
        .header(header::CACHE_CONTROL, "no-store, no-transform")
        .header("x-accel-buffering", "no")
        .header("x-content-type-options", "nosniff")
        .body(Body::from_stream(response.bytes_stream().map_err(std::io::Error::other)))
        .unwrap_or_else(|_| speak_error(StatusCode::INTERNAL_SERVER_ERROR, "Listening is not available right now."))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn other_sites_are_refused() {
        let mut h = HeaderMap::new();
        h.insert(header::HOST, "pac.example".parse().unwrap());
        assert!(!same_origin(&h));
        h.insert(header::ORIGIN, "https://evil.example".parse().unwrap());
        assert!(!same_origin(&h));
        h.insert(header::ORIGIN, "https://pac.example".parse().unwrap());
        assert!(same_origin(&h));
    }
}
