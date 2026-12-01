use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::{Html, IntoResponse, Response},
};
use chrono::Utc;
use serde::Deserialize;
use std::sync::Arc;

use crate::data::{AppState, EQUITY_ZONES};
use crate::html::{esc, render_layout};
use crate::unit::UnitId;

fn page(
    state: &AppState,
    title: &str,
    path: &str,
    extra_css: &[&str],
    body: &str,
) -> Html<String> {
    Html(render_layout(&state.unit, title, path, extra_css, body))
}

pub async fn home(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let today = Utc::now().format("%Y-%m-%d").to_string();
    let mut upcoming: Vec<_> = state
        .observances
        .iter()
        .filter(|o| o.start >= today)
        .collect();
    upcoming.sort_by(|a, b| a.start.cmp(&b.start));
    upcoming.truncate(5);

    let mut equity_zones_html = String::new();
    for zone in EQUITY_ZONES {
        let mut style_lis = String::new();
        for slug in zone.styles {
            let label = state
                .get_style(slug)
                .map(|s| s.name.trim_end_matches(" leadership").to_string())
                .unwrap_or_else(|| slug.replace('-', " "));
            style_lis.push_str(&format!(
                r##"<li><a href="/learn/leadership/styles/{slug}">{label}</a></li>"##,
                slug = esc(slug),
                label = esc(&label)
            ));
        }
        equity_zones_html.push_str(&format!(
            r##"<li class="home-zone home-zone-{id}"><strong>{label}</strong><ul>{lis}</ul></li>"##,
            id = esc(zone.id),
            label = esc(zone.label),
            lis = style_lis
        ));
    }

    let mut calendar_lis = String::new();
    for entry in &upcoming {
        let day = entry
            .start
            .get(8..10)
            .and_then(|d| d.parse::<u32>().ok())
            .map(|d| d.to_string())
            .unwrap_or_else(|| entry.start.clone());
        let month_num = entry.start.get(5..7).unwrap_or("01");
        let month_abbr = match month_num {
            "01" => "Jan",
            "02" => "Feb",
            "03" => "Mar",
            "04" => "Apr",
            "05" => "May",
            "06" => "Jun",
            "07" => "Jul",
            "08" => "Aug",
            "09" => "Sep",
            "10" => "Oct",
            "11" => "Nov",
            "12" => "Dec",
            _ => "",
        };
        calendar_lis.push_str(&format!(
            r##"<li><a class="pilot-calendar-row" href="/calendar#{id}-{start}">
                <span class="pilot-date" aria-hidden="true"><span>{mon}</span><strong>{day}</strong></span>
                <span><strong>{name}</strong><span>{start}{conf}</span></span>
            </a></li>"##,
            id = esc(&entry.id),
            start = esc(&entry.start),
            mon = month_abbr,
            day = esc(&day),
            name = esc(&entry.name),
            conf = if entry.confirmed { "" } else { " \u{00b7} Date to confirm" }
        ));
    }

    let unit_explore_section = if state.unit.id == UnitId::Dsd {
        r##"<section class="pilot-section" aria-labelledby="pilot-explore">
            <h2 id="pilot-explore"><a class="pilot-agency-link" href="/start">Begin with equity in DSD</a></h2>
            <p>Practical entry points, the HCBS Work Group, and the One DSD Equity Team inside the Disability Services Division.</p>
        </section>"##
    } else {
        r##"<section class="pilot-section" aria-labelledby="pilot-explore">
            <h2 id="pilot-explore"><a class="pilot-agency-link" href="/areas">Explore DHS</a></h2>
            <p>People, programs and partnerships across the Department of Human Services.</p>
        </section>"##
    };

    let dsd_more_item = if state.unit.id == UnitId::Dsd {
        r##"<li><a href="/areas/dsd"><strong>The Disability Services Division</strong><span>The division&#39;s programs, people and partnerships within the agency.</span></a></li>"##
    } else {
        r##"<li><a href="/areas/dsd"><strong>The DSD example</strong><span>Explore the division&#39;s program within the wider agency.</span></a></li>"##
    };

    let body = format!(
        r##"<div class="dsd-home od">
  <section class="home-hero" aria-labelledby="home-title">
    <div class="pilot-wrap home-title">
      <h1 id="home-title">People, Access and Culture</h1>
      <p class="home-tagline">A place to learn, plan and act.</p>
      <p>Learn, practice and apply ideas that help us understand different perspectives, work together and provide fair, respectful service across {org}.</p>
      <p class="home-guide"><a class="home-guide-link" href="/user-guide">How to use this site</a></p>
    </div>
  </section>

  <div class="pilot-wrap">
    <section class="pilot-section" aria-labelledby="pilot-guided-tracks">
      <div style="background:#f4f6f9;border:1px solid #d5dee8;border-left:4px solid #78be21;border-radius:6px;padding:1.5rem 1.75rem;">
        <h2 id="pilot-guided-tracks" style="margin-top:0;">Guided practice tracks</h2>
        <p style="max-width:68ch;line-height:1.55;">
          Start where you are and build practical judgment one step at a time&mdash;from noticing everyday cultural assumptions to navigating real encounters, redesigning routines, and stewarding culture across equity committees and teams. Voluntary, private, and non-scored.
        </p>
        <ul class="pilot-list" style="margin-bottom:1rem;">
          <li><a href="/practice-tracks"><strong>Four-Level Practice Tracks</strong><span>Grounding, real encounters, operational practice, and culture stewardship at your own pace.</span></a></li>
          <li><a href="/practice-tracks#scenarios"><strong>12 Minnesota Intercultural Practice Scenarios</strong><span>Five-minute self-practice or a ready-to-run 15-minute facilitation guide for equity committees and teams.</span></a></li>
          <li><a href="/work-packets"><strong>Work Packets &amp; Human Consultation Handoff</strong><span>Eight downloadable working draft builders&mdash;including the Intercultural Encounter Prep Sheet&mdash;plus non-PII handoff briefs.</span></a></li>
        </ul>
        <a class="pilot-primary" href="/practice-tracks">Open guided practice tracks</a>
      </div>
    </section>

    {unit_explore_section}

    <section class="pilot-section" aria-labelledby="pilot-pathways">
      <h2 id="pilot-pathways">Explore learning, tools, communities and research</h2>
      <ul class="cards learning-cards">
        <li class="card">
          <h3><a href="/learn">Learn</a></h3>
          <p>Find courses and learning pathways connected to your role, responsibilities and interests.</p>
          <a class="more" href="/learn">Open Learn</a>
        </li>
        <li class="card">
          <h3><a href="/one-dsd/workplace/practice">Apply a tool</a></h3>
          <p>Use guided tools to plan a meeting, examine a decision or improve a service.</p>
          <a class="more" href="/one-dsd/workplace/practice">Open Practice</a>
        </li>
        <li class="card">
          <h3><a href="{comm_href}">Communities</a></h3>
          <p>Learn about Minnesota communities, their histories and perspectives, and considerations for working together.</p>
          <a class="more" href="{comm_href}">Open Communities</a>
        </li>
        <li class="card">
          <h3><a href="/research-and-evidence">Research</a></h3>
          <p>Find studies, data, laws and community background, and see what kind of evidence each one is.</p>
          <a class="more" href="/research-and-evidence">Open Research</a>
        </li>
      </ul>
    </section>

    <section class="pilot-section home-feature-lead" aria-labelledby="featured-title">
      <div class="card" style="border-top:4px solid #003865;padding:1.5rem;">
        <p class="home-featured-kicker" style="margin:0 0 .25rem;text-transform:uppercase;font-size:.82rem;letter-spacing:.06em;color:#4a4a46;">Featured</p>
        <h2 id="featured-title" style="margin-top:0;">{short} Leadership</h2>
        <p>Centered on Transformational and Inclusive Leadership while examining all 16 leadership styles, how each one affects the people you lead, and what to try next.</p>
        <a class="pilot-primary" href="/learn/leadership">Explore {short} Leadership</a>
      </div>
      <div class="home-equity-bar" aria-labelledby="home-equity-title" style="margin-top:1.25rem;">
        <h3 id="home-equity-title">How the styles relate to advancing equity</h3>
        <div class="home-equity-scale" aria-hidden="true"><span>Works against equity</span><span>Most directly advances equity</span></div>
        <ol>{equity_zones_html}</ol>
      </div>
    </section>

    <section class="pilot-section" aria-labelledby="pilot-calendar">
      <div class="pilot-section-heading"><h2 id="pilot-calendar">Coming up</h2><a href="/calendar">Open the {cal}</a></div>
      <ul class="pilot-list">{calendar_lis}</ul>
    </section>

    <section class="pilot-section" aria-labelledby="pilot-more">
      <h2 id="pilot-more">For your work</h2>
      <ul class="pilot-list">
        <li><a href="/one-dsd/workplace/explore"><strong>Explore at your own pace</strong><span>Choose a reflection for your work or personal growth. Participation is optional; start wherever it helps.</span></a></li>
        <li><a href="/work"><strong>Your work</strong><span>Find learning and resources for your responsibilities, with room to explore other roles.</span></a></li>
        {dsd_more_item}
        <li><a href="/minnesota-communities/prepare"><strong>Prepare for a conversation</strong><span>Plan a community meeting or a conversation about services, with questions and access arrangements ready.</span></a></li>
        <li><a href="/trainings/cultural-humility"><strong>Cultural Humility</strong><span>Interactive training with a version for each job family.</span></a></li>
      </ul>
    </section>
  </div>
</div>"##,
        org = esc(state.unit.organization),
        unit_explore_section = unit_explore_section,
        comm_href = if state.unit.id == UnitId::Dsd {
            "/minnesota-communities"
        } else {
            "/library?collection=minnesota-communities"
        },
        short = esc(state.unit.short),
        equity_zones_html = equity_zones_html,
        cal = esc(state.unit.calendar),
        calendar_lis = calendar_lis,
        dsd_more_item = dsd_more_item,
    );

    page(&state, state.unit.name, "/", &["/css/home.css"], &body)
}

pub async fn start_page(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Begin with equity</p>
  <h1>Begin with equity</h1>
  <p class="learning-lede">A calm, voluntary starting place for staff, supervisors, and equity committees and teams across {org}.</p>
  <div class="learning-context">
    <p><strong>How this program works:</strong> Participation is voluntary, private, and non-scored. Use any track, reading, or work packet on your own or with your team. If you want to talk through a real situation, reach out by regular work email or chat&mdash;no formal intake ticket required.</p>
  </div>
  <ul class="cards learning-cards">
    <li class="card">
      <h3><a href="/practice-tracks">Four-Level Practice Tracks</a></h3>
      <p>Move at your own pace across Grounding, Real Encounters, Operational Practice, and Culture Stewardship.</p>
      <a class="more" href="/practice-tracks">Start a track</a>
    </li>
    <li class="card">
      <h3><a href="/work-packets">Work Packets</a></h3>
      <p>Turn a real meeting, policy notice, or intercultural conversation into a clean working draft you can download.</p>
      <a class="more" href="/work-packets">Open Work Packets</a>
    </li>
    <li class="card">
      <h3><a href="/areas/dsd/hbcs-work-group">HCBS Work Group &amp; DSD Equity Team</a></h3>
      <p>Practical tools, waiver equity inquiry, and shared resources supporting Home and Community-Based Services.</p>
      <a class="more" href="/areas/dsd/hbcs-work-group">Open HCBS Work Group</a>
    </li>
    <li class="card">
      <h3><a href="/learn/leadership">Transformational &amp; Inclusive Leadership</a></h3>
      <p>Explore how leadership styles shape daily team culture, service access, and public trust.</p>
      <a class="more" href="/learn/leadership">Explore Leadership</a>
    </li>
  </ul>
</div>"##,
        org = esc(state.unit.organization)
    );
    page(&state, "Begin with equity", "/start", &[], &body)
}

pub async fn practice_tracks(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut levels_html = String::new();
    for lvl in &state.living_program.levels {
        let mut pulls = String::new();
        for kp in &lvl.knowledge_pulls {
            let href = if state.unit.id == UnitId::Dsd {
                &kp.dsd_href
            } else {
                &kp.dhs_href
            };
            let target = if href.is_empty() { "/library" } else { href };
            pulls.push_str(&format!(
                r##"<li><a href="{}"><strong>{}</strong></a> &mdash; {}</li>"##,
                esc(target),
                esc(&kp.title),
                esc(&kp.note)
            ));
        }
        levels_html.push_str(&format!(
            r##"<li id="{id}">
  <span class="pill foundational">{label}</span>
  <h2>{title}</h2>
  <p><em>{subtitle}</em></p>
  <p><strong>Starting posture:</strong> {posture}</p>
  <p><strong>Human reality:</strong> {reality}</p>
  <p><strong>Intercultural anchor:</strong> {anchor}</p>
  <p><strong>Practical takeaway:</strong> {takeaway}</p>
  <p><strong>Step forward:</strong> {step}</p>
  {pulls_block}
</li>"##,
            id = esc(&lvl.id),
            label = esc(&lvl.label),
            title = esc(&lvl.title),
            subtitle = esc(&lvl.subtitle),
            posture = esc(&lvl.starting_posture),
            reality = esc(&lvl.human_reality),
            anchor = esc(&lvl.intercultural_anchor),
            takeaway = esc(&lvl.practical_takeaway),
            step = esc(&lvl.step_forward_prompt),
            pulls_block = if pulls.is_empty() {
                String::new()
            } else {
                format!(r##"<ul class="list" style="margin-top:.75rem;">{}</ul>"##, pulls)
            }
        ));
    }

    let mut scenarios_html = String::new();
    for sc in &state.living_program.scenarios {
        let mut opts_html = String::new();
        for opt in &sc.options {
            opts_html.push_str(&format!(
                r##"<div class="scenario-option" style="margin:.5rem 0;">
  <button type="button" class="button secondary scenario-choice-btn" style="width:100%;text-align:left;"
    data-scenario="{sid}" data-opt="{oid}" data-fit="{fit}"
    data-feedback="{fb}" data-lens="{lens}">
    <strong>{oid}.</strong> {label}
  </button>
</div>"##,
                sid = esc(&sc.id),
                oid = esc(&opt.id),
                fit = esc(&opt.fit),
                fb = esc(&opt.feedback),
                lens = esc(&opt.cultural_lens),
                label = esc(&opt.label),
            ));
        }

        let mut fac_lis = String::new();
        for prompt in &sc.facilitation_prompts {
            fac_lis.push_str(&format!("<li>{}</li>", esc(prompt)));
        }

        scenarios_html.push_str(&format!(
            r##"<article class="card" id="scenario-{sid}" style="margin-bottom:1.25rem;border-top:4px solid #003865;">
  <div><span class="pill intermediate">{domain}</span><span class="pill">{level}</span></div>
  <h3 style="margin-top:.5rem;">{title}</h3>
  <p style="color:#4a4a46;font-size:.95rem;"><strong>Setting:</strong> {setting}</p>
  <p>{situation}</p>
  <div class="scenario-options">{opts_html}</div>
  <div id="feedback-{sid}" class="learning-context" style="display:none;"></div>
  <details class="learning-library" style="margin-top:.75rem;">
    <summary>15-minute facilitation guide for equity committees and teams</summary>
    <p><strong>Cultural humility note:</strong> {humility}</p>
    <p><strong>Conversational move:</strong> {cmove}</p>
    <ul>{fac_lis}</ul>
    <p><a href="/work-packets#{pkt}">Open related Work Packet</a></p>
  </details>
</article>"##,
            sid = esc(&sc.id),
            domain = esc(&sc.domain_label),
            level = esc(&sc.level_id),
            title = esc(&sc.title),
            setting = esc(&sc.setting),
            situation = esc(&sc.situation),
            opts_html = opts_html,
            humility = esc(&sc.cultural_humility_note),
            cmove = esc(&sc.conversational_move),
            fac_lis = fac_lis,
            pkt = esc(&sc.related_packet_id),
        ));
    }

    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Practice tracks</p>
  <h1>Guided Practice Tracks</h1>
  <p class="learning-lede">Four developmental levels and 12 Minnesota intercultural practice scenarios built for voluntary self-practice or 15-minute team facilitation. Private and non-scored.</p>

  <h2>Four Developmental Levels</h2>
  <ol class="learning-steps">{levels_html}</ol>

  <h2 id="scenarios">12 Minnesota Intercultural Practice Scenarios</h2>
  <p>Select a response to see the intercultural lens and practical tradeoff. Nothing you select is tracked or scored.</p>
  <div>{scenarios_html}</div>
</div>"##,
        levels_html = levels_html,
        scenarios_html = scenarios_html,
    );
    page(&state, "Practice tracks", "/practice-tracks", &[], &body)
}

pub async fn work_packets(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut packets_html = String::new();
    for pkt in &state.work_packets {
        let mut fields_html = String::new();
        for f in &pkt.fields {
            fields_html.push_str(&format!(
                r##"<label for="wp-{pid}-{key}">{label}</label>
<textarea id="wp-{pid}-{key}" data-field-key="{key}" data-field-label="{label}" placeholder="{ph}" style="min-height:4.2rem;"></textarea>"##,
                pid = esc(&pkt.id),
                key = esc(&f.key),
                label = esc(&f.label),
                ph = esc(&f.placeholder),
            ));
        }
        packets_html.push_str(&format!(
            r##"<section class="card" id="{pid}" style="margin-bottom:1.5rem;border-top:4px solid #003865;">
  <h2 style="margin-top:0;">{title}</h2>
  <p><strong>When to use:</strong> {moment}</p>
  <p class="notice"><strong>Guardrail:</strong> {guardrail}</p>
  <form class="wp-form" data-packet-id="{pid}" data-packet-title="{title}" data-unit="{unit}">
    {fields_html}
    <div style="display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1rem;">
      <button type="submit" class="button">Build &amp; download working draft (.md)</button>
      <button type="button" class="button secondary wp-save-btn">Save to local Working Folio</button>
    </div>
    <pre class="wp-preview" style="display:none;margin-top:1rem;background:#f5f5f3;padding:1rem;border-radius:6px;white-space:pre-wrap;font-size:.9rem;"></pre>
  </form>
</section>"##,
            pid = esc(&pkt.id),
            title = esc(&pkt.title),
            moment = esc(&pkt.moment),
            guardrail = esc(&pkt.guardrail),
            unit = esc(state.unit.short),
            fields_html = fields_html,
        ));
    }

    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Work packets</p>
  <h1>Work Packets &amp; Consultation Handoff</h1>
  <p class="learning-lede">Eight practical draft builders for everyday work across {org}. Drafts stay in your browser only&mdash;never enter client names, PMI numbers, or private health data.</p>
  <div id="wp-folio-panel" class="learning-context">
    <p><strong>Your Local Working Folio:</strong> <span id="wp-folio-count">0 saved drafts in this browser.</span></p>
    <ul id="wp-folio-list" class="list"></ul>
  </div>
  {packets_html}
</div>"##,
        org = esc(state.unit.organization),
        packets_html = packets_html,
    );
    page(&state, "Work packets", "/work-packets", &[], &body)
}

#[derive(Debug, Deserialize, Default)]
pub struct LibraryQuery {
    #[serde(default)]
    pub q: String,
    #[serde(default)]
    pub level: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub topic: String,
    #[serde(default)]
    pub family: String,
    #[serde(default)]
    pub collection: String,
}

pub async fn library(
    State(state): State<Arc<AppState>>,
    Query(q): Query<LibraryQuery>,
) -> impl IntoResponse {
    let matches = state.search_resources(
        &q.q,
        (!q.level.is_empty()).then_some(q.level.as_str()),
        (!q.kind.is_empty()).then_some(q.kind.as_str()),
        (!q.topic.is_empty()).then_some(q.topic.as_str()),
        (!q.family.is_empty()).then_some(q.family.as_str()),
        (!q.collection.is_empty()).then_some(q.collection.as_str()),
        60,
    );

    let mut cards = String::new();
    for r in &matches {
        let desc = r
            .summary
            .as_deref()
            .or(r.description.as_deref())
            .unwrap_or(&r.block_name);
        cards.push_str(&format!(
            r##"<li class="card">
  <div><span class="pill {lvl_cls}">{lvl}</span><span class="pill">{kind}</span></div>
  <h3><a href="/r/{id}">{title}</a></h3>
  <p>{desc}</p>
  <a class="more" href="/r/{id}">Open resource</a>
</li>"##,
            lvl_cls = esc(&r.level),
            lvl = esc(if r.level.is_empty() { "resource" } else { &r.level }),
            kind = esc(if r.kind.is_empty() { "guide" } else { &r.kind }),
            id = esc(&r.id),
            title = esc(&r.title),
            desc = esc(desc),
        ));
    }

    let mut topic_opts = String::from(r##"<option value="">All topics</option>"##);
    for t in &state.topics {
        let sel = if q.topic == t.id { " selected" } else { "" };
        topic_opts.push_str(&format!(
            r##"<option value="{}"{}>{}</option>"##,
            esc(&t.id),
            sel,
            esc(&t.label)
        ));
    }

    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Library</p>
  <h1>Program Library</h1>
  <p class="learning-lede">Search across all {total} courses, briefs, job aids, community profiles, and tools in {name}.</p>
  <form class="learning-search" method="get" action="/library">
    <div>
      <label for="lib-q">Keyword</label>
      <input id="lib-q" type="search" name="q" value="{q_val}" placeholder="e.g., plain language, HCBS, Somali, accommodation, inclusive leadership">
    </div>
    <div>
      <label for="lib-level">Level</label>
      <select id="lib-level" name="level">
        <option value="">All levels</option>
        <option value="foundational"{s_f}>Foundational</option>
        <option value="intermediate"{s_i}>Intermediate</option>
        <option value="advanced"{s_a}>Advanced</option>
        <option value="reference"{s_r}>Reference</option>
      </select>
    </div>
    <div>
      <label for="lib-topic">Topic</label>
      <select id="lib-topic" name="topic">{topic_opts}</select>
    </div>
    <div>
      <button type="submit" class="button">Search Library</button>
    </div>
  </form>
  <p style="color:#4a4a46;">Showing {shown} matching resources{coll_note}.</p>
  <ul class="cards learning-cards">{cards}</ul>
</div>"##,
        total = state.resources.len(),
        name = esc(state.unit.name),
        q_val = esc(&q.q),
        s_f = if q.level == "foundational" { " selected" } else { "" },
        s_i = if q.level == "intermediate" { " selected" } else { "" },
        s_a = if q.level == "advanced" { " selected" } else { "" },
        s_r = if q.level == "reference" { " selected" } else { "" },
        topic_opts = topic_opts,
        shown = matches.len(),
        coll_note = if q.collection.is_empty() {
            String::new()
        } else {
            format!(" in collection \"{}\"", esc(&q.collection))
        },
        cards = cards,
    );
    page(&state, "Library", "/library", &[], &body)
}

pub async fn resource_detail(
    State(state): State<Arc<AppState>>,
    Path(slug): Path<String>,
) -> Response {
    let Some(res) = state.get_resource(&slug) else {
        let body = format!(
            r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / <a href="/library">Library</a></p>
  <h1>Resource not found</h1>
  <p>We could not find a resource with slug <code>{}</code>. Try searching the <a href="/library">Program Library</a>.</p>
</div>"##,
            esc(&slug)
        );
        return (
            StatusCode::NOT_FOUND,
            page(&state, "Not found", "/library", &[], &body),
        )
            .into_response();
    };

    let mut depth_html = String::new();
    if let Some(depth) = state.load_depth_reading(&slug) {
        if let Some(intro) = depth.get("introduction").or(depth.get("summary")).and_then(|v| v.as_str()) {
            depth_html.push_str(&format!("<p>{}</p>", esc(intro)));
        }
        if let Some(sections) = depth.get("sections").and_then(|v| v.as_array()) {
            for sec in sections {
                if let Some(h) = sec.get("heading").or(sec.get("title")).and_then(|v| v.as_str()) {
                    depth_html.push_str(&format!("<h2>{}</h2>", esc(h)));
                }
                if let Some(b) = sec.get("body").or(sec.get("text")).and_then(|v| v.as_str()) {
                    for para in b.split("\n\n") {
                        if !para.trim().is_empty() {
                            depth_html.push_str(&format!("<p>{}</p>", esc(para.trim())));
                        }
                    }
                }
            }
        }
    }

    let mut related_lis = String::new();
    for link in &res.links {
        let target_title = state
            .get_resource(&link.to)
            .map(|r| r.title.as_str())
            .unwrap_or(&link.to);
        related_lis.push_str(&format!(
            r##"<li><a href="/r/{to}"><strong>{title}</strong></a>{note}</li>"##,
            to = esc(&link.to),
            title = esc(target_title),
            note = if link.note.is_empty() {
                String::new()
            } else {
                format!(" &mdash; {}", esc(&link.note))
            }
        ));
    }

    let body = format!(
        r##"<div class="shell learning-page reading">
  <p class="crumbs"><a href="/">Home</a> / <a href="/library">Library</a> / {title}</p>
  <div>
    <span class="pill {lvl}">{lvl}</span>
    <span class="pill">{kind}</span>
    {comp_pill}
  </div>
  <h1 style="margin-top:.5rem;">{title}</h1>
  <p class="learning-lede">{overview}</p>
  <div class="learning-doors">
    <a class="button" href="/api/downloads/r/{id}">Download guide (.md)</a>
    <a class="button secondary" href="/ask?q={ask_q}">Ask about this resource</a>
    <a class="button secondary" href="/work-packets">Apply in a Work Packet</a>
  </div>
  <div class="resource-body">{depth_html}</div>
  {related_block}
</div>"##,
        title = esc(&res.title),
        lvl = esc(&res.level),
        kind = esc(&res.kind),
        comp_pill = if res.competency.is_empty() {
            String::new()
        } else {
            format!(r##"<span class="pill">{}</span>"##, esc(&res.competency))
        },
        overview = esc(res
            .summary
            .as_deref()
            .or(res.description.as_deref())
            .unwrap_or(&res.block_name)),
        id = esc(&res.id),
        ask_q = urlencoding::encode(&format!("How can I apply {} in my work?", res.title)),
        depth_html = depth_html,
        related_block = if related_lis.is_empty() {
            String::new()
        } else {
            format!(r##"<h2>Related resources</h2><ul class="list">{}</ul>"##, related_lis)
        }
    );
    page(&state, &res.title, &format!("/r/{}", res.id), &[], &body).into_response()
}

pub async fn topics_index(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut lis = String::new();
    for t in &state.topics {
        lis.push_str(&format!(
            r##"<li class="card"><h3><a href="/topics/{id}">{label}</a></h3><p>{intro}</p><a class="more" href="/topics/{id}">Browse topic</a></li>"##,
            id = esc(&t.id),
            label = esc(&t.label),
            intro = esc(&t.introduction)
        ));
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Topics A&ndash;Z</p>
  <h1>Topics A&ndash;Z</h1>
  <p class="learning-lede">Browse all {count} equity, access, intercultural, disability, and leadership topics across {name}.</p>
  <ul class="cards learning-cards">{lis}</ul>
</div>"##,
        count = state.topics.len(),
        name = esc(state.unit.name),
        lis = lis
    );
    page(&state, "Topics A\u{2013}Z", "/topics", &[], &body)
}

pub async fn topic_detail(
    State(state): State<Arc<AppState>>,
    Path(slug): Path<String>,
) -> Response {
    let topic = state.topics.iter().find(|t| t.id == slug);
    let label = topic.map(|t| t.label.as_str()).unwrap_or(&slug);
    let intro = topic.map(|t| t.introduction.as_str()).unwrap_or("");
    let items = state.search_resources("", None, None, Some(&slug), None, None, 60);

    let mut cards = String::new();
    for r in &items {
        cards.push_str(&format!(
            r##"<li class="card"><div><span class="pill {lvl}">{lvl}</span><span class="pill">{kind}</span></div><h3><a href="/r/{id}">{title}</a></h3><a class="more" href="/r/{id}">Open resource</a></li>"##,
            lvl = esc(&r.level),
            kind = esc(&r.kind),
            id = esc(&r.id),
            title = esc(&r.title),
        ));
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / <a href="/topics">Topics A&ndash;Z</a> / {label}</p>
  <h1>{label}</h1>
  <p class="learning-lede">{intro}</p>
  <p style="color:#4a4a46;">{count} resources in this topic.</p>
  <ul class="cards learning-cards">{cards}</ul>
</div>"##,
        label = esc(label),
        intro = esc(intro),
        count = items.len(),
        cards = cards,
    );
    page(&state, label, &format!("/topics/{slug}"), &[], &body).into_response()
}

pub async fn leadership_hub(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut style_cards = String::new();
    for st in &state.leadership_guide.styles {
        style_cards.push_str(&format!(
            r##"<li class="card">
  <span class="pill intermediate">{group}</span>
  <h3><a href="/learn/leadership/styles/{slug}">{name}</a></h3>
  <p>{summary}</p>
  <a class="more" href="/learn/leadership/styles/{slug}">Read style guide</a>
</li>"##,
            group = esc(&st.group),
            slug = esc(&st.slug),
            name = esc(&st.name),
            summary = esc(&st.summary),
        ));
    }

    let docx_href = if state.unit.id == UnitId::Dsd {
        "/downloads/leadership/one-dsd-leadership-styles-guide.docx"
    } else {
        "/downloads/leadership/one-dhs-leadership-styles-guide.docx"
    };

    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / <a href="/learn">Learn</a> / Leadership</p>
  <h1>{short} Leadership</h1>
  <p class="learning-lede">Centered on Transformational and Inclusive Leadership while examining all 16 leadership styles so leaders can see how everyday habits help, stall, or advance equitable public service.</p>
  <div class="learning-doors">
    <a class="button" href="{docx_href}">Download full Leadership Styles Guide (.docx)</a>
    <a class="button secondary" href="/learn/leadership/practice">Leadership Practice Simulations</a>
    <a class="button secondary" href="/learn/leadership/team-kits">Team Kits</a>
  </div>
  <h2>All 16 Leadership Styles</h2>
  <ul class="cards learning-cards">{style_cards}</ul>
</div>"##,
        short = esc(state.unit.short),
        docx_href = docx_href,
        style_cards = style_cards,
    );
    page(&state, "Leadership", "/learn/leadership", &[], &body)
}

pub async fn leadership_style_detail(
    State(state): State<Arc<AppState>>,
    Path(slug): Path<String>,
) -> Response {
    let Some(st) = state.get_style(&slug) else {
        return (
            StatusCode::NOT_FOUND,
            page(
                &state,
                "Leadership style not found",
                "/learn/leadership",
                &[],
                r##"<div class="shell learning-page"><h1>Leadership style not found</h1><p><a href="/learn/leadership">Return to Leadership</a></p></div>"##,
            ),
        )
            .into_response();
    };

    let impact_text = st.impact.as_str().unwrap_or("");
    let staff_text = st.staff.as_str().unwrap_or("");
    let mut swot_html = String::new();
    if let Some(obj) = st.swot.as_object() {
        for (k, v) in obj {
            let text = if let Some(arr) = v.as_array() {
                let lis: String = arr
                    .iter()
                    .filter_map(|x| x.as_str())
                    .map(|s| format!("<li>{}</li>", esc(s)))
                    .collect();
                format!("<ul>{}</ul>", lis)
            } else if let Some(s) = v.as_str() {
                format!("<p>{}</p>", esc(s))
            } else {
                String::new()
            };
            swot_html.push_str(&format!(
                r##"<div class="card"><h3>{}</h3>{}</div>"##,
                esc(k),
                text
            ));
        }
    }

    let body = format!(
        r##"<div class="shell learning-page reading">
  <p class="crumbs"><a href="/">Home</a> / <a href="/learn/leadership">Leadership</a> / {name}</p>
  <span class="pill intermediate">{group}</span>
  <h1>{name}</h1>
  <p class="learning-lede">{summary}</p>
  <p>{opener}</p>
  {impact_block}
  {staff_block}
  {swot_block}
  <div class="learning-doors">
    <a class="button" href="/learn/leadership/styles/{slug}/team-kit">Open Team Kit</a>
    <a class="button secondary" href="/learn/leadership">All 16 styles</a>
  </div>
</div>"##,
        name = esc(&st.name),
        group = esc(&st.group),
        summary = esc(&st.summary),
        opener = esc(&st.opener),
        impact_block = if impact_text.is_empty() {
            String::new()
        } else {
            format!("<h2>How it affects staff and fair service</h2><p>{}</p>", esc(impact_text))
        },
        staff_block = if staff_text.is_empty() {
            String::new()
        } else {
            format!("<h2>What staff experience</h2><p>{}</p>", esc(staff_text))
        },
        swot_block = if swot_html.is_empty() {
            String::new()
        } else {
            format!(r##"<h2>Strengths, blind spots, and equity considerations</h2><div class="cards">{}</div>"##, swot_html)
        },
        slug = esc(&st.slug),
    );
    page(
        &state,
        &st.name,
        &format!("/learn/leadership/styles/{slug}"),
        &[],
        &body,
    )
    .into_response()
}

pub async fn leadership_team_kit(
    State(state): State<Arc<AppState>>,
    Path(slug): Path<String>,
) -> Response {
    let title = state
        .get_style(&slug)
        .map(|s| format!("{} Team Kit", s.name))
        .unwrap_or_else(|| "Leadership Team Kit".to_string());
    let body = format!(
        r##"<div class="shell learning-page reading">
  <p class="crumbs"><a href="/">Home</a> / <a href="/learn/leadership">Leadership</a> / Team Kit</p>
  <h1>{title}</h1>
  <p class="learning-lede">A 20-minute discussion guide for supervisors, leaders, and equity committees and teams.</p>
  <ol class="learning-steps">
    <li><h2>1. Name the everyday habit (5 min)</h2><p>Where does this leadership style show up in meetings, assignments, or service decisions on our team?</p></li>
    <li><h2>2. Check who carries the burden (8 min)</h2><p>Whose voice becomes easier or harder to hear when this style dominates? What changes for people receiving services?</p></li>
    <li><h2>3. Choose one concrete adjustment (7 min)</h2><p>Pick one Transformational or Inclusive Leadership practice to try before our next check-in.</p></li>
  </ol>
  <p><a class="button" href="/work-packets#learning-lab-kit">Build a downloadable Team Learning Lab Kit</a></p>
</div>"##,
        title = esc(&title)
    );
    page(
        &state,
        &title,
        &format!("/learn/leadership/styles/{slug}/team-kit"),
        &[],
        &body,
    )
    .into_response()
}

pub async fn leadership_practice(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let intro = state.leadership_practice["introduction"]
        .as_str()
        .unwrap_or("Practice applying leadership judgment to realistic Minnesota public-service situations.");
    let mut sims_html = String::new();
    if let Some(sims) = state.leadership_practice["simulations"].as_array() {
        for sim in sims {
            let title = sim["title"].as_str().unwrap_or("Simulation");
            let summary = sim["summary"]
                .as_str()
                .or(sim["setting"].as_str())
                .unwrap_or("");
            sims_html.push_str(&format!(
                r##"<li class="card"><h3>{}</h3><p>{}</p><a class="more" href="/practice-tracks#scenarios">Practice interactive scenarios</a></li>"##,
                esc(title),
                esc(summary)
            ));
        }
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / <a href="/learn/leadership">Leadership</a> / Practice</p>
  <h1>Leadership Practice</h1>
  <p class="learning-lede">{intro}</p>
  <ul class="cards learning-cards">{sims_html}</ul>
</div>"##,
        intro = esc(intro),
        sims_html = sims_html
    );
    page(&state, "Leadership practice", "/learn/leadership/practice", &[], &body)
}

pub async fn calendar_page(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let today = Utc::now().format("%Y-%m-%d").to_string();
    let mut upcoming: Vec<_> = state
        .observances
        .iter()
        .filter(|o| o.start >= today)
        .collect();
    upcoming.sort_by(|a, b| a.start.cmp(&b.start));
    upcoming.truncate(80);

    let mut rows = String::new();
    for entry in &upcoming {
        let desc = entry
            .summary
            .as_deref()
            .or(entry.description.as_deref())
            .unwrap_or("");
        rows.push_str(&format!(
            r##"<tr id="{id}-{start}">
  <td class="num" style="white-space:nowrap;"><strong>{start}</strong></td>
  <td><strong>{name}</strong>{trad}</td>
  <td>{desc}</td>
</tr>"##,
            id = esc(&entry.id),
            start = esc(&entry.start),
            name = esc(&entry.name),
            trad = entry
                .tradition
                .as_deref()
                .map(|t| format!(" <span class=\"pill\">{}</span>", esc(t)))
                .unwrap_or_default(),
            desc = esc(desc),
        ));
    }

    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / {cal}</p>
  <h1>{cal}</h1>
  <p class="learning-lede">Cultural, religious, heritage, and disability-community observances across Minnesota ({total} total entries loaded).</p>
  <table class="grid-table">
    <thead><tr><th>Date</th><th>Observance</th><th>Context</th></tr></thead>
    <tbody>{rows}</tbody>
  </table>
</div>"##,
        cal = esc(state.unit.calendar),
        total = state.observances.len(),
        rows = rows
    );
    page(&state, state.unit.calendar, "/calendar", &[], &body)
}

pub async fn ask_page(
    State(state): State<Arc<AppState>>,
    Query(q): Query<LibraryQuery>,
) -> impl IntoResponse {
    // One conversation for typing and talking: the question box at the top, answers directly beneath, newest first.
    let body = format!(
        r##"<div class="shell learning-page ask-page">
  <h1>Ask</h1>
  <div data-ask-panel class="ask-chat" id="ask-chat">
    <form class="ask-composer" id="ask-form">
      <label for="ask-question" class="ask-sr">Ask anything</label>
      <textarea id="ask-question" name="question" maxlength="2000" rows="2" placeholder="Ask anything. Leave out names and case details.">{prefill}</textarea>
      <div class="ask-composer-row">
        <span id="ask-attached-slot"></span>
        <span class="ask-sr" role="status" aria-live="polite" aria-atomic="true" id="ask-status"></span>
        <span class="ask-icons">
          <input type="file" id="ask-attachment" aria-label="Attach a file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.rtf,.html,.htm,.json" class="ask-hidden-input" tabindex="-1">
          <button type="button" class="ask-icon" id="ask-attach" aria-label="Attach a file" title="Attach"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2"/></svg></button>
          <button type="button" class="ask-icon ask-mic" id="ask-mic" aria-pressed="false" aria-label="Talk" title="Talk" hidden></button>
          <button type="submit" class="ask-icon ask-send" id="ask-send" aria-label="Send" title="Send"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
        </span>
      </div>
      <p id="ask-error" class="error" role="alert" hidden></p>
    </form>
    <div class="ask-chat-log" id="ask-log" role="log" aria-label="Conversation" hidden></div>
  </div>
</div>
<script src="/js/ask-chat.js" defer></script>"##,
        prefill = esc(&q.q),
    );
    page(&state, "Ask", "/ask", &["/css/ask-chat.css"], &body)
}

pub async fn work_page(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut fam_cards = String::new();
    for jf in &state.taxonomy.job_families {
        fam_cards.push_str(&format!(
            r##"<li class="card">
  <h3><a href="/library?family={id}">{name}</a></h3>
  <p>{desc}</p>
  <a class="more" href="/library?family={id}">Explore resources</a>
</li>"##,
            id = esc(&jf.id),
            name = esc(jf.display_name()),
            desc = esc(jf
                .description
                .as_deref()
                .unwrap_or("Practical guidance, trainings, and tools matched to this job family.")),
        ));
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Your work</p>
  <h1>Your work</h1>
  <p class="learning-lede">Find learning, tools, and work packets aligned to your role across {org}.</p>
  <div class="learning-doors">
    <a class="button" href="/work-packets">Open Work Packets</a>
    <a class="button secondary" href="/practice-tracks">Guided Practice Tracks</a>
    <a class="button secondary" href="/practice/analysis-toolkit">Equity Analysis Toolkit</a>
  </div>
  <h2>Browse by Job Family</h2>
  <ul class="cards learning-cards">{fam_cards}</ul>
</div>"##,
        org = esc(state.unit.organization),
        fam_cards = fam_cards
    );
    page(&state, "Your work", "/work", &[], &body)
}

pub async fn learn_hub(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut comp_cards = String::new();
    for c in &state.taxonomy.competencies {
        comp_cards.push_str(&format!(
            r##"<li class="card">
  <h3><a href="/library?q={q}">{name}</a></h3>
  <p>{desc}</p>
  <a class="more" href="/library?q={q}">Browse resources</a>
</li>"##,
            q = urlencoding::encode(c.display_name()),
            name = esc(c.display_name()),
            desc = esc(c
                .description
                .as_deref()
                .unwrap_or("Courses, guides, and practical tools for this competency.")),
        ));
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Learn</p>
  <h1>Learn</h1>
  <p class="learning-lede">Self-directed trainings, leadership guides, and competency-based learning across {name}.</p>
  <h2>Interactive Trainings</h2>
  <ul class="cards learning-cards">
    <li class="card"><h3><a href="/trainings/cultural-humility">Cultural Humility</a></h3><p>Interactive training with role-relevant examples and facilitator guide.</p><a class="more" href="/trainings/cultural-humility">Start training</a></li>
    <li class="card"><h3><a href="/trainings/psychological-safety">Psychological Safety</a></h3><p>Building conditions where staff can speak up, ask questions, and learn from mistakes.</p><a class="more" href="/trainings/psychological-safety">Start training</a></li>
    <li class="card"><h3><a href="/trainings/assertive-communication">Assertive Communication</a></h3><p>Clear, respectful communication across roles and differences.</p><a class="more" href="/trainings/assertive-communication">Start training</a></li>
  </ul>
  <h2>Competencies</h2>
  <ul class="cards learning-cards">{comp_cards}</ul>
</div>"##,
        name = esc(state.unit.name),
        comp_cards = comp_cards,
    );
    page(&state, "Learn", "/learn", &[], &body)
}

pub async fn training_detail(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Response {
    let Some(tr) = state.trainings.get(&id) else {
        return (
            StatusCode::NOT_FOUND,
            page(
                &state,
                "Training not found",
                "/learn",
                &[],
                r##"<div class="shell learning-page"><h1>Training not found</h1><p><a href="/learn">Return to Learn</a></p></div>"##,
            ),
        )
            .into_response();
    };
    let title = tr["title"].as_str().unwrap_or(&id);
    let summary = tr["summary"].as_str().unwrap_or("");
    let minutes = tr["minutes"].as_u64().unwrap_or(30);

    let mut obj_lis = String::new();
    if let Some(objs) = tr["objectives"].as_array() {
        for o in objs {
            if let Some(s) = o.as_str() {
                obj_lis.push_str(&format!("<li>{}</li>", esc(s)));
            }
        }
    }

    let mut seg_lis = String::new();
    if let Some(segs) = tr["segments"].as_array() {
        for (i, seg) in segs.iter().enumerate() {
            let st = seg["title"].as_str().unwrap_or("Segment");
            let ss = seg["summary"].as_str().or(seg["goal"].as_str()).unwrap_or("");
            seg_lis.push_str(&format!(
                r##"<li><span class="pill">Segment {}</span><h2>{}</h2><p>{}</p></li>"##,
                i + 1,
                esc(st),
                esc(ss)
            ));
        }
    }

    let body = format!(
        r##"<div class="shell learning-page reading">
  <p class="crumbs"><a href="/">Home</a> / <a href="/learn">Learn</a> / {title}</p>
  <span class="pill foundational">~{minutes} minutes</span>
  <h1>{title}</h1>
  <p class="learning-lede">{summary}</p>
  <div class="learning-doors">
    <a class="button" href="/api/downloads/training/{id}">Download training guide (.md)</a>
    <a class="button secondary" href="/trainings/{id}/facilitator">Facilitator guide</a>
  </div>
  <h2>Learning objectives</h2>
  <ul>{obj_lis}</ul>
  <h2>Training segments</h2>
  <ol class="learning-steps">{seg_lis}</ol>
</div>"##,
        title = esc(title),
        minutes = minutes,
        summary = esc(summary),
        id = esc(&id),
        obj_lis = obj_lis,
        seg_lis = seg_lis,
    );
    page(&state, title, &format!("/trainings/{id}"), &[], &body).into_response()
}

pub async fn training_facilitator(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Response {
    let title = state
        .trainings
        .get(&id)
        .and_then(|t| t["title"].as_str())
        .unwrap_or(&id);
    let body = format!(
        r##"<div class="shell learning-page reading">
  <p class="crumbs"><a href="/">Home</a> / <a href="/trainings/{id}">{title}</a> / Facilitator guide</p>
  <h1>{title} &mdash; Facilitator Guide</h1>
  <p class="learning-lede">Practical facilitation notes for supervisors, peer facilitators, and equity committees and teams.</p>
  <ol class="learning-steps">
    <li><h2>Set the container</h2><p>State clearly that participation is voluntary, non-scored, and focused on real work rather than grading individuals.</p></li>
    <li><h2>Build access upfront</h2><p>Share prompts in advance, enable captions, and offer chat or written reflection alongside spoken discussion.</p></li>
    <li><h2>Close with one concrete practice</h2><p>Ask each participant to pick one small adjustment for an upcoming meeting, letter, or team conversation.</p></li>
  </ol>
  <p><a class="button" href="/api/downloads/training/{id}">Download training guide (.md)</a></p>
</div>"##,
        id = esc(&id),
        title = esc(title),
    );
    page(
        &state,
        &format!("{title} Facilitator Guide"),
        &format!("/trainings/{id}/facilitator"),
        &[],
        &body,
    )
    .into_response()
}

pub async fn areas_hub(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Across DHS</p>
  <h1>Across DHS</h1>
  <p class="learning-lede">Divisions, administrations, Employee Resource Groups (ERGs), and collaborative equity committees and teams across {org}.</p>
  <ul class="cards learning-cards">
    <li class="card">
      <h3><a href="/areas/dsd">Disability Services Division (DSD)</a></h3>
      <p>Home and Community-Based Services (HCBS), person-centered planning, Olmstead commitments, and the One DSD Equity Team.</p>
      <a class="more" href="/areas/dsd">Open DSD</a>
    </li>
    <li class="card">
      <h3><a href="/areas/dsd/hbcs-work-group">HCBS Work Group</a></h3>
      <p>Shared purpose, active equity work, and practical HCBS service tools for staff and partners.</p>
      <a class="more" href="/areas/dsd/hbcs-work-group">Open HCBS Work Group</a>
    </li>
    <li class="card">
      <h3><a href="/one-dsd/workplace">Workplace &amp; Culture</a></h3>
      <p>Everyday team culture, respectful workplace practice, and project equity tools.</p>
      <a class="more" href="/one-dsd/workplace">Open Workplace</a>
    </li>
    <li class="card">
      <h3><a href="/library?collection=minnesota-communities">Employee Resource Groups &amp; Communities</a></h3>
      <p>Department-wide community connections, observance calendar, and welcoming pathways for collaboration.</p>
      <a class="more" href="/calendar">Open Culture Calendar</a>
    </li>
  </ul>
</div>"##,
        org = esc(state.unit.organization)
    );
    page(&state, "Across DHS", "/areas", &[], &body)
}

pub async fn area_detail(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> impl IntoResponse {
    let heading = if id.eq_ignore_ascii_case("dsd") {
        "Disability Services Division (DSD)"
    } else {
        id.as_str()
    };
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / <a href="/areas">Across DHS</a> / {heading}</p>
  <h1>{heading}</h1>
  <p class="learning-lede">Practical tools, team resources, and collaborative pathways supporting equitable services and workplace culture.</p>
  <ul class="cards learning-cards">
    <li class="card"><h3><a href="/areas/{id}/hbcs-work-group">HCBS Work Group</a></h3><p>Purpose, shared priorities, and practical tools for waiver and community-based services.</p><a class="more" href="/areas/{id}/hbcs-work-group">Open HCBS Work Group</a></li>
    <li class="card"><h3><a href="/one-dsd/team">One DSD Equity Team</a></h3><p>Collaborative work across units, shared tools, and open contribution pathways.</p><a class="more" href="/one-dsd/team">Open team page</a></li>
    <li class="card"><h3><a href="/practice/manual-companion">Manual Companion</a></h3><p>Equity-centered reading companions for policy manuals and guidance.</p><a class="more" href="/practice/manual-companion">Open Manual Companion</a></li>
  </ul>
</div>"##,
        heading = esc(heading),
        id = esc(&id),
    );
    page(&state, heading, &format!("/areas/{id}"), &[], &body)
}

pub async fn hcbs_work_group(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> impl IntoResponse {
    let mut tools_html = String::new();
    if let Some(tools) = state.hcbs_core["tools"].as_array() {
        for t in tools {
            let title = t["title"].as_str().or(t["name"].as_str()).unwrap_or("HCBS Tool");
            let desc = t["summary"].as_str().or(t["description"].as_str()).unwrap_or("");
            tools_html.push_str(&format!(
                r##"<li class="card"><h3>{}</h3><p>{}</p><a class="more" href="/work-packets">Open in Work Packets</a></li>"##,
                esc(title),
                esc(desc)
            ));
        }
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / <a href="/areas/{id}">Division</a> / HCBS Work Group</p>
  <h1>HCBS Work Group</h1>
  <p class="learning-lede">An open invitation to understand the group&#39;s purpose, practical work underway across Home and Community-Based Services, and tools you can apply immediately.</p>
  <div class="learning-context">
    <p><strong>How to connect:</strong> If you want to collaborate, share a service barrier, or adapt a tool for your unit, reach out informally through regular work email or chat.</p>
  </div>
  <h2>HCBS Practice Tools</h2>
  <ul class="cards learning-cards">{tools_html}</ul>
</div>"##,
        id = esc(&id),
        tools_html = tools_html
    );
    page(
        &state,
        "HCBS Work Group",
        &format!("/areas/{id}/hbcs-work-group"),
        &[],
        &body,
    )
}

pub async fn workplace_hub(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut cards = String::new();
    for wr in state.workplace_resources.iter().take(24) {
        cards.push_str(&format!(
            r##"<li class="card">
  <span class="pill">{area}</span>
  <h3><a href="/r/{slug}">{title}</a></h3>
  <p>{purpose}</p>
  <a class="more" href="/r/{slug}">Open resource</a>
</li>"##,
            area = esc(&wr.area),
            slug = esc(&wr.slug),
            title = esc(&wr.title),
            purpose = esc(&wr.purpose),
        ));
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Workplace</p>
  <h1>One DSD Workplace</h1>
  <p class="learning-lede">Everyday team culture, reflection tools, and project equity practice ({total} curated workplace resources).</p>
  <div class="learning-doors">
    <a class="button" href="/one-dsd/workplace/explore">Explore at your own pace</a>
    <a class="button secondary" href="/one-dsd/workplace/practice">Workplace Practice</a>
    <a class="button secondary" href="/one-dsd/workplace/project-practice">Project Practice</a>
    <a class="button secondary" href="/one-dsd/workplace/water-we-swim-in">Water We Swim In</a>
  </div>
  <ul class="cards learning-cards">{cards}</ul>
</div>"##,
        total = state.workplace_resources.len(),
        cards = cards,
    );
    page(&state, "Workplace", "/one-dsd/workplace", &[], &body)
}

pub async fn communities_page(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let items = state.search_resources(
        "",
        None,
        None,
        None,
        None,
        Some("minnesota-communities"),
        48,
    );
    let mut cards = String::new();
    for r in &items {
        cards.push_str(&format!(
            r##"<li class="card"><h3><a href="/r/{id}">{title}</a></h3><p>{desc}</p><a class="more" href="/r/{id}">Read brief</a></li>"##,
            id = esc(&r.id),
            title = esc(&r.title),
            desc = esc(r.summary.as_deref().unwrap_or(&r.block_name)),
        ));
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Minnesota Communities</p>
  <h1>Minnesota Communities</h1>
  <p class="learning-lede">Context, histories, and practical considerations for respectful partnership with communities across Minnesota. Community briefs inform better questions&mdash;never assumptions about an individual.</p>
  <div class="learning-doors">
    <a class="button" href="/minnesota-communities/prepare">Prepare for a conversation</a>
    <a class="button secondary" href="/minnesota-communities/assumptions">Check assumptions</a>
    <a class="button secondary" href="/work-packets#intercultural-encounter">Intercultural Encounter Prep Sheet</a>
  </div>
  <ul class="cards learning-cards">{cards}</ul>
</div>"##,
        cards = cards
    );
    page(
        &state,
        "Minnesota Communities",
        "/minnesota-communities",
        &[],
        &body,
    )
}

pub async fn manual_companion_page(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut cards = String::new();
    if let Some(tools) = state.manual_companion["tools"].as_object() {
        for (k, v) in tools {
            let title = v["title"].as_str().unwrap_or(k);
            let desc = v["summary"].as_str().or(v["description"].as_str()).unwrap_or("");
            cards.push_str(&format!(
                r##"<li class="card"><h3>{title}</h3><p>{desc}</p><a class="more" href="/api/downloads/manual-companion/{k}">Download brief (.md)</a></li>"##,
                title = esc(title),
                desc = esc(desc),
                k = esc(k),
            ));
        }
    }
    let body = format!(
        r##"<div class="shell learning-page">
  <p class="crumbs"><a href="/">Home</a> / Manual Companion</p>
  <h1>Manual Companion</h1>
  <p class="learning-lede">Practical equity checks and companion briefs for policy manuals, service guidance, and program updates.</p>
  <ul class="cards learning-cards">{cards}</ul>
</div>"##,
        cards = cards
    );
    page(
        &state,
        "Manual Companion",
        "/practice/manual-companion",
        &[],
        &body,
    )
}

pub async fn static_info_page(
    state: Arc<AppState>,
    path: &'static str,
    title: &'static str,
    lede: &'static str,
    paragraphs: &'static [&'static str],
) -> Html<String> {
    let mut ps = String::new();
    for p in paragraphs {
        ps.push_str(&format!("<p>{}</p>", esc(p)));
    }
    let body = format!(
        r##"<div class="shell learning-page reading">
  <p class="crumbs"><a href="/">Home</a> / {title}</p>
  <h1>{title}</h1>
  <p class="learning-lede">{lede}</p>
  {ps}
  <div class="learning-doors">
    <a class="button" href="/practice-tracks">Practice tracks</a>
    <a class="button secondary" href="/work-packets">Work packets</a>
    <a class="button secondary" href="/library">Program Library</a>
    <a class="button secondary" href="/ask">Ask a question</a>
  </div>
</div>"##,
        title = esc(title),
        lede = esc(lede),
        ps = ps,
    );
    page(&state, title, path, &[], &body)
}
