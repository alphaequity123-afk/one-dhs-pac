"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentOwner, endOwnerSession, passwordMatches, startOwnerSession } from "@/lib/auth";
import { changeStatus, editResource } from "@/lib/kb/resources";

async function requireOwner(): Promise<string> {
  const owner = await currentOwner();
  if (!owner) redirect("/manage/login");
  return owner;
}

export async function signIn(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (!name || !passwordMatches(String(formData.get("password") ?? ""))) redirect("/manage/login?error=1");
  await startOwnerSession(name);
  redirect("/manage");
}

export async function signOut() {
  await endOwnerSession();
  redirect("/");
}

export async function setStatus(formData: FormData) {
  const owner = await requireOwner();
  const id = String(formData.get("id"));
  const action = String(formData.get("action")) as "publish" | "unpublish" | "archive" | "restore";
  let message = "";
  try {
    const { changed } = await changeStatus(id, action, owner, String(formData.get("note") ?? "") || undefined);
    message = `done=${action}&changed=${changed}`;
  } catch (error) {
    message = `error=${encodeURIComponent(error instanceof Error ? error.message : "The change could not be made.")}`;
  }
  revalidatePath("/", "layout");
  redirect(`/manage/${id}?${message}`);
}

export async function saveEdit(formData: FormData) {
  const owner = await requireOwner();
  const id = String(formData.get("id"));
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  let message = "";
  try {
    if (!text("title")) throw new Error("Enter a title before saving your changes.");
    const result = await editResource(id, {
      title: text("title").slice(0, 300), summary: text("summary").slice(0, 2000), body: text("body"),
      tier: text("tier") || null, outcome_area_id: text("outcome") || null, source_url: text("source_url") || null,
    }, owner, text("note") || undefined);
    message = `done=${result.embeddingPending ? "edit-pending" : "edit"}&passages=${result.passages}`;
  } catch (error) {
    message = `error=${encodeURIComponent(error instanceof Error ? error.message : "The edit could not be saved.")}`;
  }
  revalidatePath("/", "layout");
  redirect(`/manage/${id}?${message}`);
}
