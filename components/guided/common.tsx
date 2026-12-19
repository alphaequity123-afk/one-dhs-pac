import { resourceGroups, type Resource } from "@/lib/guided/catalog";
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
