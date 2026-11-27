import workplaceReview from "../../data/editorial/workplace-editorial-revisions.json";
import manifest from '../../data/editorial/noise-consolidations.json';
const aliases=new Map(manifest.groups.flatMap(group=>group.members.filter(member=>('archiveCanonical' in group && group.archiveCanonical)||member.slug!==group.canonicalSlug).map(member=>[member.slug,('replacementSlug' in group && group.replacementSlug)||group.canonicalSlug] as const)));
for (const member of workplaceReview.transcriptGroup.members) {
  if (member.slug !== workplaceReview.transcriptGroup.canonicalSlug) aliases.set(member.slug, workplaceReview.transcriptGroup.canonicalSlug);
}
/** Applied only when the requested record is not published; an owner restoration takes precedence. */
export const consolidatedSlug=(slug:string):string|undefined=>aliases.get(slug);
