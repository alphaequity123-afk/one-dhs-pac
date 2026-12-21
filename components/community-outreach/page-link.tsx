import NextLink from "next/link";
import type { ComponentProps } from "react";
import { servedByFallback } from "@/lib/community-outreach/fallback";

/**
 * A link for the Community Outreach and Engagement pages: client-side navigation within this application, and a plain
 * link to an address the original application still answers, so the browser loads that page whole.
 */
export function PageLink({ href, prefetch, ...rest }: ComponentProps<typeof NextLink> & { href: string }) {
  if (servedByFallback(href)) return <a href={href} {...rest} />;
  return <NextLink href={href} prefetch={prefetch} {...rest} />;
}
