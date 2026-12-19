export function storyImage(id: string, size: "sm" | "md" = "sm") {
  if (id === "african-american") return "/equity-analysis/denise-jo.webp";
  return "/equity-analysis/people/" + encodeURIComponent(id) + "-" + size + ".webp";
}
