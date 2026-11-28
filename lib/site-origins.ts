/**
 * The public address of the standalone One DSD site. Links and source addresses are built from it.
 * Each hosting site sets its own (DSD_FRONT_DOOR_ORIGIN), so the Google copy never points at Railway.
 */
export const DSD_FRONT_DOOR = (process.env.DSD_FRONT_DOOR_ORIGIN || "https://dsd-web-production-3080eb48.up.railway.app").replace(/\/$/, "");
