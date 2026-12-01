use crate::unit::UnitConfig;

pub fn esc(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 16);
    for ch in s.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

pub fn render_layout(
    unit: &UnitConfig,
    title: &str,
    current_path: &str,
    extra_css: &[&str],
    body_html: &str,
) -> String {
    let full_title = if title.is_empty() || title == unit.name {
        esc(unit.name)
    } else {
        format!("{} \u{00b7} {}", esc(title), esc(unit.name))
    };

    let mut css_links = String::from(
        r##"<link rel="stylesheet" href="/css/globals.css">
<link rel="stylesheet" href="/css/unified.css">
<link rel="stylesheet" href="/css/recovered-theme.css">
<link rel="stylesheet" href="/css/consultative-styles.css">"##,
    );
    for href in extra_css {
        css_links.push_str(&format!("\n<link rel=\"stylesheet\" href=\"{}\">", esc(href)));
    }

    let mut nav_links = String::new();
    for (label, href) in unit.nav_items() {
        let active = if current_path == href
            || (href != "/" && current_path.starts_with(href))
        {
            r##" aria-current="page""##
        } else {
            ""
        };
        nav_links.push_str(&format!(
            "<li><a href=\"{}\"{}>{}</a></li>",
            esc(href),
            active,
            esc(label)
        ));
    }

    let mut explore_links = String::new();
    for (href, label) in unit.footer_explore() {
        explore_links.push_str(&format!(
            "<li><a href=\"{}\">{}</a></li>",
            esc(href),
            esc(label)
        ));
    }

    let mut help_links = String::new();
    for (href, label) in unit.footer_help() {
        help_links.push_str(&format!(
            "<li><a href=\"{}\">{}</a></li>",
            esc(href),
            esc(label)
        ));
    }

    let ask_current = if current_path == "/ask" {
        r##" aria-current="page""##
    } else {
        ""
    };
    let lib_current = if current_path == "/library" {
        r##" aria-current="page""##
    } else {
        ""
    };

    format!(
        r##"<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{full_title}</title>
<meta name="description" content="{desc}">
{css_links}
</head>
<body>
<header class="site-header">
  <a class="skip" href="#main">Skip to main content</a>
  <div class="shell brand-row">
    <a href="/" class="brand" aria-label="{name} home">
      <img class="agency-logo" src="/images/dhs-logo.png" width="319" height="68" alt="Minnesota Department of Human Services">
      <span class="brand-name"><strong>{short}</strong><span>People, Access and Culture</span></span>
    </a>
    <div class="utilities">
      <a class="tool" href="/ask"{ask_current}>Ask</a>
      <a class="tool" href="/library"{lib_current}>Search</a>
      <button type="button" class="tool menu-button" id="site-menu-btn" aria-expanded="false" aria-controls="site-nav">Menu</button>
    </div>
  </div>
  <nav id="site-nav" aria-label="Program" class="nav">
    <ul class="shell">{nav_links}</ul>
  </nav>
</header>
<main id="main" tabindex="-1">
{body_html}
</main>
<aside class="shell" aria-label="Page feedback" style="margin-top:2rem;padding:1rem 16px;border-top:1px solid #ddddd9;">
  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;font-size:.92rem;color:#4a4a46;">
    <span>Was this page clear and helpful?</span>
    <button type="button" class="tool" data-feedback="helpful" data-target="{path_esc}">Helpful</button>
    <button type="button" class="tool" data-feedback="needs_update" data-target="{path_esc}">Suggest an update</button>
    <button type="button" class="tool" data-feedback="accessibility_issue" data-target="{path_esc}">Report an access issue</button>
    <span id="pac-feedback-status" aria-live="polite" style="font-weight:600;color:#003865;"></span>
  </div>
</aside>
<footer class="pac-footer">
  <div class="pac-footer-inner">
    <div class="pac-footer-brand">
      <strong>{name}</strong>
      <p class="pac-footer-tagline">A place to learn, plan and act.</p>
      <p>{desc}</p>
    </div>
    <nav aria-label="Explore"><h2>Explore</h2><ul>{explore_links}</ul></nav>
    <nav aria-label="Help and program information"><h2>Help and information</h2><ul>{help_links}</ul></nav>
  </div>
  <div class="pac-footer-base"><p>Property of Gary Banks</p></div>
</footer>
<script src="/js/pac-interactive.js" defer></script>
</body>
</html>"##,
        full_title = full_title,
        desc = esc(unit.description),
        css_links = css_links,
        name = esc(unit.name),
        short = esc(unit.short),
        ask_current = ask_current,
        lib_current = lib_current,
        nav_links = nav_links,
        body_html = body_html,
        path_esc = esc(current_path),
        explore_links = explore_links,
        help_links = help_links,
    )
}
