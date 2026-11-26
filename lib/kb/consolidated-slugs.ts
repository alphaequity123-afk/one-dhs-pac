import manifest from '../../data/editorial/noise-consolidations.json';
const aliases=new Map(manifest.groups.flatMap(group=>group.members.filter(member=>member.slug!==group.canonicalSlug).map(member=>[member.slug,group.canonicalSlug] as const)));
/** Applied only when the requested record is not published; an owner restoration takes precedence. */
export const consolidatedSlug=(slug:string):string|undefined=>aliases.get(slug);
