/**
 * The photograph of each role's own setting at work, by the role's id (all-staff, admin-support and so on): the same in
 * every course that has a part for each role, so a role's examples always show that role's work (program owner,
 * 2026-12-23: a picture matches its slide's people and topic). The role photographs planned for this were never made,
 * so each role uses the nearest workplace photograph the Toolkit already has (program owner, 2026-12-25). They are in
 * photos.mjs.
 */
export const ROLE_PICTURES = {
  "all-staff": "14b", "admin-support": "front desk", "data-research": "05", "eligibility-public": "13b",
  "enterprise-services": "copier", executive: "three talk", "finance-contracts": "figures", "licensing-integrity": "folder",
  managers: "calendar", "policy-program": "two pages", supervisors: "listening",
};

/** Each training's own photograph for the start of each of its parts, in order. */
export const PART_PICTURES = {
  "psychological-safety": ["ps-question", "ps-disagree", "ps-checkin", "ps-receive", "ps-repair", "ps-habits"],
  "assertive-communication": ["ac-skill", "ac-styles", "ac-lens", "ac-boundary", "ac-check", "ac-repair"],
};
