use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;

use crate::unit::UnitConfig;

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct ResourceLink {
    pub to: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub note: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct ResourceItem {
    pub id: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub level: String,
    #[serde(default)]
    pub topic: String,
    #[serde(default)]
    pub competency: String,
    #[serde(default)]
    pub skill: String,
    #[serde(default)]
    pub priority: String,
    #[serde(default)]
    pub summary: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub all_job_families: bool,
    #[serde(default)]
    pub job_families: Vec<String>,
    #[serde(default)]
    pub links: Vec<ResourceLink>,
    #[serde(skip)]
    pub block_id: String,
    #[serde(skip)]
    pub block_name: String,
    #[serde(skip)]
    pub search_blob: String,
}

#[derive(Debug, Clone, Deserialize)]
struct BlockFile {
    #[serde(default)]
    id: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    items: Vec<ResourceItem>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct TaxonomyEntry {
    pub id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
}

impl TaxonomyEntry {
    pub fn display_name(&self) -> &str {
        if !self.label.is_empty() {
            &self.label
        } else if !self.name.is_empty() {
            &self.name
        } else {
            &self.id
        }
    }
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
pub struct Taxonomy {
    #[serde(default)]
    pub topics: Vec<TaxonomyEntry>,
    #[serde(default)]
    pub competencies: Vec<TaxonomyEntry>,
    #[serde(default)]
    pub job_families: Vec<TaxonomyEntry>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct TopicEntry {
    pub id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub introduction: String,
    #[serde(default)]
    pub aliases: Option<Value>,
    #[serde(default)]
    pub terms: Option<Value>,
    #[serde(default)]
    pub outcome: Option<Value>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct ObservanceEntry {
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub start: String,
    #[serde(default)]
    pub end: Option<String>,
    #[serde(default)]
    pub summary: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub tradition: Option<String>,
    #[serde(default)]
    pub communities: Vec<String>,
    #[serde(default)]
    pub confirmed: bool,
}

#[derive(Debug, Clone, Deserialize)]
struct ObservancesFile {
    #[serde(default)]
    entries: Vec<ObservanceEntry>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct LeadershipStyle {
    pub slug: String,
    pub name: String,
    #[serde(default)]
    pub group: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub opener: String,
    #[serde(default)]
    pub look: Value,
    #[serde(default)]
    pub swot: Value,
    #[serde(default)]
    pub impact: Value,
    #[serde(default)]
    pub staff: Value,
    #[serde(default)]
    pub related: Vec<String>,
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
pub struct LeadershipGuide {
    #[serde(default)]
    pub groups: Value,
    #[serde(default)]
    pub styles: Vec<LeadershipStyle>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct WorkPacketField {
    pub key: String,
    pub label: String,
    #[serde(default)]
    pub placeholder: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct WorkPacketDef {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub moment: String,
    #[serde(default)]
    pub guardrail: String,
    #[serde(default)]
    pub fields: Vec<WorkPacketField>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct KnowledgePull {
    pub title: String,
    #[serde(default)]
    pub note: String,
    #[serde(rename = "dhsHref", default)]
    pub dhs_href: String,
    #[serde(rename = "dsdHref", default)]
    pub dsd_href: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct DevelopmentalLevel {
    pub id: String,
    pub number: u8,
    pub label: String,
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(rename = "startingPosture", default)]
    pub starting_posture: String,
    #[serde(rename = "humanReality", default)]
    pub human_reality: String,
    #[serde(rename = "interculturalAnchor", default)]
    pub intercultural_anchor: String,
    #[serde(rename = "practicalTakeaway", default)]
    pub practical_takeaway: String,
    #[serde(rename = "stepForwardPrompt", default)]
    pub step_forward_prompt: String,
    #[serde(rename = "recommendedPacketIds", default)]
    pub recommended_packet_ids: Vec<String>,
    #[serde(rename = "primaryDomain", default)]
    pub primary_domain: String,
    #[serde(rename = "knowledgePulls", default)]
    pub knowledge_pulls: Vec<KnowledgePull>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct ScenarioOption {
    pub id: String,
    pub label: String,
    pub fit: String,
    pub feedback: String,
    #[serde(rename = "culturalLens", default)]
    pub cultural_lens: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct InterculturalScenario {
    pub id: String,
    pub domain: String,
    #[serde(rename = "domainLabel", default)]
    pub domain_label: String,
    #[serde(rename = "levelId", default)]
    pub level_id: String,
    pub title: String,
    #[serde(default)]
    pub setting: String,
    #[serde(default)]
    pub situation: String,
    #[serde(default)]
    pub options: Vec<ScenarioOption>,
    #[serde(rename = "culturalHumilityNote", default)]
    pub cultural_humility_note: String,
    #[serde(rename = "conversationalMove", default)]
    pub conversational_move: String,
    #[serde(rename = "relatedPacketId", default)]
    pub related_packet_id: String,
    #[serde(rename = "relatedCourseTitle", default)]
    pub related_course_title: String,
    #[serde(rename = "facilitationPrompts", default)]
    pub facilitation_prompts: Vec<String>,
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
pub struct LivingProgramData {
    #[serde(default)]
    pub levels: Vec<DevelopmentalLevel>,
    #[serde(default)]
    pub scenarios: Vec<InterculturalScenario>,
    #[serde(rename = "practitionerNodes", default)]
    pub practitioner_nodes: Value,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct WorkplaceResource {
    pub slug: String,
    pub title: String,
    #[serde(default)]
    pub area: String,
    #[serde(default)]
    pub audience: String,
    #[serde(default)]
    pub purpose: String,
    #[serde(rename = "sourceTopic", default)]
    pub source_topic: String,
}

#[allow(dead_code)]
pub struct EquityZone {
    pub id: &'static str,
    pub label: &'static str,
    pub note: &'static str,
    pub styles: &'static [&'static str],
}

pub const EQUITY_ZONES: &[EquityZone] = &[
    EquityZone {
        id: "against",
        label: "Works against equity",
        note: "Undermines the conditions equity needs.",
        styles: &["authoritarian", "laissez-faire"],
    },
    EquityZone {
        id: "mixed",
        label: "Double-edged",
        note: "Helps or harms depending on how it is used.",
        styles: &[
            "directive",
            "transactional",
            "procedural",
            "charismatic",
            "participative",
        ],
    },
    EquityZone {
        id: "foundation",
        label: "Strong foundation, used with care",
        note: "Builds equity when its blind spot is watched.",
        styles: &[
            "transformational",
            "adaptive-situational",
            "empowering",
            "shared",
            "servant",
            "coaching",
            "ethical",
        ],
    },
    EquityZone {
        id: "advances",
        label: "Most directly advances equity",
        note: "Changes systems and daily experience.",
        styles: &["transformative", "inclusive"],
    },
];

pub struct AppState {
    pub unit: UnitConfig,
    pub data_dir: PathBuf,
    pub resources: Vec<ResourceItem>,
    pub resource_index: HashMap<String, usize>,
    pub taxonomy: Taxonomy,
    pub topics: Vec<TopicEntry>,
    pub observances: Vec<ObservanceEntry>,
    pub leadership_guide: LeadershipGuide,
    pub leadership_practice: Value,
    #[allow(dead_code)]
    pub leadership_source: Value,
    pub trainings: HashMap<String, Value>,
    pub work_packets: Vec<WorkPacketDef>,
    pub living_program: LivingProgramData,
    pub hcbs_core: Value,
    pub manual_companion: Value,
    pub workplace_resources: Vec<WorkplaceResource>,
    pub feedback_counts: RwLock<HashMap<String, u64>>,
    pub http_client: reqwest::Client,
}

fn read_json<T: serde::de::DeserializeOwned>(path: &Path) -> Option<T> {
    let text = fs::read_to_string(path).ok()?;
    serde_json::from_str(&text).ok()
}

impl AppState {
    pub fn load(unit: UnitConfig, data_dir: PathBuf) -> Self {
        let mut resources = Vec::new();
        let mut resource_index = HashMap::new();

        let blocks_dir = data_dir.join("blocks");
        if let Ok(entries) = fs::read_dir(&blocks_dir) {
            let mut paths: Vec<PathBuf> = entries
                .filter_map(|e| e.ok().map(|e| e.path()))
                .filter(|p| {
                    p.extension().and_then(|s| s.to_str()) == Some("json")
                        && !p
                            .file_name()
                            .and_then(|s| s.to_str())
                            .unwrap_or("")
                            .starts_with('_')
                })
                .collect();
            paths.sort();

            for path in paths {
                if let Some(block) = read_json::<BlockFile>(&path) {
                    let block_id = if block.id.is_empty() {
                        path.file_stem()
                            .and_then(|s| s.to_str())
                            .unwrap_or("")
                            .to_string()
                    } else {
                        block.id.clone()
                    };
                    let block_name = if block.name.is_empty() {
                        block_id.clone()
                    } else {
                        block.name.clone()
                    };
                    for mut item in block.items {
                        item.block_id = block_id.clone();
                        item.block_name = block_name.clone();
                        item.search_blob = format!(
                            "{} {} {} {} {} {} {} {}",
                            item.id,
                            item.title,
                            item.topic,
                            item.competency,
                            item.skill,
                            item.kind,
                            item.summary.as_deref().unwrap_or(""),
                            item.description.as_deref().unwrap_or("")
                        )
                        .to_lowercase();
                        let idx = resources.len();
                        resource_index.insert(item.id.clone(), idx);
                        resources.push(item);
                    }
                }
            }
        }

        let taxonomy: Taxonomy =
            read_json(&blocks_dir.join("_taxonomy.json")).unwrap_or_default();
        let topics: Vec<TopicEntry> = match fs::read_to_string(data_dir.join("discovery/topics.json")) {
            Ok(txt) => serde_json::from_str(&txt).unwrap_or_else(|e| { eprintln!("topics.json parse err: {e}"); vec![] }),
            Err(e) => { eprintln!("topics.json read err: {e}"); vec![] }
        };
        let observances: Vec<ObservanceEntry> =
            read_json::<ObservancesFile>(&data_dir.join("calendar/observances.json"))
                .map(|f| f.entries)
                .unwrap_or_default();
        let leadership_guide: LeadershipGuide =
            read_json(&data_dir.join("leadership/guide.json")).unwrap_or_default();
        let leadership_practice: Value =
            read_json(&data_dir.join("leadership/practice.json")).unwrap_or(Value::Null);
        let leadership_source: Value =
            read_json(&data_dir.join("leadership/source.json")).unwrap_or(Value::Null);

        let mut trainings = HashMap::new();
        for slug in [
            "cultural-humility",
            "psychological-safety",
            "assertive-communication",
        ] {
            if let Some(val) = read_json::<Value>(&data_dir.join(format!("trainings/{slug}.json")))
            {
                trainings.insert(slug.to_string(), val);
            }
        }

        let work_packets: Vec<WorkPacketDef> =
            read_json(&data_dir.join("consultative/work-packets.json")).unwrap_or_default();
        let living_program: LivingProgramData =
            read_json(&data_dir.join("consultative/living-program.json")).unwrap_or_default();
        let hcbs_core: Value =
            read_json(&data_dir.join("hcbs-tools/hcbs-core.json")).unwrap_or(Value::Null);
        let manual_companion: Value =
            read_json(&data_dir.join("manual-companion/catalog.json")).unwrap_or(Value::Null);
        let workplace_resources: Vec<WorkplaceResource> =
            read_json(&data_dir.join("workplace/topic-resources.json")).unwrap_or_default();

        Self {
            unit,
            data_dir,
            resources,
            resource_index,
            taxonomy,
            topics,
            observances,
            leadership_guide,
            leadership_practice,
            leadership_source,
            trainings,
            work_packets,
            living_program,
            hcbs_core,
            manual_companion,
            workplace_resources,
            feedback_counts: RwLock::new(HashMap::new()),
            http_client: reqwest::Client::new(),
        }
    }

    pub fn get_resource(&self, slug: &str) -> Option<&ResourceItem> {
        self.resource_index.get(slug).map(|&i| &self.resources[i])
    }

    pub fn get_style(&self, slug: &str) -> Option<&LeadershipStyle> {
        self.leadership_guide.styles.iter().find(|s| s.slug == slug)
    }

    pub fn load_depth_reading(&self, slug: &str) -> Option<Value> {
        let safe: String = slug
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
            .collect();
        if safe.is_empty() {
            return None;
        }
        let exact = self.data_dir.join(format!("depth/{safe}.json"));
        if exact.exists() {
            return read_json(&exact);
        }
        // Also check prefix match for split depth files
        let depth_dir = self.data_dir.join("depth");
        if let Ok(entries) = fs::read_dir(depth_dir) {
            for entry in entries.flatten() {
                if let Some(name) = entry.file_name().to_str() {
                    if name.starts_with(&format!("{safe}--")) && name.ends_with(".json") {
                        return read_json(&entry.path());
                    }
                }
            }
        }
        None
    }

    pub fn search_resources(
        &self,
        query: &str,
        level: Option<&str>,
        kind: Option<&str>,
        topic: Option<&str>,
        family: Option<&str>,
        collection: Option<&str>,
        limit: usize,
    ) -> Vec<&ResourceItem> {
        let terms: Vec<String> = query
            .to_lowercase()
            .split_whitespace()
            .filter(|t| t.len() >= 2)
            .map(|t| t.to_string())
            .collect();

        let mut scored: Vec<(i32, &ResourceItem)> = self
            .resources
            .iter()
            .filter(|r| {
                if let Some(l) = level {
                    if !l.is_empty() && !r.level.eq_ignore_ascii_case(l) {
                        return false;
                    }
                }
                if let Some(k) = kind {
                    if !k.is_empty() && !r.kind.eq_ignore_ascii_case(k) {
                        return false;
                    }
                }
                if let Some(t) = topic {
                    if !t.is_empty() && !r.topic.eq_ignore_ascii_case(t) {
                        return false;
                    }
                }
                if let Some(f) = family {
                    if !f.is_empty()
                        && !r.all_job_families
                        && !r.job_families.iter().any(|jf| jf.eq_ignore_ascii_case(f))
                    {
                        return false;
                    }
                }
                if let Some(c) = collection {
                    if c == "minnesota-communities" {
                        let is_comm = r.block_id.contains("community")
                            || r.block_id.contains("culture-profiles")
                            || r.topic.contains("communit")
                            || r.topic.contains("cultural");
                        if !is_comm {
                            return false;
                        }
                    } else if !c.is_empty() && !r.block_id.contains(c) {
                        return false;
                    }
                }
                true
            })
            .filter_map(|r| {
                if terms.is_empty() {
                    return Some((1, r));
                }
                let mut score = 0i32;
                let title_l = r.title.to_lowercase();
                for t in &terms {
                    if title_l.contains(t) {
                        score += 10;
                    } else if r.search_blob.contains(t) {
                        score += 3;
                    }
                }
                if score > 0 {
                    Some((score, r))
                } else {
                    None
                }
            })
            .collect();

        scored.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.title.cmp(&b.1.title)));
        scored.into_iter().take(limit).map(|(_, r)| r).collect()
    }
}
