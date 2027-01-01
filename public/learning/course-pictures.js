// A failed picture should never pause playback or change the current card.
(() => {
  const upcoming = new Map();
  function warm(src) {
    if (!src || upcoming.has(src) || navigator.connection?.saveData) return;
    const image = new Image();
    image.fetchPriority = "low";
    image.decoding = "async";
    image.onerror = () => upcoming.delete(src);
    image.src = src;
    upcoming.set(src, image);
    while (upcoming.size > 2) upcoming.delete(upcoming.keys().next().value);
  }
  window.prepareCoursePicture = warm;
  document.addEventListener("error", event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.isConnected || !image.getAttribute("src")) return;
    const src = new URL(image.currentSrc || image.src, document.baseURI);
    if (src.origin !== location.origin || !/^https?:$/.test(src.protocol)) return;
    if (!image.dataset.retried) {
      image.dataset.retried = "true";
      const original = image.src;
      window.setTimeout(() => {
        if (!image.isConnected || image.src !== original || image.naturalWidth) return;
        src.searchParams.set("picture-retry", "1");
        image.removeAttribute("srcset");
        image.src = src.href;
      }, 300);
      return;
    }
    if (image.parentElement?.querySelector(".picture-retry")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "picture-retry";
    button.textContent = "Try the picture again";
    image.after(button);
    button.addEventListener("click", () => {
      button.remove();
      src.searchParams.set("picture-retry", String(Date.now()));
      image.src = src.href;
    });
  }, true);
})();
