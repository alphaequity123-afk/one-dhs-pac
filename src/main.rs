mod ask;
mod forward;
mod page_ask;
mod page_copy;
mod page_pulse;
mod page_voice;
mod photo_fix;
mod site;
mod tally;
mod unit;

use axum::{
    extract::State,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use serde_json::json;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Arc;
use tower_http::compression::predicate::{DefaultPredicate, NotForContentType, Predicate};
use tower_http::{compression::CompressionLayer, trace::TraceLayer};
use tracing_subscriber::EnvFilter;

use crate::site::Site;
use crate::unit::UnitConfig;

async fn health(State(site): State<Arc<Site>>) -> impl IntoResponse {
    Json(json!({
        "status": "ok",
        "unit": site.unit.id_str,
        "name": site.unit.name,
        "pages": site.pages(),
        "resources": site.docs.len(),
        "runtime": "rust-axum"
    }))
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt().with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"))).init();

    let unit = UnitConfig::from_env();
    let root = PathBuf::from(std::env::var("SITE_DIR").unwrap_or_else(|_| "site".to_string()));
    let site = Arc::new(Site::load(unit, root));
    tracing::info!(unit = site.unit.id_str, pages = site.pages(), resources = site.docs.len(), "Loaded People, Access and Culture");

    let app = Router::new()
        .route("/health", get(health))
        .route("/healthz", get(health))
        .route("/api/ask", post(ask::api_ask))
        .route("/dsd-api/ask", post(ask::api_ask_division))
        .route("/api/search", get(ask::api_search))
        .route("/api/ask/speak", post(ask::api_speak))
        .route("/api/ask/read-aloud", post(ask::api_read_aloud))
        .route("/api/ask-attachment", post(ask::api_attachment))
        .fallback(site::serve)
        .layer(axum::extract::DefaultBodyLimit::max(21 * 1024 * 1024))
        .layer(CompressionLayer::new().compress_when(DefaultPredicate::new().and(NotForContentType::new("application/x-ndjson")).and(NotForContentType::new("text/event-stream"))))
        .layer(TraceLayer::new_for_http())
        .with_state(site.clone());

    let port: u16 = std::env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("Listening on http://{}", addr);
    let listener = tokio::net::TcpListener::bind(addr).await.expect("failed to bind TCP listener");
    // Anonymous page counts go to the main application about once a minute, and once more when the server stops.
    let sender = site.clone();
    tokio::spawn(async move {
        let mut every = tokio::time::interval(std::time::Duration::from_secs(60));
        every.tick().await;
        loop {
            every.tick().await;
            sender.tally.send(&sender.http, sender.main_origin()).await;
        }
    });
    axum::serve(listener, app).with_graceful_shutdown(stopping()).await.expect("server exited with error");
    site.tally.send(&site.http, site.main_origin()).await;
}

async fn stopping() {
    let interrupt = async { tokio::signal::ctrl_c().await.ok(); };
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => { signal.recv().await; }
            Err(_) => std::future::pending::<()>().await,
        }
    };
    tokio::select! { _ = interrupt => {}, _ = terminate => {} }
}
