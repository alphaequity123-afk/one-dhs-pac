import Link from "next/link";
import { currentUnit } from "@/lib/unit";
export const metadata={title:"Help and support"};
export default function Support() {
  const unit = currentUnit();
  return <div className="shell">
    <h1>Help with access or a resource</h1>
    <p className="reading">Having trouble using a page, document or activity in {unit.short}? You can ask for help through your usual agency support channel. For a workplace accommodation, use the agency’s accommodation process.</p>
    <h2>What could help you continue?</h2>
    <p>If a download is difficult to use, try reading the page online. For a recording, look for a transcript. If a copy button doesn’t work, select your draft and use your browser’s Copy command.</p>
    <h2>When you contact support</h2>
    <p>You might start with “I’m trying to ___. When I ___, what happens is ___. It would help if ___.”</p>
    <ul>
      <li>Include the page title or link and any useful error message.</li>
      <li>Mention your browser or assistive technology if it’s relevant.</li>
      <li>Describe the format or support that would let you continue.</li>
    </ul>
    <p>Please leave out client records, medical details and confidential personnel information. This page offers guidance only. To send a request, contact your agency support team.</p>
    <p><Link href="/accessibility">Accessibility information</Link> · <Link href="/user-guide">How to use {unit.short}</Link> · <Link href="/practice/disability">Disability practice guides</Link></p>
  </div>;
}
