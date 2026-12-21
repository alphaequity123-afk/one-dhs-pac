import { ResourceDownloads } from "@/components/resource-downloads";
import styles from "@/app/community-outreach/hub.module.css";

/** "Download or share this page": Word, Excel, PowerPoint and PDF copies of the page, made from what it shows. */
export function PageDownloads({ path, title, noun }: { path: string; title: string; noun: string }) {
  return <details className={`${styles.more} ${styles.noPrint}`}>
    <summary>Download or share this page</summary>
    <ResourceDownloads slug={path.replace(/^\//, "").replace(/\//g, "-")} title={title} noun={noun} download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />
  </details>;
}
