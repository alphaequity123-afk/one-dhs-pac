-- Audience labels describe discovery relevance, not access restrictions or individual traits.
create or replace function catalog_audience_tags(resource uuid, declared text[]) returns text[] language sql stable as $$
 select coalesce(array_agg(distinct label order by label),array['all-staff']) from (
 select unnest(case
 when a in ('All staff','Teams') then array['all-staff']
 when a='Leaders and managers' then array['executive','managers','supervisors']
 when a='Supervisors and managers' then array['supervisors','managers']
 when a in ('Executives','Executive leadership') then array['executive']
 when a in ('Managers','Managers and directors') then array['managers']
 when a='Supervisors' then array['supervisors']
 when a='Policy and program professionals' then array['policy-program']
 when a='Licensing, investigations and program integrity' then array['licensing-integrity']
 when a='Eligibility and direct public service' then array['eligibility-public']
 when a='Data, research and evaluation' then array['data-research']
 when a='Finance, contracts and grants' then array['finance-contracts']
 when a='Enterprise professional services' then array['enterprise-services']
 when a='Administrative and technical support' then array['admin-support']
 when a='Technology partners' then array['technology-partners']
 else array['all-staff'] end) as label from unnest(declared) a
 union select j.job_family_id from resource_job_families j where j.resource_id=resource and j.written_for and coalesce(cardinality(declared),0)=0
 ) normalized
$$;
-- Group imported document-page excerpts under their source; retain every URL, body and passage.
with changed as (
 update resources child set parent_id=parent.id,position=substring(child.slug from '-pdf-page-([0-9]+)$')::int
 from resources parent where child.parent_id is null and child.slug ~ '-pdf-page-[0-9]+$'
 and parent.slug=regexp_replace(child.slug,'-pdf-page-[0-9]+$','') and parent.parent_id is null
 and child.collection_id=parent.collection_id and child.kind=parent.kind
 returning child.id
) insert into resource_events(resource_id,action,actor,note)
 select id,'edited','owner-resource-audit:2026-11-26','Grouped PDF page excerpt under canonical source document; preserved text, URL and passages.' from changed;

-- Classification follows maintained catalog structure and explicit Workplace curation.
-- It is discovery metadata, not an assessment of a source's truth or legal authority.
create or replace view resource_catalog_classification as
with curated(slug,home) as (values
('dc-l55-inclusive-onboarding-for-new-employees','leadership'),
('dc-l56-retaining-employees-from-underrepresented-groups','leadership'),
('dc-t1-what-makes-a-dsd-team-inclusive','workplace'),
('dc-t10-connecting-team-culture-to-the-people-dsd-serves','workplace'),
('dc-t100-keeping-culture-strong-through-turnover-and-chan','leadership'),
('dc-t11-building-trust-on-a-team','workplace'),
('dc-t12-psychological-safety-for-team-members','workplace'),
('dc-t13-creating-psychological-safety-as-a-leader','leadership'),
('dc-t14-welcoming-new-team-members','workplace'),
('dc-t15-including-quieter-voices','workplace'),
('dc-t16-belonging-for-employees-with-disabilities','workplace'),
('dc-t17-belonging-across-race-culture-and-language','workplace'),
('dc-t18-being-the-only-one-on-a-team','workplace'),
('dc-t19-rebuilding-trust-after-a-setback','workplace'),
('dc-t2-culture-is-what-we-do-every-day','workplace'),
('dc-t20-trust-during-uncertainty-and-change','leadership'),
('dc-t21-how-teams-form-and-grow','workplace'),
('dc-t22-launching-a-new-team-or-workgroup','leadership'),
('dc-t23-writing-a-team-agreement','workplace'),
('dc-t24-clarifying-roles-and-responsibilities','workplace'),
('dc-t25-fair-distribution-of-work','leadership'),
('dc-t26-recognizing-hidden-and-invisible-work','workplace'),
('dc-t27-strengths-based-teams','workplace'),
('dc-t28-inclusive-goal-setting','leadership'),
('dc-t29-team-charters-for-cross-unit-projects','leadership'),
('dc-t3-belonging-at-work-what-it-is-and-why-it-matters','workplace'),
('dc-t30-closing-out-a-project-well','workplace'),
('dc-t31-communication-styles-at-work','workplace'),
('dc-t32-listening-to-understand','workplace'),
('dc-t33-cultural-differences-in-team-communication','workplace'),
('dc-t34-clear-and-kind-written-communication','workplace'),
('dc-t35-tone-in-digital-messages','workplace'),
('dc-t36-communicating-with-colleagues-who-use-english-as','workplace'),
('dc-t37-accessible-team-communication','workplace'),
('dc-t38-checking-assumptions-before-you-react','workplace'),
('dc-t39-sharing-difficult-news-with-a-team','leadership'),
('dc-t4-respectful-workplace-policy-in-team-life','workplace'),
('dc-t40-asking-for-and-offering-help','workplace'),
('dc-t41-planning-inclusive-meetings','workplace'),
('dc-t42-facilitating-meetings-where-everyone-contributes','workplace'),
('dc-t43-accessible-meetings-for-all-abilities','workplace'),
('dc-t44-rotating-meeting-roles','workplace'),
('dc-t45-making-decisions-together','leadership'),
('dc-t46-being-clear-about-how-a-decision-will-be-made','leadership'),
('dc-t47-disagreeing-well-in-meetings','workplace'),
('dc-t48-avoiding-groupthink','leadership'),
('dc-t49-following-up-so-meetings-lead-to-action','workplace'),
('dc-t5-naming-your-team-s-unwritten-rules','workplace'),
('dc-t50-fewer-better-meetings','workplace'),
('dc-t51-working-well-on-a-hybrid-team','workplace'),
('dc-t52-telework-at-the-state-of-minnesota','workplace'),
('dc-t53-leading-hybrid-teams-fairly','leadership'),
('dc-t54-hybrid-meeting-practices','workplace'),
('dc-t55-building-connection-on-a-hybrid-team','workplace'),
('dc-t56-team-norms-for-chat-email-and-response-times','workplace'),
('dc-t57-onboarding-new-employees-on-hybrid-teams','leadership'),
('dc-t58-visibility-and-fairness-in-hybrid-work','leadership'),
('dc-t59-accessibility-in-microsoft-teams','workplace'),
('dc-t6-team-values-that-guide-real-decisions','workplace'),
('dc-t60-respecting-boundaries-and-time','workplace'),
('dc-t61-healthy-conflict-on-teams','workplace'),
('dc-t62-early-conversations-before-conflict-grows','workplace'),
('dc-t63-peer-to-peer-feedback','workplace'),
('dc-t64-feedback-across-power-differences','workplace'),
('dc-t65-separating-intent-and-impact','workplace'),
('dc-t66-supporting-a-team-after-a-harmful-incident','leadership'),
('dc-t67-team-repair-conversations','leadership'),
('dc-t68-when-to-seek-outside-help','workplace'),
('dc-t69-conflict-between-teams-and-units','leadership'),
('dc-t7-everyone-shapes-culture-not-just-leaders','workplace'),
('dc-t70-gossip-cliques-and-exclusion','workplace'),
('dc-t71-how-dsd-is-organized-and-how-the-work-connects','workplace'),
('dc-t72-dsd-within-adsa','workplace'),
('dc-t73-breaking-down-silos','workplace'),
('dc-t74-shared-ownership-of-cross-unit-work','leadership'),
('dc-t75-handoffs-that-work','workplace'),
('dc-t76-cross-unit-communication-habits','workplace'),
('dc-t77-coordinating-policy-changes-across-units','leadership'),
('dc-t78-communities-of-practice-at-dsd','workplace'),
('dc-t79-working-with-shared-services','workplace'),
('dc-t8-leaders-as-culture-carriers','leadership'),
('dc-t80-resolving-cross-unit-priority-conflicts','leadership'),
('dc-t81-interagency-collaboration-basics','communities-partnerships'),
('dc-t82-the-olmstead-plan-as-cross-agency-work','communities-partnerships'),
('dc-t83-partnering-with-counties-and-lead-agencies','communities-partnerships'),
('dc-t85-working-with-providers-as-partners','communities-partnerships'),
('dc-t86-co-designing-with-people-with-disabilities-and-f','communities-partnerships'),
('dc-t87-collaborating-with-community-organizations','communities-partnerships'),
('dc-t88-managing-power-differences-in-partnerships','leadership'),
('dc-t89-joint-workgroups-and-task-forces','communities-partnerships'),
('dc-t9-assessing-your-team-s-culture','leadership'),
('dc-t90-keeping-partners-informed-and-closing-the-loop','communities-partnerships'),
('dc-t91-recognition-that-is-fair-and-meaningful','workplace'),
('dc-t92-celebrating-cultural-and-heritage-observances-re','workplace'),
('dc-t93-employee-resource-groups-at-the-state-of-minneso','workplace'),
('dc-t94-mentoring-and-peer-learning','workplace'),
('dc-t95-career-growth-conversations','leadership'),
('dc-t96-team-wellbeing-and-sustainable-workloads','workplace'),
('dc-t97-supporting-each-other-through-hard-work','workplace'),
('dc-t98-using-engagement-survey-results-with-your-team','leadership'),
('dc-t99-measuring-team-culture-over-time','leadership'),
('employee-life-cycle-as-a-system','workplace'),
('employee-viewpoint-and-wellbeing-surveys','workplace'),
('fair-recruitment-and-selection-through-relevant-evidence','workplace'),
('gc-respectful-workplace','workplace'),
('inclusive-hiring-lifecycle-eight-stages-from-role-design-to-outcomes','workplace'),
('onboarding-and-first-90-days','workplace'),
('stay-and-exit-interviews','workplace'),
('stay-conversations-learning-why-people-stay-before-they-leave','workplace'),
('workforce-equity-and-culture-of-safety','workplace')
), classified as (
 select r.id as resource_id, r.slug as canonical_slug,
 coalesce(c.home, case
 when r.collection_id in ('community-organizations','community-outreach','minnesota-communities','cultural-calendar') then 'communities-partnerships'
 when r.collection_id in ('leadership-learning','inclusive-leadership-practice','leading-others') or r.block_id like 'leader-%' or r.block_id in ('leadership-growth','leadership-research','supervisors') then 'leadership'
 when r.collection_id='disability-services-policies' or r.block_id in ('disability-services','disability-inclusion') then 'disability-access'
 when r.collection_id='program-foundation' then 'program-information'
 when r.collection_id in ('equity-data','equity-policy-and-framework','equity-director-toolkit') or r.block_id='program-integrity' then 'equity-practice'
 when r.block_id like 'team-%' or r.title ~* '(workplace|onboarding|employee|recruitment|retention|stay interviews|team agreement|workload|burnout)' then 'workplace'
 when r.competency_id in ('equity-analysis','getting-work-done') then 'equity-practice'
 when r.competency_id in ('digital-access','disability-inclusion','language-access') then 'disability-access'
 when r.competency_id in ('leading-organization','leading-others') then 'leadership'
 when r.competency_id in ('leading-outside','tribes-community') then 'communities-partnerships'
 else 'culture-communication' end) as primary_home,
 array(select distinct x from unnest(array[r.topic_id,r.competency_id] || array(select rc.competency_id from resource_competencies rc where rc.resource_id=r.id)) x where x is not null) as topic_tags,
 catalog_audience_tags(r.id,r.audience) as audience_tags,
 r.kind as resource_type,
 case when r.kind in ('job_aid','tool','checklist','question_bank') then 'use-a-tool'
 when r.kind in ('practice_note','public_practice') then 'practice-and-reflect'
 when r.kind in ('dsd_policy','external_reference','reading','community_organization','designated_provider','county_agency','system_connection','community_sources','cultural_calendar') then 'consult-a-reference'
 else 'learn-and-apply' end as purpose,
 case when r.kind='dsd_policy' then 'policy-summary-verify-original'
 when r.kind='reading' then 'reading-summary-verify-original'
 when r.kind in ('external_reference','community_sources') then 'external-reference-verify-source'
 else 'program-resource' end as provenance_type,
 case when c.slug is not null then 'explicit-topic-and-workplace-curation' else 'existing-collection-block-and-competency' end as classification_basis
 from resources r left join curated c on c.slug=r.slug where r.parent_id is null
) select * from classified;
