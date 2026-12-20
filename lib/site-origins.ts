/**
 * The public address of the standalone One DSD site. Links and source addresses are built from it.
 * Each hosting site sets its own (DSD_FRONT_DOOR_ORIGIN), so the Google copy never points at Railway.
 */
export const DSD_PUBLIC_ADDRESS = "https://dsd.peopleaccessculture.com";
export const DSD_FRONT_DOOR = (process.env.DSD_FRONT_DOOR_ORIGIN || DSD_PUBLIC_ADDRESS).replace(/\/$/, "");

/**
 * The address of a One DSD page as a reader of this site should receive it. On the One DSD site that is the page
 * on the same site, whatever host serves it, so a citation or link never sends staff to a hosting address
 * (a run.app or railway.app name). On the One DHS site it is the One DSD site's public address.
 */
export function dsdPageAddress(path: string, onDsdSite: boolean): string {
  return onDsdSite ? path : `${DSD_FRONT_DOOR}${path}`;
}
