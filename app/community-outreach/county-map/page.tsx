import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import CountyMap from "@/components/community-outreach/county-map";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { StatewideServicesChart } from "@/components/community-outreach/statewide-services-chart";
import styles from "../hub.module.css";

export const metadata: Metadata = {
  title: "Minnesota county map",
  description: "Compare each Minnesota county's population with the people receiving home and community-based services, and earned income, by race and ethnicity.",
};

/**
 * The county map, moved from the original One DSD app on 2026-12-21. Static: the map reads ?group= and ?measure= in the
 * browser. Keyboard: Tab reaches the map, the arrow keys move between counties and Enter shows details; the Table tab
 * holds every figure as a sortable table.
 */
export default function CountyMapPage() {
  return <div className={styles.page}>
    <p className={styles.kicker}><Link href="/community-outreach">Community Outreach and Engagement</Link></p>
    <h1 className={styles.title}>Minnesota county map</h1>
    <p className={styles.lede}>Compare each county&apos;s population with the people receiving home and community-based services, by race and ethnicity. A difference is a question to look into, not an explanation.</p>
    <PageDownloads path="/community-outreach/county-map" title="Minnesota county map" noun="county figures" />
    <StatewideServicesChart />
    <CountyMap initialGroup="black" initialMeasure="comparison" fromAddress />
    <p className={styles.section}><Link href="/community-outreach/county-agencies">Find the county agency that serves people in each county</Link> · <Link href="/minnesota-communities">Minnesota Communities</Link> · <Link href="/community-outreach/plan">Plan an engagement</Link></p>
  </div>;
}
