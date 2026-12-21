"use client";

import styles from "@/app/community-outreach/hub.module.css";

/** Opens the browser's print dialog, where people can print or save the page as a PDF. */
export function PrintPageButton({ label = "Print or save this page" }: { label?: string }) {
  return <button type="button" className={styles.secondary} onClick={() => window.print()}>{label}</button>;
}
