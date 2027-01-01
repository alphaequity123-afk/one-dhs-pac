import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { render } from "../lib/essentials/render";

const js = readFileSync("public/pac-files.js","utf8");
function compact(view: string, path: string, hrefs: string[]) {
  const items: Marker[] = [];
  class Marker {
    dataset = {};
    children: Marker[] = [];
    attrs: Record<string,string> = {};
    href = "";
    textContent = "";
    id = "";
    style = { setProperty() {} };
    append(...items: Marker[]) { this.children.push(...items); }
    setAttribute(name: string, value: string) { this.attrs[name] = value; }
    addEventListener(event: string, handler: () => void) { if (event === "toggle") handler(); }
    matches() { return true; }
    querySelector() { return this.children.at(-1); }
    getBoundingClientRect() { return {right:400,top:80,bottom:116}; }
  }
  const links = hrefs.map((href,i) => ({
    href, textContent: "Example " + i, querySelector() { return null; },
    closest() { return {querySelector:()=>null, append:(item:Marker)=>items.push(item)}; },
  }));
  const main = {closest:()=>true, querySelectorAll:()=>links};
  const document = {body:{dataset:{view}}, head:new Marker(), querySelector:(s:string)=>s==="main"?main:null, createElement:()=>new Marker()};
  const window: Record<string,unknown> = { addEventListener() {} };
  window.top = window;
  runInNewContext(js,{ window, document, URL, location:new URL(path,"https://example.org"), innerWidth:720, innerHeight:800 });
  return items;
}
it("keeps the landing page clear and reserves the wide grid column for content",()=>{
  expect(render("home")).toContain('class="mn-grid"');
  expect(compact("home","/",["/learn"])).toHaveLength(0);
  expect(readFileSync("public/essentials/mmb.css","utf8")).toMatch(/\.mn-grid > main\s*\{\s*grid-column:\s*2/);
});
it("attaches a labelled icon and four exports to each public item, excluding notes and search terms",()=>{
  const items=compact("learn","/learn",["/r/access","/learn/clas?lesson=1&q=private&notes=test","/ask","https://outside.example.org/"]);
  expect(items).toHaveLength(2);
  const menus=items.map((item,i)=>{
    const [button,menu]=item.children;
    expect(button.attrs["aria-label"]).toBe("Download Example "+i);
    expect(button.attrs.popovertarget).toBe(menu.id);
    expect(menu.children[4].textContent).toBe("Copy link");
    return menu.children.slice(0,4).map(link=>link.href);
  });
  const formats=["docx","xlsx","pptx","pdf"];
  expect(menus[0]).toEqual(formats.map(f=>"/api/downloads/r/access?format="+f));
  expect(menus[1]).toEqual(formats.map(f=>"/api/downloads/page?path=%2Flearn%2Fclas%3Flesson%3D1&format="+f));
  for(const source of [js,readFileSync("components/resource-downloads.tsx","utf8")]){
    expect(source).not.toMatch(/mailto:|email link/i);
    expect(source).toContain("pac-file-trigger");
  }
});
