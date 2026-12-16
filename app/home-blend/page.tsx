import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { currentUnit } from "@/lib/unit";
import { DsdHome } from "../dsd-home";
import "./home-blend.css";

// A review-only mock-up of Home in the blended design (owner, 2026-12-15: "show me what that looks like
// first"). Home itself is unchanged; this page is kept out of search and navigation.
export const metadata: Metadata = { title: "Home in the blended design (review)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function HomeBlendPreview() {
  if (currentUnit().id !== "dsd") notFound();
  return <div className="home-blend">
    <p className="home-blend-note" role="note">Review mock-up: Home in the blended design. The real Home page has not changed.</p>
    <DsdHome />
  </div>;
}
