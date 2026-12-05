import "server-only";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "pac_owner";
const MAX_AGE = 60 * 60 * 12;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters) to use owner controls.");
  return s;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function ownerControlsConfigured(): boolean {
  return Boolean(process.env.OWNER_PASSWORD && process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16);
}

export function passwordMatches(candidate: string): boolean {
  if (!ownerControlsConfigured()) return false;
  const expected = process.env.OWNER_PASSWORD ?? "";
  const a = Buffer.from(sign(candidate)), b = Buffer.from(sign(expected));
  return expected.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export async function startOwnerSession(name: string) {
  const expires = Date.now() + MAX_AGE * 1000;
  const value = `${Buffer.from(name, "utf8").toString("base64url")}.${expires}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: MAX_AGE, path: "/" });
}

export async function endOwnerSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in owner's name, or undefined. */
export async function currentOwner(): Promise<string | undefined> {
  if (!ownerControlsConfigured()) return undefined;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return undefined;
  const at = raw.lastIndexOf(".");
  const value = raw.slice(0, at), signature = raw.slice(at + 1);
  const expected = sign(value);
  if (!/^[a-f0-9]{64}$/.test(signature) || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return undefined;
  const [name, expires] = value.split(".");
  if (!name || !/^\d+$/.test(expires ?? "") || !Number.isSafeInteger(Number(expires)) || Number(expires) <= Date.now()) return undefined;
  return Buffer.from(name, "base64url").toString("utf8");
}
