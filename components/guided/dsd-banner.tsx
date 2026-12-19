import type { ReactNode } from "react";

type BannerProps = {title:string; intro:string; image:string; home?:boolean; children?:ReactNode};
export function DsdBanner({title,intro,image,home,children}:BannerProps){
  return <div className={"dsd-banner"+(home?" dsd-lead-photo":"")}>
    <div className="gd-wrap dsd-banner-inner">
      <div className="dsd-intro">
        <div className="dsd-overline">{home?"One DSD":<a href="/">One DSD home</a>}</div>
        <h1>{title}</h1>
        <p>{intro}</p>
        {children && <div className="dsd-actions">{children}</div>}
      </div>
      <div className="dsd-picture">
        <img src={"/essentials/"+image+".avif"} srcSet={"/essentials/"+image+".avif 888w, /essentials/"+image+"-1776.avif 1776w"}
          sizes="(max-width: 48rem) 100vw, 56vw" fetchPriority="high" width="888" height="592"
          alt={home?"Nine colleagues gathered around a table.":""}/>
      </div>
    </div>
  </div>;
}
