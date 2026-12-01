use std::env;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnitId {
    Dhs,
    Dsd,
}

#[derive(Debug, Clone)]
pub struct UnitConfig {
    pub id: UnitId,
    pub id_str: &'static str,
    pub short: &'static str,
    pub name: &'static str,
    pub organization: &'static str,
    pub calendar: &'static str,
    pub description: &'static str,
}

impl UnitConfig {
    pub fn from_env() -> Self {
        let raw = env::var("PAC_UNIT")
            .or_else(|_| env::var("UNIT"))
            .unwrap_or_else(|_| "dhs".to_string());
        if raw.trim().eq_ignore_ascii_case("dsd") {
            Self::dsd()
        } else {
            Self::dhs()
        }
    }

    pub fn dhs() -> Self {
        Self {
            id: UnitId::Dhs,
            id_str: "dhs",
            short: "One DHS",
            name: "One DHS People, Access and Culture",
            organization: "the Minnesota Department of Human Services",
            calendar: "DHS Culture Calendar",
            description: "Learning, guidance and practical tools to support equity in the work of the Minnesota Department of Human Services.",
        }
    }

    pub fn dsd() -> Self {
        Self {
            id: UnitId::Dsd,
            id_str: "dsd",
            short: "One DSD",
            name: "One DSD People, Access and Culture",
            organization: "the Disability Services Division of the Minnesota Department of Human Services",
            calendar: "Culture Calendar",
            description: "Learning, guidance and tools for equity in the work and workplace of the Disability Services Division.",
        }
    }

    pub fn nav_items(&self) -> Vec<(&'static str, &'static str)> {
        let mut items = vec![
            ("Home", "/"),
            ("Your work", "/work"),
            ("Practice tracks", "/practice-tracks"),
            (
                if self.id == UnitId::Dsd { "Begin with equity" } else { "Across DHS" },
                if self.id == UnitId::Dsd { "/start" } else { "/areas" },
            ),
            ("Learn", "/learn"),
            ("Workplace", "/one-dsd/workplace"),
            ("Leadership", "/learn/leadership"),
            ("Library", "/library"),
            ("Topics A\u{2013}Z", "/topics"),
            (
                "Communities",
                if self.id == UnitId::Dsd {
                    "/minnesota-communities"
                } else {
                    "/library?collection=minnesota-communities"
                },
            ),
        ];
        // Keep exact order matching live header
        let _ = &mut items;
        items
    }

    pub fn footer_explore(&self) -> Vec<(&'static str, &'static str)> {
        match self.id {
            UnitId::Dhs => vec![
                ("/learn", "Learn"),
                ("/one-dsd/workplace", "One DSD Workplace"),
                ("/learn/leadership", "Leadership"),
                ("/areas", "Across DHS"),
                ("/library", "Library"),
                ("/topics", "Topics A\u{2013}Z"),
                ("/glossary", "Glossary"),
                ("/library?collection=minnesota-communities", "Communities"),
                ("/calendar", "Culture Calendar"),
            ],
            UnitId::Dsd => vec![
                ("/learn", "Learn"),
                ("/one-dsd/workplace", "One DSD Workplace"),
                ("/learn/leadership", "Leadership"),
                ("/library", "Library"),
                ("/topics", "Topics A\u{2013}Z"),
                ("/glossary", "Glossary"),
                ("/minnesota-communities", "Communities"),
                ("/calendar", "Culture Calendar"),
                ("/audio-library", "Audio library"),
            ],
        }
    }

    pub fn footer_help(&self) -> Vec<(&'static str, &'static str)> {
        match self.id {
            UnitId::Dhs => vec![
                ("/work-packets", "Work packets"),
                ("/work", "Your work"),
                ("/ask", "Ask a question"),
                ("/user-guide", "How to use this site"),
            ],
            UnitId::Dsd => vec![
                ("/work-packets", "Work packets"),
                ("/start", "Begin with equity"),
                ("/user-guide", "How to use this site"),
                ("/support", "Support"),
                ("/about", "About"),
                ("/program-foundation", "Program charter"),
                ("/site-map", "Site map"),
            ],
        }
    }
}
