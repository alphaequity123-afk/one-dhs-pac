import "server-only";
import { getPublishedResource } from "../kb/resources";
export async function practiceCards<T extends {id:string;title:string;purpose:string}>(items: readonly T[], slug:(item:T)=>string, body:(item:T)=>string) {
  try {
    const records = await Promise.all(items.map(async item => ({ item, resource: await getPublishedResource(slug(item)) })));
    return { unavailable:false, cards:records.flatMap(({item,resource}) => resource ? [{item,resource,unchanged:resource.title===item.title && resource.summary===item.purpose && resource.body===body(item)}] : []) };
  } catch { return {unavailable:true,cards:[]}; }
}
