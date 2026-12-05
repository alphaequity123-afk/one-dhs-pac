"use server";
import { currentOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
async function owner() { const actor=await currentOwner(); if(!actor) redirect("/manage/login"); return actor; }
function finish(message:string):never { revalidatePath("/manage/inside-dsd"); revalidatePath("/one-dsd/amplify/inside-dsd"); redirect(`/manage/inside-dsd?message=${encodeURIComponent(message)}`); }
export async function updateIdea(form:FormData) {
  await owner(); const id=String(form.get("id")??""); const status=String(form.get("status")??"");
  if(!/^\d{1,15}$/.test(id) || !["new","reviewed","in_progress","closed"].includes(status)) finish("Choose a valid review status.");
  await sql()`update inside_dsd_ideas set status=${status},reviewed_at=now() where id=${id}::bigint`;
  finish("The review status was saved. The idea remains private.");
}
export async function publishUpdate(form:FormData) {
  const actor=await owner(); const title=String(form.get("title")??"").trim(), summary=String(form.get("summary")??"").trim();
  if(title.length<3||title.length>120||summary.length<10||summary.length>2000) finish("Enter a title and an update within the stated limits.");
  await sql()`insert into inside_dsd_updates (title,summary,published_by) values (${title},${summary},${actor})`;
  finish("Your update was published to You said, we heard.");
}
export async function removeUpdate(form:FormData) {
  await owner(); const id=String(form.get("id")??""); if(!/^\d{1,15}$/.test(id)) finish("Choose a valid update.");
  await sql()`delete from inside_dsd_updates where id=${id}::bigint`; finish("The update was removed from the public page.");
}

export async function deleteIdea(form:FormData) {
  await owner(); const id=String(form.get("id")??""); if(!/^\d{1,15}$/.test(id)) finish("Choose a valid idea.");
  await sql()`delete from inside_dsd_ideas where id=${id}::bigint`; finish("The idea was deleted from the review inbox.");
}
