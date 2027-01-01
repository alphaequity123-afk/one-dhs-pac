import {it,expect} from 'vitest'
import {sections} from '@/lib/essentials/featured'
import {siteMapGroups} from '@/lib/site-map'
import {goalMap} from '@/lib/program/goal-map'
it('includes all entry points in the goal map',()=>{
for(let u of ['dsd','dhs'] as const){
let missing=[...new Set([...sections(u).flatMap(x=>x.picks.map(y=>y.href)),...siteMapGroups(u).flatMap(g=>g.links.map(x=>x[1]))].filter(h=>!goalMap.routes.some(r=>r.path===h||r.path===h.split(/[?#]/)[0])))]
console.log('MISSING',u,missing.join(' '))
expect.soft(missing).toEqual([])
}
})