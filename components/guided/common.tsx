import { resourceGroups, type Resource } from "@/lib/guided/catalog";
export function Mark({name}:{name:string}){
  return <svg viewBox="0 0 32 32" width="36" height="36" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
    {name==="Learn"? <><path d="M16 8Q10 4 3 6v19q7-2 13 2 6-4 13-2V6q-7-2-13 2v19"/><path d="M7 11q3-.6 5 1m8 0q2-1.6 5-1M7 16q3-.6 5 1m8 0q2-1.6 5-1"/></>:
    name==="Plan"?<><rect x="5" y="5" width="22" height="24" rx="3"/><rect x="11" y="2" width="10" height="6" rx="2" fill="white"/><path d="m9 14 2 2 3-4m3 2h6M9 22l2 2 3-4m3 2h6"/></>:
    <><path d="M26 17v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h11"/><path d="m12 16 13-13 4 4-13 13-6 2zM22 6l4 4"/></>}
  </svg>;
}
export function Resources({items}:{items:Resource[]}){
  return <div className="gd-links">{items.map(([text,url])=><a key={url} href={url}>{text}</a>)}</div>
}
export function Directory(){
  return <details className="gd-more theme-plain">
    <summary>Explore all resources</summary>
    <div className="gd-directory">{Object.entries(resourceGroups).map(([group,items])=><section key={group}>
      <h3>{group}</h3><Resources items={items}/>
    </section>)}</div>
  </details>
}
