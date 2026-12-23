import Link from "next/link";
import type { ReactNode } from "react";

/**
 * One row of a list: the link, with its description behind a plus sign (owner, 2026-12-23: detail opens on a click
 * instead of crowding the page). The link itself still opens in one click. The look is in public/dhs-style/theme.css.
 */
export function LinkDetail({ href, about, children, detail, id, prefetch, plain = false }: {
  href: string; about: string; children: ReactNode; detail?: ReactNode; id?: string; prefetch?: boolean; plain?: boolean;
}) {
  const Tag = plain ? "a" : Link;
  return <li className="link-detail" id={id}>
    <Tag href={href} {...(plain ? {} : { prefetch })}>{children}</Tag>
    {detail ? <details><summary><span className="visually-hidden">More about {about}</span></summary><p>{detail}</p></details> : null}
  </li>;
}
