//! Forwards every request to the complete application and returns its answer unchanged, streaming both ways
//! (Ask's answers arrive line by line). Full HTML pages gain the two Ask Live files before `</body>`.

use crate::AppState;
use axum::{
    body::Body,
    extract::{Request, State},
    http::{header, HeaderMap, HeaderName, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
};
use futures_util::TryStreamExt;
use std::sync::Arc;

const MAX_INJECTED_PAGE_BYTES: usize = 12 * 1024 * 1024;
const LIVE_TAGS: &str = concat!(
    "<link rel=\"stylesheet\" href=\"/_live/ask-live.css?v=",
    env!("CARGO_PKG_VERSION"),
    "\"><script src=\"/_live/ask-live.js?v=",
    env!("CARGO_PKG_VERSION"),
    "\" defer></script>"
);

/// Headers that belong to one connection and must not be passed on.
fn hop_by_hop(name: &HeaderName) -> bool {
    matches!(
        name.as_str(),
        "connection" | "keep-alive" | "proxy-authenticate" | "proxy-authorization" | "proxy-connection" | "te" | "trailer" | "transfer-encoding" | "upgrade" | "host"
    )
}

pub async fn forward(State(state): State<Arc<AppState>>, request: Request) -> Response {
    let (parts, body) = request.into_parts();
    let path_and_query = parts.uri.path_and_query().map(|p| p.as_str()).unwrap_or("/");
    let url = format!("{}{}", state.upstream, path_and_query);

    let wants_page = parts.method == axum::http::Method::GET
        && parts.headers.get(header::ACCEPT).and_then(|v| v.to_str().ok()).map(|v| v.contains("text/html")).unwrap_or(false);

    let mut headers = HeaderMap::with_capacity(parts.headers.len() + 3);
    for (name, value) in parts.headers.iter() {
        if !hop_by_hop(name) {
            headers.append(name.clone(), value.clone());
        }
    }
    // The application builds redirects from the address the visitor used.
    if !headers.contains_key("x-forwarded-host") {
        if let Some(host) = parts.headers.get(header::HOST) {
            headers.insert(HeaderName::from_static("x-forwarded-host"), host.clone());
        }
    }
    if !headers.contains_key("x-forwarded-proto") {
        headers.insert(HeaderName::from_static("x-forwarded-proto"), HeaderValue::from_static("http"));
    }
    if wants_page {
        // A page that gains Ask Live is read uncompressed so the two tags can be added.
        headers.insert(header::ACCEPT_ENCODING, HeaderValue::from_static("identity"));
    }

    let upstream_request = state
        .forward
        .request(parts.method.clone(), &url)
        .headers(headers)
        .body(reqwest::Body::wrap_stream(body.into_data_stream()));

    let upstream = match upstream_request.send().await {
        Ok(response) => response,
        Err(error) => {
            tracing::warn!(%error, path = parts.uri.path(), "application did not answer");
            return unavailable();
        }
    };

    let status = upstream.status();
    let mut response_headers = HeaderMap::with_capacity(upstream.headers().len());
    for (name, value) in upstream.headers().iter() {
        if !hop_by_hop(name) {
            response_headers.append(name.clone(), value.clone());
        }
    }

    let is_html = response_headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(|v| v.starts_with("text/html"))
        .unwrap_or(false);
    let encoded = response_headers.contains_key(header::CONTENT_ENCODING);

    if wants_page && is_html && !encoded && status == StatusCode::OK {
        let too_large = upstream.content_length().map(|n| n as usize > MAX_INJECTED_PAGE_BYTES).unwrap_or(false);
        if !too_large {
            match upstream.bytes().await {
                Ok(page) => {
                    let page = inject(&page);
                    response_headers.remove(header::CONTENT_LENGTH);
                    let mut response = Response::new(Body::from(page));
                    *response.status_mut() = status;
                    *response.headers_mut() = response_headers;
                    return response;
                }
                Err(error) => {
                    tracing::warn!(%error, "page could not be read from the application");
                    return unavailable();
                }
            }
        }
    }

    let stream = upstream.bytes_stream().map_err(std::io::Error::other);
    let mut response = Response::new(Body::from_stream(stream));
    *response.status_mut() = status;
    *response.headers_mut() = response_headers;
    response
}

/// Adds the Ask Live tags before the last `</body>`; a page without one is returned unchanged.
fn inject(page: &[u8]) -> Vec<u8> {
    const CLOSE: &[u8] = b"</body>";
    match page.windows(CLOSE.len()).rposition(|w| w.eq_ignore_ascii_case(CLOSE)) {
        Some(at) => {
            let mut out = Vec::with_capacity(page.len() + LIVE_TAGS.len());
            out.extend_from_slice(&page[..at]);
            out.extend_from_slice(LIVE_TAGS.as_bytes());
            out.extend_from_slice(&page[at..]);
            out
        }
        None => page.to_vec(),
    }
}

fn unavailable() -> Response {
    (
        StatusCode::SERVICE_UNAVAILABLE,
        [(header::CONTENT_TYPE, "text/html; charset=utf-8"), (header::RETRY_AFTER, "5")],
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>One moment</title></head><body style=\"font-family:system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1.25rem;line-height:1.55\"><h1>One moment, please</h1><p>The site is starting or briefly busy. Please try again in a few seconds.</p></body></html>",
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::inject;

    #[test]
    fn adds_tags_before_the_last_body_close() {
        let out = String::from_utf8(inject(b"<html><body><p>x</p></BODY></html>")).unwrap();
        assert!(out.contains("ask-live.js"));
        assert!(out.find("ask-live.js").unwrap() < out.to_lowercase().find("</body>").unwrap());
    }

    #[test]
    fn leaves_fragments_alone() {
        assert_eq!(inject(b"<p>partial</p>"), b"<p>partial</p>".to_vec());
    }
}
