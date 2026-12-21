import Link from "next/link";
import { fitForGoal, whereThisFits, type Fit, type FitGoal, type FitPlace } from "@/lib/program/where-this-fits";
import styles from "./where-this-fits.module.css";

/**
 * One quiet line after a piece of work: what it connects to, and a link to the goal it serves. The words are fixed
 * (lib/program/where-this-fits.ts), the same for everyone, and nothing about the visit is kept.
 */
export function WhereThisFits({ place, goal, className }: { place?: FitPlace; goal?: FitGoal; className?: string }) {
  const fit: Fit | undefined = place ? whereThisFits(place) : goal ? fitForGoal(goal) : undefined;
  if (!fit) return null;
  return <p className={[styles.fit, className].filter(Boolean).join(" ")} data-where-this-fits={fit.goal}>
    <span className={styles.label}>Where this fits</span>{" "}
    {fit.sentence}
    {fit.href && fit.title ? <>{" "}<Link href={fit.href}>How this connects to {fit.title}</Link></> : null}
  </p>;
}
