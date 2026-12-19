import { notFound } from "next/navigation";
import { unitId } from "@/lib/unit";
import "@/components/guided/guided.css";
import { BookingPractice } from "./booking-practice";

export const metadata = { title: "Can I keep my appointment?" };

export default async function AssessmentPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  if (unitId() !== "dsd") notFound();
  const { role } = await searchParams;
  return <BookingPractice initialLeader={role === "leader"} />;
}
