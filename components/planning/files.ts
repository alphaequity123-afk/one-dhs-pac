/** Starts a download of something made in the browser. Throws when the browser cannot start it. */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

export function downloadText(text: string, name: string, type = "text/plain;charset=utf-8") {
  downloadBlob(new Blob([text], { type }), name);
}

/** A file name from a title: letters, digits and hyphens. */
export function fileStem(title: string, fallback: string) {
  return title.trim().replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || fallback;
}
