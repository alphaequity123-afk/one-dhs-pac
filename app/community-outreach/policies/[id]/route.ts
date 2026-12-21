import { legacyRedirect } from "@/lib/legacy-redirect";

// An old address of the original application: it opens the same content in this application (lib/legacy-addresses.ts).
export const dynamic = "force-dynamic";
export const GET = legacyRedirect;
export const HEAD = legacyRedirect;
