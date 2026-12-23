/**
 * The photograph of each role's own setting at work, by the role's id (all-staff, admin-support and so on): the same in
 * every course that has a part for each role, so a role's examples always show that role's work (program owner,
 * 2026-12-23: a picture matches its slide's people and topic). The photographs are in community-photos.mjs.
 */
export const ROLE_PICTURES = {
  "all-staff": "ro-allstaff", "admin-support": "ro-admin", "data-research": "ro-data", "eligibility-public": "ro-eligible",
  "enterprise-services": "ro-enterprise", executive: "ro-exec", "finance-contracts": "ro-finance", "licensing-integrity": "ro-licensing",
  managers: "ro-manager", "policy-program": "ro-policy", supervisors: "ro-supervisor",
};

/** Each training's own photograph for the start of each of its parts, in order. */
export const PART_PICTURES = {
  "psychological-safety": ["ps-question", "ps-disagree", "ps-checkin", "ps-receive", "ps-repair", "ps-habits"],
  "assertive-communication": ["ac-skill", "ac-styles", "ac-lens", "ac-boundary", "ac-check", "ac-repair"],
};
