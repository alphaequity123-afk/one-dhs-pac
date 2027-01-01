// With scripting unavailable the film still has a poster and native controls.
(() => {
  const video = document.querySelector(".community-welcome video[poster]");
  if (!video || !video.paused || video.currentTime > 0) return;
  const play = document.createElement("button");
  play.type = "button";
  play.className = "studio-play";
  play.setAttribute("aria-label", "Play " + video.getAttribute("aria-label"));
  const image = document.createElement("img");
  image.alt = "";
  image.width = 1672;
  image.height = 941;
  const label = document.createElement("span");
  label.textContent = "Play";
  play.append(image, label);
  function showPlayer() {
    play.remove();
    video.hidden = false;
  }
  play.addEventListener("click", () => {
    showPlayer();
    video.focus({ preventScroll: true });
    // If the browser blocks automatic playback, native Play remains usable.
    video.play().catch(() => { video.controls = true; });
  });
  image.addEventListener("load", () => {
    if (!video.paused || video.currentTime > 0 || document.activeElement === video) return;
    video.before(play);
    video.hidden = true;
    video.addEventListener("play", showPlayer, { once: true });
  }, { once: true });
  image.src = video.poster;
})();
