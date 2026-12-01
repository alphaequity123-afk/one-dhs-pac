//! Ask Live.
//!
//! * `GET  /api/ask/live/config`  what this deployment can do (no secrets).
//! * `POST /api/ask/speak`        reads text aloud in Kelly's approved voice through the hosted Kelly service.
//! * `GET  /api/ask/live-ws`      a real Gemini Live session (BidiGenerateContent): microphone audio in,
//!                                spoken audio out, transcripts both ways, interruption handled by Gemini.
//!
//! Keys stay on the server. The browser never sees them and cannot choose the model or the instructions.

use crate::{env_opt, env_or, AppState};
use axum::{
    body::Body,
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use futures_util::{SinkExt, StreamExt, TryStreamExt};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{sync::Arc, time::Duration};
use tokio_tungstenite::{connect_async, tungstenite::Message as Upstream};

const MAX_SPEAK_CHARACTERS: usize = 10_000;
const MAX_CLIENT_FRAME_BYTES: usize = 256 * 1024;

fn unit_name() -> &'static str {
    if env_or("PAC_UNIT", "dhs") == "dsd" { "One DSD People, Access and Culture" } else { "One DHS People, Access and Culture" }
}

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

fn gemini_key() -> Option<String> {
    env_opt("GEMINI_API_KEY")
}

/// On Google Cloud the service's own identity reaches Gemini Live through Vertex AI, so no key is stored.
fn vertex_project() -> Option<String> {
    if gemini_key().is_some() { return None; }
    env_opt("VERTEX_PROJECT")
}

fn vertex_location() -> String {
    env_or("VERTEX_LIVE_LOCATION", "us-central1")
}

fn live_available() -> bool {
    gemini_key().is_some() || vertex_project().is_some()
}

async fn google_access_token(client: &reqwest::Client) -> Option<String> {
    if let Some(token) = env_opt("VERTEX_ACCESS_TOKEN") { return Some(token); }
    let reply = client
        .get("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token")
        .header("Metadata-Flavor", "Google")
        .timeout(Duration::from_secs(5))
        .send().await.ok()?;
    reply.json::<Value>().await.ok()?.get("access_token")?.as_str().map(str::to_string)
}

fn live_model() -> String {
    if let Some(project) = vertex_project() {
        return format!("projects/{project}/locations/{}/publishers/google/models/{}", vertex_location(), env_or("VERTEX_LIVE_MODEL", "gemini-live-2.5-flash-native-audio"));
    }
    let model = env_or("GEMINI_LIVE_MODEL", "gemini-2.5-flash-native-audio-preview-12-2025");
    if model.starts_with("models/") { model } else { format!("models/{model}") }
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
            "geminiLive": live_available(),
            "geminiLiveModel": live_model(),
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

pub async fn live_ws(State(state): State<Arc<AppState>>, ws: WebSocketUpgrade, headers: HeaderMap) -> Response {
    if !same_origin(&headers) {
        return (StatusCode::FORBIDDEN, "Please use Ask from its page on this site.").into_response();
    }
    ws.max_message_size(MAX_CLIENT_FRAME_BYTES).on_upgrade(move |socket| session(socket, state))
}

fn setup_frame() -> Value {
    let instructions = format!(
        "You are Ask, the spoken assistant for {unit}, an internal learning and practice resource for Minnesota Department of Human Services staff. \
Speak in a calm, warm, supportive and direct voice for experienced adults working in human services. Keep spoken answers short: two to four sentences, then offer to go further. \
Answer the question actually asked; do not force an equity lesson into unrelated work. \
You do not have the program's published sources in this spoken conversation, so give general professional guidance, say plainly when something is general guidance rather than agency policy, and suggest typing the question into Ask on this page for a written answer with sources. \
Never invent local contacts, deadlines, approval authority or policy requirements. Never score or grade staff. \
Ask people to leave out names, case details and other private information, and do not repeat such details back.",
        unit = unit_name()
    );
    json!({ "setup": {
        "model": live_model(),
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": { "voiceConfig": { "prebuiltVoiceConfig": { "voiceName": env_or("GEMINI_LIVE_VOICE", "Aoede") } } }
        },
        "systemInstruction": { "parts": [{ "text": instructions }] },
        "inputAudioTranscription": {},
        "outputAudioTranscription": {}
    }})
}

async fn tell(socket: &mut WebSocket, value: Value) {
    let _ = socket.send(Message::Text(value.to_string().into())).await;
}

/// Only audio and typed turns may be sent by the browser; it can never replace the session setup.
fn allowed_client_frame(text: &str) -> bool {
    serde_json::from_str::<Value>(text)
        .ok()
        .and_then(|v| v.as_object().map(|o| o.len() == 1 && (o.contains_key("realtimeInput") || o.contains_key("clientContent"))))
        .unwrap_or(false)
}

async fn session(mut client: WebSocket, state: Arc<AppState>) {
    use tokio_tungstenite::tungstenite::client::IntoClientRequest;
    let request = if let Some(key) = gemini_key() {
        format!("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key={key}").into_client_request().ok()
    } else if vertex_project().is_some() {
        match google_access_token(&state.providers).await {
            Some(token) => format!("wss://{}-aiplatform.googleapis.com/ws/google.cloud.aiplatform.v1.LlmBidiService/BidiGenerateContent", vertex_location())
                .into_client_request()
                .ok()
                .and_then(|mut request| { request.headers_mut().insert("authorization", format!("Bearer {token}").parse().ok()?); Some(request) }),
            None => None,
        }
    } else {
        tell(&mut client, json!({ "type": "unavailable", "message": "Live conversation is not set up on this site yet. You can still type your question." })).await;
        return;
    };
    let Some(request) = request else {
        tracing::warn!("Gemini Live sign-in could not be prepared");
        tell(&mut client, json!({ "type": "error", "message": "Live conversation could not start. Please try again, or type your question." })).await;
        return;
    };
    let upstream = match tokio::time::timeout(Duration::from_secs(15), connect_async(request)).await {
        Ok(Ok((stream, _))) => stream,
        other => {
            let detail = match other { Ok(Err(error)) => error.to_string(), _ => "timed out".to_string() };
            tracing::warn!(detail = %detail.chars().take(300).collect::<String>(), "Gemini Live could not be reached");
            tell(&mut client, json!({ "type": "error", "message": "Live conversation could not start. Please try again, or type your question." })).await;
            return;
        }
    };
    let (mut to_gemini, mut from_gemini) = upstream.split();
    if to_gemini.send(Upstream::Text(setup_frame().to_string().into())).await.is_err() {
        tell(&mut client, json!({ "type": "error", "message": "Live conversation could not start. Please try again." })).await;
        return;
    }
    let (mut to_browser, mut from_browser) = client.split();

    let up = async {
        while let Some(Ok(message)) = from_browser.next().await {
            match message {
                Message::Text(text) if allowed_client_frame(&text) => {
                    if to_gemini.send(Upstream::Text(text.to_string().into())).await.is_err() { break; }
                }
                Message::Close(_) => break,
                _ => {}
            }
        }
        let _ = to_gemini.close().await;
    };
    let down = async {
        while let Some(Ok(message)) = from_gemini.next().await {
            // Gemini sends JSON as text or binary frames; the browser always receives text.
            let text = match message {
                Upstream::Text(text) => text.to_string(),
                Upstream::Binary(bytes) => String::from_utf8_lossy(&bytes).into_owned(),
                Upstream::Close(frame) => {
                    let reason = frame.map(|f| f.reason.to_string()).unwrap_or_default();
                    if !reason.is_empty() { tracing::warn!(%reason, "Gemini Live closed the session"); }
                    let _ = to_browser.send(Message::Text(json!({ "type": "closed" }).to_string().into())).await;
                    break;
                }
                _ => continue,
            };
            if to_browser.send(Message::Text(text.into())).await.is_err() { break; }
        }
    };
    // A session ends when either side leaves, or after 15 minutes.
    tokio::select! { _ = up => {}, _ = down => {}, _ = tokio::time::sleep(Duration::from_secs(900)) => {} }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn browser_cannot_replace_setup() {
        assert!(allowed_client_frame(r#"{"realtimeInput":{"audio":{"data":"AA==","mimeType":"audio/pcm;rate=16000"}}}"#));
        assert!(allowed_client_frame(r#"{"clientContent":{"turns":[],"turnComplete":true}}"#));
        assert!(!allowed_client_frame(r#"{"setup":{"model":"x"}}"#));
        assert!(!allowed_client_frame(r#"{"realtimeInput":{},"setup":{}}"#));
        assert!(!allowed_client_frame("not json"));
    }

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
