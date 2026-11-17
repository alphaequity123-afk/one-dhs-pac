import type { Metadata } from "next";
import Link from "next/link";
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
      <footer className="site-footer"><div className="shell">
        <p>One DHS People, Access and Culture. Learning and guidance for staff; it does not replace law, approved policy or delegated authority.</p>
        <p><Link href="/accessibility">Accessibility and help using this application</Link> · <a href="/support">Help and Support</a></p>
        <p>{owner ? <>Signed in as {owner}. <Link href="/manage">Manage resources</Link></> : <Link href="/manage/login">Owner sign-in</Link>}</p>
      </div></footer>
    </body>
  </html>;
}
