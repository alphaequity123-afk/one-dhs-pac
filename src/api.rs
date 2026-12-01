use axum::{
    extract::{Path, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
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

#[derive(Debug, Deserialize)]
pub struct AskRequest {
    pub question: String,
    #[serde(default)]
    #[allow(dead_code)]
    pub history: Vec<Value>,
}

#[derive(Debug, Serialize)]
pub struct AskCitation {
    pub index: usize,
    pub slug: String,
    pub title: String,
    pub href: String,
    pub level: String,
    pub kind: String,
    pub topic: String,
}

pub async fn api_ask(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(req): Json<AskRequest>,
) -> Response {
    let q = req.question.trim();
    if q.len() < 2 || q.len() > 2000 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "Enter a question of 2 to 2,000 characters."})),
        )
            .into_response();
    }

    let matches = state.search_resources(q, None, None, None, None, None, 8);
    let citations: Vec<AskCitation> = matches
        .iter()
        .enumerate()
        .map(|(i, r)| AskCitation {
            index: i + 1,
            slug: r.id.clone(),
            title: r.title.clone(),
            href: format!("/r/{}", r.id),
            level: r.level.clone(),
            kind: r.kind.clone(),
            topic: r.topic.clone(),
        })
        .collect();

    // Optional live LLM synthesis when OPENAI_API_KEY is configured in Cloud Run
    let llm_answer = if let Ok(api_key) = std::env::var("OPENAI_API_KEY") {
        if !api_key.trim().is_empty() && !citations.is_empty() {
            synthesize_with_openai(&state, &api_key, q, &citations).await
        } else {
            None
        }
    } else {
        None
    };

    let answer = llm_answer.unwrap_or_else(|| {
        if citations.is_empty() {
            format!(
                "No direct catalog match was found for \"{}\" in {}. Try broader terms in the Library (/library), browse Topics A–Z (/topics), or explore the four-level Practice Tracks (/practice-tracks).",
                q, state.unit.name
            )
        } else {
            let mut out = format!(
                "Based on the {} catalog, here are the most relevant resources for your question:\n\n",
                state.unit.name
            );
            for c in citations.iter().take(5) {
                let mut meta = Vec::new();
                if !c.level.is_empty() {
                    meta.push(c.level.as_str());
                }
                if !c.kind.is_empty() {
                    meta.push(c.kind.as_str());
                }
                let meta_str = if meta.is_empty() {
                    String::new()
                } else {
                    format!(" ({})", meta.join(", "))
                };
                out.push_str(&format!("[{}] {}{}\n", c.index, c.title, meta_str));
            }
            out.push_str("\nOpen any cited resource below to read the full guidance, or open Work Packets (/work-packets) to turn this into a practical working draft. Participation is voluntary, and if you want to talk through a real situation informally, you can always reach out by regular work email or chat.");
            out
        }
    });

    let related: Vec<Value> = citations
        .iter()
        .skip(5)
        .map(|c| json!({ "title": c.title, "href": c.href, "slug": c.slug }))
        .collect();

    let payload = json!({
        "answer": answer,
        "citations": citations,
        "related": related,
        "followUps": [
            "Which Work Packet fits this situation?",
            "How does this connect to Transformational and Inclusive Leadership?",
            "What access or plain-language steps should we plan upfront?"
        ],
        "outcome": "grounded",
        "unit": state.unit.id_str
    });

    let wants_ndjson = headers
        .get(header::ACCEPT)
        .and_then(|v| v.to_str().ok())
        .map(|v| v.contains("application/x-ndjson"))
        .unwrap_or(false);

    if wants_ndjson {
        let mut line = serde_json::to_string(&json!({
            "type": "done",
            "answer": payload["answer"],
            "citations": payload["citations"],
            "related": payload["related"],
            "followUps": payload["followUps"],
            "outcome": "grounded"
        }))
        .unwrap_or_default();
        line.push('\n');
        (
            StatusCode::OK,
            [
                (
                    header::CONTENT_TYPE,
                    "application/x-ndjson; charset=utf-8",
                ),
                (header::CACHE_CONTROL, "no-store"),
            ],
            line,
        )
            .into_response()
    } else {
        (StatusCode::OK, Json(payload)).into_response()
    }
}

async fn synthesize_with_openai(
    state: &AppState,
    api_key: &str,
    question: &str,
    citations: &[AskCitation],
) -> Option<String> {
    let context: String = citations
        .iter()
        .take(6)
        .map(|c| format!("[{}] {} ({}, topic: {})", c.index, c.title, c.kind, c.topic))
        .collect::<Vec<_>>()
        .join("\n");

    let model = std::env::var("OPENAI_MODEL").unwrap_or_else(|_| "gpt-4o-mini".to_string());
    let body = json!({
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": format!(
                    "You are the grounded Ask assistant for {} serving {}. Answer concisely in plain, warm, non-bureaucratic language using only the cited program resources. Cite sources inline as [1], [2], etc. Never use the phrase 'equity council' (use 'equity committees and teams').",
                    state.unit.name, state.unit.organization
                )
            },
            {
                "role": "user",
                "content": format!("Question: {}\n\nProgram resources:\n{}", question, context)
            }
        ],
        "temperature": 0.2,
        "max_tokens": 500
    });

    let resp = state
        .http_client
        .post("https://api.openai.com/v1/chat/completions")
        .bearer_auth(api_key)
        .json(&body)
        .send()
        .await
        .ok()?;
    let val: Value = resp.json().await.ok()?;
    val["choices"][0]["message"]["content"]
        .as_str()
        .map(|s| s.to_string())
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
