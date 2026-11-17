import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { currentOwner } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "One DHS People, Access and Culture", template: "%s · One DHS People, Access and Culture" },
  description: "Learning, guidance and practical tools to support equity in the work of the Minnesota Department of Human Services.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const owner = await currentOwner().catch(() => undefined);
  return <html lang="en">
    <body>
      <SiteHeader owner={owner} />
      <main id="main" tabIndex={-1}>{children}</main>
    </body>
  </html>;
}
