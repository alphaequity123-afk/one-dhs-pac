// Only resize public program media. Never touch source files or original downloads.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
const out = "public/essentials";
await mkdir(out, { recursive: true });
const photos = {
  team: "home/people-access-culture-hero-team-4k.jpg",
  plan: "home/apply-a-tool.jpg",
  learn: "home/learn.jpg",
  community: "home/communities.jpg",
  research: "home/research.jpg",
  lead: "home/featured-leadership.webp",
  conversation: "trainings/assertive-communication.png",
  meeting: "leadership-development/leadership-working-session.png",
  board: "trainings/psychological-safety.png",
  group: "home/water-we-swim-in.jpg",
  listen: "trainings/cultural-humility.png",
};
for (const [key, file] of Object.entries(photos)) {
  const photo = sharp("public/images/" + file);
  await photo
    .clone()
    .resize(400, 216, { position: "attention" })
    .avif({ quality: 48 })
    .toFile(out + "/" + key + "-small.avif");
  await photo
    .resize(888, 592, { fit: "cover", position: "centre" })
    .avif({ quality: 54 })
    .toFile(out + "/" + key + ".avif");
}
await sharp("public/images/dhs-logo.png")
  .resize(340)
  .webp({ quality: 94 })
  .toFile(out + "/logo.webp");
