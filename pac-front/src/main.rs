//! Rust front door for One DHS and One DSD People, Access and Culture.
//!
//! One container, one public port. This process starts the complete application (the Next.js server) on a
//! private loopback port, forwards every page and API to it unchanged, and adds Ask Live: talking with Ask,
//! hearing answers read aloud as they are written, interrupting, and a hands-free conversation mode.
//! Ask's answers still come from the application's own Ask (published sources, policy rules, follow-ups),
//! so Ask Live never changes what an answer says, only how a person can have the conversation.

mod live;
mod proxy;

use axum::{
    extract::State,
    http::{header, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde_json::json;
use std::{net::SocketAddr, sync::Arc, time::Duration};
use tokio::{process::Command, sync::Semaphore};
use tracing_subscriber::EnvFilter;

pub struct AppState {
    /// Where the complete application answers, for example http://127.0.0.1:3000.
    pub upstream: String,
    /// Forwarding client: no redirects followed, no decompression, generous timeouts for streamed answers.
    pub forward: reqwest::Client,
    /// Client for speech providers.
    pub providers: reqwest::Client,
    /// Bounds concurrent speech requests so a burst cannot exhaust the instance.
    pub speech_slots: Semaphore,
}

const ASK_LIVE_JS: &str = include_str!("../assets/ask-live.js");
const ASK_LIVE_CSS: &str = include_str!("../assets/ask-live.css");

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")))
        .init();

    let port: u16 = env_or("PORT", "8080").parse().unwrap_or(8080);
    let app_port: u16 = env_or("APP_PORT", "3000").parse().unwrap_or(3000);
    let upstream = std::env::var("APP_ORIGIN")
        .ok()
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| format!("http://127.0.0.1:{app_port}"));

    // Start the complete application unless an existing one was named (local testing).
    if std::env::var("APP_ORIGIN").map(|v| v.trim().is_empty()).unwrap_or(true) {
        spawn_application(app_port);
    }

    let state = Arc::new(AppState {
        upstream: upstream.trim_end_matches('/').to_string(),
        forward: reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .connect_timeout(Duration::from_secs(10))
            .pool_idle_timeout(Duration::from_secs(60))
            .build()
            .expect("forwarding client"),
        providers: reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(90))
            .build()
            .expect("provider client"),
        speech_slots: Semaphore::new(env_or("ASK_LIVE_SPEECH_CONCURRENCY", "8").parse().unwrap_or(8)),
    });

    let app = Router::new()
        .route("/healthz", get(healthz))
        .route("/_live/ask-live.js", get(|| async { asset(ASK_LIVE_JS, "text/javascript; charset=utf-8") }))
        .route("/_live/ask-live.css", get(|| async { asset(ASK_LIVE_CSS, "text/css; charset=utf-8") }))
        .route("/api/ask/live/config", get(live::config))
        .route("/api/ask/speak", post(live::speak))
        .fallback(proxy::forward)
        .with_state(state.clone());

    // The public port opens only once the application answers, so the platform never routes visitors to a
    // container that is still starting.
    wait_for_application(&state).await;

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!(%addr, upstream = %upstream, "PAC front door listening");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind public port");
    axum::serve(listener, app).await.expect("server");
}

/// Ready as soon as the application accepts connections (owner, 2026-12-01: faster starts). Rendering a full page to
/// find out took about 3.5 seconds of every cold start; a plain connection check takes milliseconds. A page is then
/// rendered in the background so the first visitor does not pay for loading it.
async fn wait_for_application(state: &AppState) {
    for attempt in 0..1200u32 {
        if application_listening(state).await {
            tracing::info!(attempt, "application is accepting connections");
            let client = state.forward.clone();
            let warm = format!("{}/accessibility", state.upstream);
            tokio::spawn(async move { let _ = client.get(warm).timeout(Duration::from_secs(60)).send().await; });
            return;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    tracing::warn!("application did not answer within two minutes; opening the public port anyway");
}

/// A loopback application is checked with a plain connection; any other address with a request.
async fn application_listening(state: &AppState) -> bool {
    match state.upstream.strip_prefix("http://") {
        Some(address) => tokio::net::TcpStream::connect(address.trim_end_matches('/')).await.is_ok(),
        None => state.forward.get(&state.upstream).timeout(Duration::from_secs(5)).send().await.is_ok(),
    }
}

pub fn env_or(name: &str, default: &str) -> String {
    std::env::var(name).ok().map(|v| v.trim().to_string()).filter(|v| !v.is_empty()).unwrap_or_else(|| default.to_string())
}

pub fn env_opt(name: &str) -> Option<String> {
    std::env::var(name).ok().map(|v| v.trim().to_string()).filter(|v| !v.is_empty())
}

/// Starts the application server on loopback. If it stops, this process stops too, so the platform restarts both.
fn spawn_application(app_port: u16) {
    let command = env_or("APP_COMMAND", "node .next/standalone/server.js");
    let mut parts = command.split_whitespace();
    let program = parts.next().unwrap_or("node").to_string();
    let args: Vec<String> = parts.map(str::to_string).collect();
    let mut child = Command::new(&program)
        .args(&args)
        .env("PORT", app_port.to_string())
        .env("HOSTNAME", "127.0.0.1")
        .kill_on_drop(true)
        .spawn()
        .unwrap_or_else(|e| panic!("could not start the application ({command}): {e}"));
    tracing::info!(%command, app_port, "application started");
    tokio::spawn(async move {
        let status = child.wait().await;
        tracing::error!(?status, "the application stopped; stopping the front door so the platform restarts both");
        std::process::exit(1);
    });
}

fn asset(body: &'static str, content_type: &'static str) -> Response {
    (
        [
            (header::CONTENT_TYPE, HeaderValue::from_static(content_type)),
            (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=300")),
        ],
        body,
    )
        .into_response()
}

/// Healthy when the application behind this door accepts connections. No page is rendered for a health check.
async fn healthz(State(state): State<Arc<AppState>>) -> Response {
    if application_listening(&state).await {
        (StatusCode::OK, Json(json!({ "ok": true, "readAloud": true }))).into_response()
    } else {
        (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "ok": false, "application": "starting" }))).into_response()
    }
}
