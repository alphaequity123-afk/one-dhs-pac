mod api;
mod ask;
mod data;
mod html;
mod pages;
mod unit;

use axum::{
    extract::State,
    routing::{get, post},
    Router,
};
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Arc;
use tower_http::compression::predicate::{DefaultPredicate, NotForContentType, Predicate};
use tower_http::{compression::CompressionLayer, services::ServeDir, trace::TraceLayer};
use tracing_subscriber::EnvFilter;

use crate::data::AppState;
use crate::unit::UnitConfig;

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let unit = UnitConfig::from_env();
    let data_dir = PathBuf::from(std::env::var("DATA_DIR").unwrap_or_else(|_| "data".to_string()));
    let public_dir =
        PathBuf::from(std::env::var("PUBLIC_DIR").unwrap_or_else(|_| "public".to_string()));

    let state = Arc::new(AppState::load(unit.clone(), data_dir));
    tracing::info!(
        unit = state.unit.id_str,
        name = state.unit.name,
        resources = state.resources.len(),
        topics = state.topics.len(),
        observances = state.observances.len(),
        "Loaded People, Access and Culture Rust runtime"
    );

    let app = Router::new()
        // Health & API endpoints
        .route("/healthz", get(api::healthz))
        // Cloud Run reserves paths ending in "z" on run.app addresses, so the same check is also at /health.
        .route("/health", get(api::healthz))
        .route("/api/ask", post(ask::api_ask))
        .route("/api/ask/speak", post(ask::api_speak))
        .route("/api/ask-attachment", post(ask::api_attachment))
        .route("/api/downloads/r/{slug}", get(api::download_resource))
        .route("/api/downloads/training/{id}", get(api::download_training))
        .route(
            "/api/downloads/manual-companion/{id}",
            get(api::download_manual_companion),
        )
        .route("/api/quality/feedback", post(api::api_quality_feedback))
        // Core pages
        .route("/", get(pages::home))
        .route("/start", get(pages::start_page))
        .route("/work", get(pages::work_page))
        .route("/practice-tracks", get(pages::practice_tracks))
        .route("/work-packets", get(pages::work_packets))
        .route("/ask", get(pages::ask_page))
        .route("/library", get(pages::library))
        .route("/library/areas/{home}", get(pages::library))
        .route("/r/{slug}", get(pages::resource_detail))
        .route("/topics", get(pages::topics_index))
        .route("/topics/{slug}", get(pages::topic_detail))
        .route("/calendar", get(pages::calendar_page))
        // Areas & HCBS
        .route("/areas", get(pages::areas_hub))
        .route("/areas/{id}", get(pages::area_detail))
        .route("/areas/{id}/hbcs-work-group", get(pages::hcbs_work_group))
        .route("/dsd", get(pages::start_page))
        // Learn & Leadership
        .route("/learn", get(pages::learn_hub))
        .route("/learn/tools", get(pages::work_packets))
        .route("/learn/leadership", get(pages::leadership_hub))
        .route("/learn/leadership/styles/{slug}", get(pages::leadership_style_detail))
        .route(
            "/learn/leadership/styles/{slug}/team-kit",
            get(pages::leadership_team_kit),
        )
        .route("/learn/leadership/practice", get(pages::leadership_practice))
        .route("/learn/leadership/practice/{competency}", get(pages::leadership_practice))
        .route("/learn/leadership/team-kits", get(pages::leadership_hub))
        .route("/learn/leadership/courses", get(pages::leadership_hub))
        .route("/learn/leadership/courses/{slug}", get(pages::leadership_hub))
        .route("/learn/leadership/development", get(pages::leadership_hub))
        .route("/learn/leadership/development/{id}", get(pages::leadership_hub))
        .route("/learn/leadership/about", get(pages::leadership_hub))
        .route("/learn/leadership/areas", get(pages::leadership_hub))
        .route("/learn/leadership/research", get(pages::leadership_hub))
        // Trainings
        .route("/trainings/{id}", get(pages::training_detail))
        .route("/trainings/{id}/facilitator", get(pages::training_facilitator))
        // One DSD Workplace
        .route("/one-dsd", get(pages::start_page))
        .route("/one-dsd/team", get(pages::workplace_hub))
        .route("/one-dsd/workplace", get(pages::workplace_hub))
        .route("/one-dsd/workplace/explore", get(pages::practice_tracks))
        .route("/one-dsd/workplace/practice", get(pages::work_packets))
        .route("/one-dsd/workplace/project-practice", get(pages::workplace_hub))
        .route(
            "/one-dsd/workplace/project-practice/policy-tools",
            get(pages::work_packets),
        )
        .route(
            "/one-dsd/workplace/water-we-swim-in",
            get(pages::practice_tracks),
        )
        // Communities
        .route("/minnesota-communities", get(pages::communities_page))
        .route("/minnesota-communities/prepare", get(pages::work_packets))
        .route("/minnesota-communities/assumptions", get(pages::practice_tracks))
        // Practice tools
        .route("/practice/manual-companion", get(pages::manual_companion_page))
        .route("/practice/analysis-toolkit", get(pages::work_packets))
        .route("/practice/plain-language", get(pages::work_packets))
        .route("/equity-centered-practice", get(pages::start_page))
        .route("/equity-review/case-management", get(pages::work_packets))
        // Informational & footer pages
        .route(
            "/user-guide",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/user-guide",
                    "How to use this site",
                    "A voluntary, non-scored program resource built for everyday public service.",
                    &[
                        "Start wherever your work needs support today: explore a 4-level Practice Track, run a 15-minute team scenario, build a downloadable Work Packet, or search all 3,860 resources in the Library.",
                        "Nothing you explore is tracked or scored. Keep personal client information out of Ask questions and Work Packet drafts.",
                        "If you want to collaborate, adapt a resource, or talk through a situation, reach out informally through regular work email or chat.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/glossary",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/glossary",
                    "Plain-Language Glossary",
                    "Shared terms used across People, Access and Culture, written in plain everyday language.",
                    &[
                        "Equity: Examining how policies, defaults, and everyday practices affect different people and removing avoidable barriers to fair service and workplace opportunity.",
                        "Cultural Humility: Ongoing curiosity, self-reflection, and willingness to learn from the person in front of you rather than assuming mastery over any community.",
                        "Transformational & Inclusive Leadership: Leading with clarity of purpose, fairness, psychological safety, and genuine openness to diverse perspectives.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/accessibility",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/accessibility",
                    "Accessibility",
                    "Built for keyboard navigation, screen readers, high-contrast readability, and plain language.",
                    &[
                        "Every page uses semantic headings, a skip-to-main-content link, visible focus rings, and uncluttered layouts without decorative icon noise.",
                        "If you encounter any accessibility barrier, use the feedback bar at the bottom of the page or reach out directly via work email or chat.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/research-and-evidence",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/research-and-evidence",
                    "Research and Evidence",
                    "Studies, data equity guidance, statutory context, and community perspectives.",
                    &[
                        "Use the Library to filter foundational, intermediate, advanced, and reference materials across 72 topics.",
                        "Pair quantitative disparity findings with lived experience and honest accounts of what the evidence can and cannot prove.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/support",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/support",
                    "Support & Consultation",
                    "Informal, peer-welcoming support without bureaucratic intake hurdles.",
                    &[
                        "This platform is a voluntary resource for staff, supervisors, and equity committees and teams. You can use any tool independently or adapt it for your area.",
                        "To talk through a practical question or collaborate on a shared resource, reach out through regular work email or chat.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/about",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/about",
                    "About People, Access and Culture",
                    "A living program resource for learning, planning, and everyday public-service practice.",
                    &[
                        "Grounded in Transformational and Inclusive Leadership, this program connects policy, workplace culture, disability access, and intercultural practice across Minnesota human services.",
                        "Built to welcome other equity professionals to draw from, adapt, or contribute to shared resources.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/program-foundation",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/program-foundation",
                    "Program Foundation",
                    "Shared principles guiding One DHS and One DSD People, Access and Culture.",
                    &[
                        "Voluntary and non-scored: designed to support honest reflection and better work, never surveillance or grading.",
                        "Practical and action-oriented: connects concepts directly to meetings, letters, service design, supervision, and equity committees and teams.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/site-map",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/site-map",
                    "Site Map",
                    "All major areas of the People, Access and Culture platform.",
                    &[
                        "Use the top navigation bar or footer links to jump directly to Your Work, Practice Tracks, Work Packets, Learn, Leadership, Workplace, Library, Topics A–Z, Communities, Culture Calendar, and Ask.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/audio-library",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/audio-library",
                    "Audio & Video Transcripts",
                    "Accessible transcripts and captions for walkthroughs and leadership guides.",
                    &[
                        "Full transcripts and WebVTT captions are served alongside training and guide media.",
                    ],
                )
                .await
            }),
        )
        .route(
            "/welcome",
            get(|State(s): State<Arc<AppState>>| async move {
                pages::static_info_page(
                    s,
                    "/welcome",
                    "Welcome",
                    "Welcome to People, Access and Culture.",
                    &[
                        "Whether you have five minutes before a meeting or an hour with your team, start with the Practice Tracks, Work Packets, or Library.",
                    ],
                )
                .await
            }),
        )
        .route("/welcome/for-you", get(pages::start_page))
        .fallback_service(ServeDir::new(public_dir))
        .layer(axum::extract::DefaultBodyLimit::max(21 * 1024 * 1024))
        .layer(CompressionLayer::new().compress_when(DefaultPredicate::new().and(NotForContentType::new("application/x-ndjson"))))
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("Listening on http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");
    axum::serve(listener, app)
        .await
        .expect("server exited with error");
}
