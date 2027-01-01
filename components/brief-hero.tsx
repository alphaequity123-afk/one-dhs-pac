import descriptions from "@/data/brief-photos.json";
import styles from "./brief-hero.module.css";

// The community brief owns its cover. The course inside the page has its own artwork.
export function BriefHero({ slug, title }: { slug: string; title: string }) {
  const id = slug.replace(/^community-/, "");
  const alt = (descriptions as Record<string, string>)[id];
  if (!alt) return <h1>{title}</h1>;

  const porch = id === "african-american";
  const rural = id === "rural";
  const base = id === "latino" ? "/images/briefs/latino-walk" : rural ? "/images/briefs/rural-couple" : porch ? "/images/briefs/porch" : "/equity-toolkit-player/people/" + id;
  const src = porch ? base + "-3840.webp" : base + ".webp";
  const srcSet = porch
    ? `${base}-960.webp 960w, ${base}-1920.webp 1920w, ${src} 3840w`
    : `${base}-sm.webp 768w, ${base}-md.webp 1440w, ${src} ${id === "latino" ? 1672 : rural ? 1536 : 3840}w`;

  return <header className={styles.cover} data-brief-cover={id}>
    <h1>{title}</h1>
    {/* Preserve the full composition, including the wider porch photograph. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={alt} srcSet={srcSet} sizes={porch ? "(max-width: 78rem) 94vw, 74rem" : "(max-width: 44rem) 94vw, (max-width: 78rem) 62vw, 48rem"}
      width={id === "latino" ? 1672 : rural ? 1536 : 3840} height={id === "latino" ? 941 : rural ? 1024 : porch ? 1396 : 2160} fetchPriority="high" />
  </header>;
}
