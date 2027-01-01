import { ResourceDownloads } from "@/components/resource-downloads";
import styles from "@/app/community-outreach/hub.module.css";

/** Word, Excel, PowerPoint and PDF copies of the page, made from what it shows. */
export function PageDownloads({ path, title, noun }: { path: string; title: string; noun: string }) {
  return <div className={styles.noPrint}>
    <ResourceDownloads slug={path.replace(/^\//, "").replace(/\//g, "-")} title={title} noun={noun} download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />
  </div>;
}
