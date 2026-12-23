import Link from "next/link";
import type { ReactNode } from "react";
import { ResourceDownloads } from "@/components/resource-downloads";
import type { Block, Inline, ReferenceDoc } from "@/lib/reference-pages/types";
import { isExternal, referenceHref } from "@/lib/reference-pages/links";
import { MediaFailure } from "@/components/media-failure";
import { PracticeChoice } from "./practice-choice";
import "./reference-page.css";

/**
 * Draws a moved reference or hub page (lib/reference-pages/types.ts) in this application's layout. Interactive
 * parts are supplied by the page as `widgets`, by the name recorded in the page's data.
 */
export function ReferencePage({ doc, path, widgets = {}, className }: { doc: ReferenceDoc; path: string; widgets?: Record<string, ReactNode>; className?: string }) {
  return <div className={`shell reference-page${className ? ` ${className}` : ""}`}>
    <Blocks blocks={doc.blocks} ctx={{ doc, path, widgets, fold: countSections(doc.blocks) >= FOLD_FROM }} />
  </div>;
}

type Ctx = { doc: ReferenceDoc; path: string; widgets: Record<string, ReactNode>; fold?: boolean };

/** A page with this many titled sections shows them as plus-sign sections, the first one open (owner, 2026-12-23). */
const FOLD_FROM = 4;
const isSection = (block: Block) => block.t === "g" && block.tag === "section" && block.b[0]?.t === "h" && block.b[0].l === 2 && block.b.length > 1;
function countSections(blocks: Block[]): number {
  return blocks.reduce((sum, block) => sum + (isSection(block) ? 1 : block.t === "g" ? countSections(block.b) : 0), 0);
}
function firstSection(blocks: Block[]): Block | undefined {
  for (const block of blocks) {
    if (isSection(block)) return block;
    const inner = block.t === "g" ? firstSection(block.b) : undefined;
    if (inner) return inner;
  }
}

function A({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const target = referenceHref(href);
  if (isExternal(target)) return <a className={className} href={target} rel="noreferrer">{children}</a>;
  if (target.startsWith("#") || /\.(txt|vtt|pdf|docx?|xlsx?|pptx?|mp3|mp4|png|jpe?g|webp|svg)$/i.test(target.split(/[?#]/)[0]) || target.startsWith("/learning/") || target.startsWith("/api/")) return <a className={className} href={target}>{children}</a>;
  return <Link className={className} href={target} prefetch={false}>{children}</Link>;
}

export function Runs({ runs }: { runs: Inline[] }) {
  return <>{runs.map((run, i) => {
    if (typeof run === "string") return run;
    if ("sep" in run) return <span key={i} className="reference-sep" aria-hidden="true"> · </span>;
    if ("strong" in run) return <strong key={i}>{run.strong}</strong>;
    if ("em" in run) return <em key={i}>{run.em}</em>;
    if (run.img) return <A key={i} href={run.href}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={run.img} alt={run.text} loading="lazy" /></A>;
    if (run.parts) return <A key={i} href={run.href} className="reference-card-link">{run.parts.map((part, j) => <span key={j} className={j === 0 ? "reference-part-title" : "reference-part"}>{part}</span>)}</A>;
    return <A key={i} href={run.href}>{run.text}</A>;
  })}</>;
}

function Heading({ level, id, children }: { level: number; id?: string; children: ReactNode }) {
  const Tag = (`h${Math.min(6, Math.max(1, level))}`) as "h1";
  return <Tag id={id}>{children}</Tag>;
}

function Blocks({ blocks, ctx }: { blocks: Block[]; ctx: Ctx }) {
  return <>{blocks.map((block, i) => <BlockView key={i} block={block} ctx={ctx} />)}</>;
}

function BlockView({ block, ctx }: { block: Block; ctx: Ctx }): ReactNode {
  switch (block.t) {
    case "h": return <Heading level={block.l} id={block.id}><Runs runs={block.c} /></Heading>;
    case "p": return <p id={block.id}><Runs runs={block.c} /></p>;
    case "ul": case "ol": {
      const Tag = block.t;
      const cards = block.items.every(item => "c" in item && item.c.length === 1 && typeof item.c[0] === "object" && "parts" in item.c[0]);
      return <Tag aria-label={block.label} className={cards ? "reference-cards" : undefined}>{block.items.map((item, i) => <li key={i} id={item.id}>{"c" in item ? <Runs runs={item.c} /> : <Blocks blocks={item.b} ctx={ctx} />}</li>)}</Tag>;
    }
    case "details": return <details id={block.id} open={block.open}><summary><Runs runs={block.s} /></summary><div className="reference-details-body"><Blocks blocks={block.b} ctx={ctx} /></div></details>;
    case "table": {
      const [first, ...rest] = block.rows;
      const head = first && first.every(cell => cell.h) ? first : null;
      const body = head ? rest : block.rows;
      return <div className="reference-table"><table className="reading-table">
        {block.caption ? <caption><Runs runs={block.caption} /></caption> : null}
        {head ? <thead><tr>{head.map((cell, i) => <th key={i} scope="col"><Runs runs={cell.c} /></th>)}</tr></thead> : null}
        <tbody>{body.map((row, r) => <tr key={r}>{row.map((cell, c) => cell.h ? <th key={c} scope="row"><Runs runs={cell.c} /></th> : <td key={c}><Runs runs={cell.c} /></td>)}</tr>)}</tbody>
      </table></div>;
    }
    // eslint-disable-next-line @next/next/no-img-element
    case "figure": return <figure>{block.src ? <img src={block.src} alt={block.alt ?? ""} loading="lazy" /> : null}{block.b ? <Blocks blocks={block.b} ctx={ctx} /> : null}{block.cap.length ? <figcaption><Runs runs={block.cap} /></figcaption> : null}</figure>;
    // eslint-disable-next-line @next/next/no-img-element
    case "img": return <img className="reference-img" src={block.src} alt={block.alt} loading="lazy" />;
    case "dl": return <dl>{block.items.map((item, i) => <div key={i}><dt><Runs runs={item.dt} /></dt><dd><Blocks blocks={item.dd} ctx={ctx} /></dd></div>)}</dl>;
    case "a": return <A href={block.href} className="reference-block-link"><Blocks blocks={block.b} ctx={ctx} /></A>;
    case "quote": return <blockquote><Blocks blocks={block.b} ctx={ctx} /></blockquote>;
    case "g": {
      const Tag = block.tag;
      if (ctx.fold && isSection(block)) {
        const [title, ...rest] = block.b;
        return <Tag id={block.id} aria-label={block.label} aria-labelledby={block.label ? undefined : block.labelledby} className={`reference-${block.tag}`}>
          <details open={firstSection(ctx.doc.blocks) === block}><summary><BlockView block={title} ctx={ctx} /></summary><Blocks blocks={rest} ctx={{ ...ctx, fold: false }} /></details>
        </Tag>;
      }
      return <Tag id={block.id} aria-label={block.label} aria-labelledby={block.label ? undefined : block.labelledby} className={`reference-${block.tag}`}><Blocks blocks={block.b} ctx={ctx} /></Tag>;
    }
    case "media": return <MediaFailure>{block.kind === "video"
      ? <video className="reference-media" controls playsInline preload="metadata" poster={block.poster} aria-label={block.label || undefined}><source src={block.src} />{block.tracks.filter(track => track.src).map((track, i) => <track key={i} src={track.src ?? undefined} kind={track.kind ?? "captions"} srcLang={track.srclang ?? "en"} label={track.label ?? "English"} default={i === 0} />)}Your browser cannot play this video.</video>
      : <audio className="reference-media" controls preload="metadata" src={block.src} aria-label={block.label || undefined} />}</MediaFailure>;
    case "choice": return block.feedback ? <PracticeChoice legend={block.legend} options={block.options} feedback={block.feedback} /> : null;
    case "downloads": return <details className="reference-downloads"><summary>Download or share this page</summary>
      <ResourceDownloads slug={ctx.path.replace(/\W+/g, "-")} title={ctx.doc.title} noun="page" download={`/api/downloads/page?path=${encodeURIComponent(ctx.path)}`} share={ctx.path} />
    </details>;
    case "widget": return ctx.widgets[block.name] ?? null;
    default: return null;
  }
}
