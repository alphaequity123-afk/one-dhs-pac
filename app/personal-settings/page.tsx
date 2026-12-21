import { PersonalSettings } from "@/components/personal-settings";
import { currentUnit } from "@/lib/unit";

export const metadata = { title: "Your name and privacy", robots: { index: false } };

/** The one place to change or forget a name and to choose personal or shared use. Nothing here reaches the server. */
export default function PersonalSettingsPage() {
  return <div className="shell"><PersonalSettings unit={currentUnit().id} /></div>;
}
