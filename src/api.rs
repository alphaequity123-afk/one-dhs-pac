use axum::{
    extract::{Path, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;

use crate::data::AppState;

pub async fn healthz(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    Json(json!({
        "status": "ok",
        "unit": state.unit.id_str,
        "name": state.unit.name,
        "resources_loaded": state.resources.len(),
        "topics_loaded": state.topics.len(),
        "observances_loaded": state.observances.len(),
        "leadership_styles_loaded": state.leadership_guide.styles.len(),
        "scenarios_loaded": state.living_program.scenarios.len(),
        "work_packets_loaded": state.work_packets.len(),
        "runtime": "rust-axum"
    }))
}

pub async fn download_resource(
    State(state): State<Arc<AppState>>,
    Path(slug): Path<String>,
) -> Response {
    let Some(res) = state.get_resource(&slug) else {
        return (StatusCode::NOT_FOUND, "Resource not found").into_response();
    };
    let mut md = format!("# {}\n\n", res.title);
    md.push_str(&format!("- **Program:** {}\n", state.unit.name));
    md.push_str(&format!("- **ID:** {}\n", res.id));
    if !res.kind.is_empty() {
        md.push_str(&format!("- **Type:** {}\n", res.kind));
    }
    if !res.level.is_empty() {
        md.push_str(&format!("- **Level:** {}\n", res.level));
    }
    if !res.topic.is_empty() {
        md.push_str(&format!("- **Topic:** {}\n", res.topic));
    }
    if !res.competency.is_empty() {
        md.push_str(&format!("- **Competency:** {}\n", res.competency));
    }
    if let Some(s) = res.summary.as_deref().or(res.description.as_deref()) {
        md.push_str(&format!("\n## Overview\n\n{}\n", s));
    }
    if let Some(depth) = state.load_depth_reading(&slug) {
        if let Some(sections) = depth.get("sections").and_then(|v| v.as_array()) {
            md.push_str("\n## Reading Notes\n");
            for sec in sections {
                if let Some(h) = sec.get("heading").or(sec.get("title")).and_then(|v| v.as_str()) {
                    md.push_str(&format!("\n### {}\n\n", h));
                }
                if let Some(body) = sec.get("body").or(sec.get("text")).and_then(|v| v.as_str()) {
                    md.push_str(body);
                    md.push('\n');
                }
            }
        }
    }
    md.push_str("\n---\nProperty of Gary Banks\n");

    let safe_name: String = slug
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "text/markdown; charset=utf-8".to_string()),
            (
                header::CONTENT_DISPOSITION,
                format!("attachment; filename=\"{}.md\"", safe_name),
            ),
        ],
        md,
    )
        .into_response()
}

pub async fn download_training(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Response {
    let Some(tr) = state.trainings.get(&id) else {
        return (StatusCode::NOT_FOUND, "Training not found").into_response();
    };
    let title = tr["title"].as_str().unwrap_or(&id);
    let summary = tr["summary"].as_str().unwrap_or("");
    let mut md = format!("# {}\n\n{}\n\n", title, summary);
    if let Some(objs) = tr["objectives"].as_array() {
        md.push_str("## Learning Objectives\n\n");
        for o in objs {
            if let Some(s) = o.as_str() {
                md.push_str(&format!("- {}\n", s));
            }
        }
    }
    if let Some(segs) = tr["segments"].as_array() {
        md.push_str("\n## Segments\n\n");
        for (i, seg) in segs.iter().enumerate() {
            let st = seg["title"].as_str().unwrap_or("Segment");
            let ss = seg["summary"].as_str().or(seg["goal"].as_str()).unwrap_or("");
            md.push_str(&format!("{}. **{}** — {}\n", i + 1, st, ss));
        }
    }
    md.push_str("\n---\nProperty of Gary Banks\n");

    let safe_name: String = id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "text/markdown; charset=utf-8".to_string()),
            (
                header::CONTENT_DISPOSITION,
                format!("attachment; filename=\"training-{}.md\"", safe_name),
            ),
        ],
        md,
    )
        .into_response()
}

pub async fn download_manual_companion(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Response {
    let mut md = format!("# Manual Companion Brief: {}\n\n", id);
    if let Some(tools) = state.manual_companion.get("tools").and_then(|v| v.as_object()) {
        if let Some(tool) = tools.get(&id) {
            if let Some(t) = tool.get("title").and_then(|v| v.as_str()) {
                md = format!("# {}\n\n", t);
            }
            if let Some(desc) = tool.get("summary").or(tool.get("description")).and_then(|v| v.as_str()) {
                md.push_str(desc);
                md.push_str("\n\n");
            }
        }
    }
    md.push_str("Generated from the People, Access and Culture Manual Companion.\n\nProperty of Gary Banks\n");
    let safe_name: String = id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "text/markdown; charset=utf-8".to_string()),
            (
                header::CONTENT_DISPOSITION,
                format!("attachment; filename=\"manual-companion-{}.md\"", safe_name),
            ),
        ],
        md,
    )
        .into_response()
}

#[derive(Debug, Deserialize)]
pub struct FeedbackRequest {
    pub context: String,
    pub target: String,
    pub category: String,
}

pub async fn api_quality_feedback(
    State(state): State<Arc<AppState>>,
    Json(req): Json<FeedbackRequest>,
) -> impl IntoResponse {
    let allowed = ["helpful", "needs_update", "accessibility_issue", "unclear", "broken_link"];
    if !allowed.contains(&req.category.as_str()) || req.target.is_empty() || req.target.len() > 250 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "Choose a supported feedback category."})),
        );
    }
    let key = format!("{}:{}:{}:{}", state.unit.id_str, req.context, req.target, req.category);
    if let Ok(mut map) = state.feedback_counts.write() {
        *map.entry(key).or_insert(0) += 1;
    }
    (StatusCode::OK, Json(json!({"saved": true})))
}
