(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const audio = $("audio");
  const scene = $("scene");
  const drawer = $("drawer");
  const state = { course: null, chapter: 0, voiceOnly: false, captions: true, playAll: true, activeBeat: -1, opening: true, drawer: "contents" };
  let pendingSeek = null;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function format(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";
    const n = Math.max(0, Math.floor(seconds));
    return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  }
  function chapter() { return state.course.chapters[state.chapter]; }
  function voicePosition() {
    const openingOffset = chapter().audio.openingOffset || 0;
    return state.voiceOnly ? (audio.currentTime || 0) : Math.max(0, (audio.currentTime || 0) - openingOffset);
  }
  function setCurrentStep() {
    [...$("steps").querySelectorAll("a")].forEach((link, index) => {
      if (index === state.chapter) {
        link.setAttribute("aria-current", "step");
        link.classList.remove("done");
      } else {
        link.removeAttribute("aria-current");
        link.classList.toggle("done", index < state.chapter);
      }
    });
    $("now").textContent = "Chapter " + (state.chapter + 1) + " of " + state.course.chapters.length + " · " + chapter().title;
    $("slide-count").textContent = "Chapter " + (state.chapter + 1) + " of " + state.course.chapters.length;
    setTurns();
  }
  function setTurns() {
    const count = chapter().cards.length;
    $("back-slide").disabled = state.chapter === 0 && state.activeBeat < 0;
    $("next-slide").disabled = state.chapter === state.course.chapters.length - 1 && state.activeBeat === count - 1;
    $("slide-count").textContent = state.activeBeat < 0 ? "Six chapters" : "Card " + (state.activeBeat + 1) + " of " + count;
  }
  function makeSteps() {
    const list = $("steps");
    list.replaceChildren();
    state.course.chapters.forEach((item, index) => {
      const li = element("li");
      const link = element("a");
      link.href = "#chapter-" + (index + 1);
      link.setAttribute("aria-label", "Chapter " + (index + 1) + ": " + item.title);
      const number = element("i", "", String(index + 1));
      const label = element("span", "", item.title);
      link.append(number, label);
      link.addEventListener("click", (event) => {
        event.preventDefault();
        selectChapter(index, false, false);
      });
      li.append(link);
      list.append(li);
    });
    setCurrentStep();
  }
  function renderCover() {
    const card = element("section", "cover");
    card.dataset.slide = "start";
    const image = element("img");
    image.src = "./" + state.course.cover.src;
    image.alt = state.course.cover.alt;
    image.fetchPriority = "high";
    const inside = element("div", "inside");
    inside.append(element("p", "eyebrow", "Minnesota Communities"));
    const h1 = element("h1", "", state.course.title);
    h1.id = "heading";
    inside.append(h1, element("p", "", state.course.intro));
    const actions = element("div", "actions");
    const start = element("button", "action", "Start chapter one");
    start.type = "button";
    start.addEventListener("click", () => startFromBeginning(false));
    const all = element("button", "action secondary", "Listen through all six chapters");
    all.type = "button";
    all.addEventListener("click", () => startFromBeginning(true));
    actions.append(start, all);
    const total = state.course.chapters.reduce((sum,c) => sum + c.audio.duration + (state.voiceOnly ? 0 : c.audio.openingOffset), 0);
    inside.append(actions, element("p", "meta", "Six chapters · " + format(Math.round(total)) + " · Start anywhere"));
    card.append(image, inside);
    scene.replaceChildren(card);
    state.opening = true;
    state.activeBeat = -1;
    setTurns();
  }
  function renderBeat(index) {
    const current = chapter();
    const beat = current.cards[index];
    if (!beat || state.activeBeat === index) return;
    state.activeBeat = index;
    setTurns();
    const paper = element("article", "paper" + (state.chapter % 2 ? " reverse" : "") + (state.chapter === 0 || state.chapter === 4 ? " warm" : ""));
    paper.dataset.slide = "chapter";
    const copy = element("div", "copy");
    copy.append(element("p", "eyebrow", "Chapter " + (state.chapter + 1) + " · " + current.title));
    const h2 = element("h2", "", beat.title);
    h2.id = "heading";
    h2.setAttribute("aria-live", "polite");
    copy.append(h2, element("p", "", beat.text));
    if (!beat.image) {
      paper.classList.add("center");
      paper.append(copy);
      if (state.chapter === state.course.chapters.length - 1 && index === current.cards.length - 1) {
        const link = element("a", "follow", "Use the Equity Analysis Toolkit");
        link.href = "/learn/equity-toolkit";
        copy.append(link);
      }
      scene.replaceChildren(paper);
      return;
    }
    const figure = element("figure", "exhibit");
    const image = element("img");
    image.src = "./" + beat.image.src;
    image.alt = beat.image.alt;
    image.loading = "eager";
    image.decoding = "async";
    figure.append(image);
    paper.append(copy, figure);
    scene.replaceChildren(paper);
  }
  function renderForAudio() {
    if (state.opening && (!audio.currentTime || (!state.voiceOnly && audio.currentTime < chapter().audio.openingOffset))) return;
    state.opening = false;
    const position = voicePosition();
    let beatIndex = 0;
    chapter().cards.forEach((beat, index) => {
      if (position + .005 >= beat.startAt) beatIndex = index;
    });
    renderBeat(beatIndex);
  }
  function renderCaption() {
    const current = chapter();
    const caption = $("caption");
    caption.hidden = !state.captions || (state.opening && audio.paused && !audio.currentTime);
    if (!state.captions) return;
    const intro = !state.voiceOnly && (audio.currentTime || 0) < current.audio.openingOffset;
    const position = voicePosition();
    const cue = current.captions.find((item) => position + .005 >= item.start && position < item.end);
    const line = intro ? "[Instrumental opening]" : cue?.text || "";
    if (caption.textContent !== line) caption.textContent = line;
  }
  function updatePlayer() {
    if (pendingSeek) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : chapter().audio.duration + (state.voiceOnly ? 0 : chapter().audio.openingOffset);
    const current = audio.currentTime || 0;
    $("time").textContent = format(current) + " / " + format(duration);
    $("seek").max = String(Math.max(1, duration));
    $("seek").value = String(Math.min(duration || 0, current));
    $("seek").setAttribute("aria-valuetext", format(current) + " of " + format(duration));
    $("progress").style.setProperty("--amount", (duration > 0 ? current / duration * 100 : 0) + "%");
    $("play").textContent = audio.paused ? "Play" : "Pause";
    renderForAudio();
    renderCaption();
  }
  function play() {
    const src = audio.src;
    audio.play().catch(error => {
      if (src === audio.src && error.name !== "AbortError") {
        $("play").textContent = "Play";
        $("notice").textContent = "Narration could not start. Try Play again or open the transcript.";
      }
    });
  }
  function loadChapterAudio(position = 0, autoplay = false) {
    const current = chapter();
    pendingSeek = position > 0 ? { position, autoplay } : null;
    $("notice").textContent = "";
    audio.pause();
    audio.src = "./" + (state.voiceOnly ? current.audio.dry : current.audio.full) + "?v=ad603951b1";
    audio.load();
    $("seek").value = "0";
    $("time").textContent = "0:00 / " + format(current.audio.duration + (state.voiceOnly ? 0 : current.audio.openingOffset));
    updatePlayer();
    if (autoplay && !pendingSeek) play();
  }
  function selectChapter(index, autoplay, opening, card = 0) {
    if (index < 0 || index >= state.course.chapters.length) return;
    state.chapter = index;
    state.opening = Boolean(opening);
    state.activeBeat = -1;
    setCurrentStep();
    if (state.opening) renderCover();
    else renderBeat(card);
    history.replaceState(null, "", opening ? "#start" : "#chapter-" + (index+1));
    const position = card ? chapter().cards[card].startAt + (state.voiceOnly ? 0 : chapter().audio.openingOffset) : 0;
    loadChapterAudio(position, autoplay);
    if (drawer.open) renderDrawer();
  }
  function startFromBeginning(playAll) {
    state.playAll = playAll;
    selectChapter(0, true, false);
  }
  function togglePlayback() {
    if (pendingSeek) pendingSeek.autoplay = !pendingSeek.autoplay;
    else if (audio.paused) play();
    else audio.pause();
  }
  function turn(direction) {
    const index = state.activeBeat + direction;
    const run = !audio.paused;
    if (index >= chapter().cards.length) selectChapter(state.chapter + 1, run, false);
    else if (index < 0) {
      if (state.chapter === 0) selectChapter(0, false, true);
      else selectChapter(state.chapter - 1, run, false, state.course.chapters[state.chapter - 1].cards.length - 1);
    } else if (state.opening) selectChapter(0, run, false);
    else {
      const target = chapter().cards[index].startAt + (state.voiceOnly ? 0 : chapter().audio.openingOffset);
      if (audio.readyState === 0) pendingSeek = {position: target, autoplay: run};
      else audio.currentTime = target;
      renderBeat(index);
      updatePlayer();
    }
  }
  function setVoiceOnly(next) {
    if (state.voiceOnly === next) return;
    const current = chapter();
    const wasPlaying = pendingSeek?.autoplay ?? !audio.paused;
    const elapsed = pendingSeek ? Math.max(0,pendingSeek.position - (state.voiceOnly ? 0 : current.audio.openingOffset)) : voicePosition();
    state.voiceOnly = next;
    if (state.opening) renderCover();
    loadChapterAudio(next || !elapsed ? elapsed : elapsed + current.audio.openingOffset, wasPlaying);
    renderDrawer();
  }
  function openDrawer(mode) {
    state.drawer = mode;
    renderDrawer();
    if (!drawer.open) drawer.showModal();
    $("drawer-title").focus();
  }
  function renderDrawer() {
    const current = chapter();
    if (!current) return;
    $("page-num").textContent = "Chapter " + (state.chapter + 1) + " of " + state.course.chapters.length;
    $("earlier").disabled = state.chapter === 0;
    $("later").disabled = state.chapter === state.course.chapters.length - 1;
    $("pages").replaceChildren();
    if (state.drawer === "transcript") {
      $("drawer-title").textContent = current.title + " · Transcript";
      current.narration.split(/\n\s*\n/u).forEach((paragraph) => $("pages").append(element("p", "", paragraph.trim())));
    } else if (state.drawer === "practice") {
      $("drawer-title").textContent = current.title + " · Practice";
      $("pages").append(element("h3", "", current.practice.prompt));
      const feedback = element("p", "feedback", "");
      feedback.setAttribute("aria-live", "polite");
      current.practice.options.forEach((option) => {
        const button = element("button", "", option.text);
        button.type = "button";
        button.addEventListener("click", () => { feedback.textContent = option.feedback; });
        $("pages").append(button);
      });
      $("pages").append(feedback, element("p", "", current.practice.close));
    } else if (state.drawer === "resources") {
      $("drawer-title").textContent = current.title + " · Sources and related reading";
      $("pages").append(element("p", "", "These readings support this chapter. The original community brief remains available in the application."));
      const list = element("ul");
      current.references.forEach((reference) => list.append(element("li", "", reference)));
      $("pages").append(list);
      const link = element("a", "", "Open the complete original community brief");
      link.href = state.course.sourceBrief;
      $("pages").append(link);
    } else if (state.drawer === "options") {
      $("drawer-title").textContent = "Playback options";
      $("pages").append(element("p", "", "Choose narration with the chapter’s opening cue or switch to voice-only playback. Captions remain available either way."));
      const row = element("div", "option-row");
      row.append(element("span", "", "Voice-only narration"));
      const voice = element("button", "", state.voiceOnly ? "Voice only on" : "Voice only off");
      voice.type = "button";
      voice.setAttribute("aria-pressed", String(state.voiceOnly));
      voice.addEventListener("click", () => { setVoiceOnly(!state.voiceOnly); $("pages").querySelector("button").focus(); });
      row.append(voice);
      $("pages").append(row);
      const captionRow = element("div", "option-row");
      captionRow.append(element("span", "", "On-screen captions"));
      const captionButton = element("button", "", state.captions ? "Captions on" : "Captions off");
      captionButton.type = "button";
      captionButton.setAttribute("aria-pressed", String(state.captions));
      captionButton.addEventListener("click", () => {
        state.captions = !state.captions;
        $("cc").setAttribute("aria-pressed", String(state.captions));
        $("cc").textContent = state.captions ? "Captions on" : "Captions off";
        updatePlayer();
        renderDrawer();
        $("pages").querySelectorAll("button")[1].focus();
      });
      captionRow.append(captionButton);
      $("pages").append(captionRow);
    } else {
      $("drawer-title").textContent = "Course contents";
      state.course.chapters.forEach((item, index) => {
        const button = element("button", "", (index + 1) + ". " + item.title + " — " + item.story);
        button.type = "button";
        button.addEventListener("click", () => { drawer.close(); selectChapter(index, false, false); });
        $("pages").append(button);
      });
    }
  }

  async function init() {
    try {
      const response = await fetch("./course.json?v=story-cards", { cache: "no-cache" });
      if (!response.ok) throw new Error("Course data unavailable");
      state.course = await response.json();
      for (const item of state.course.chapters) {
        const prompts = item.reflections.map(card => ({ ...card, startAt: item.captions[card.cue].start }));
        item.cards = [...item.beats, ...prompts].sort((a, b) => a.startAt - b.startAt);
      }
      makeSteps();
      $("play").addEventListener("click", togglePlayback);
      $("seek").addEventListener("input", () => {
        if (!Number.isFinite(audio.duration)) return;
        audio.currentTime = Math.min(audio.duration, Number($("seek").value));
        updatePlayer();
      });
      audio.addEventListener("timeupdate", updatePlayer);
      audio.addEventListener("loadedmetadata", () => {
        const request = pendingSeek;
        pendingSeek = null;
        if (request) audio.currentTime = Math.min(request.position, audio.duration);
        updatePlayer();
        if (request?.autoplay) play();
      });
      audio.addEventListener("error", () => {
        pendingSeek = null;
        $("notice").textContent = "Narration is unavailable. You can still read the cards and transcript.";
      });
      audio.addEventListener("play", () => {
        $("notice").textContent = "";
        if (state.opening) {
          state.opening = false;
          renderBeat(0);
          history.replaceState(null, "", "#chapter-1");
        }
        updatePlayer();
      });
      audio.addEventListener("pause", () => { $("play").textContent = "Play"; });
      audio.addEventListener("ended", () => {
        if (state.playAll && state.chapter < state.course.chapters.length - 1) selectChapter(state.chapter + 1, true, false);
      });
      $("cc").addEventListener("click", () => {
        state.captions = !state.captions;
        $("cc").setAttribute("aria-pressed", String(state.captions));
        $("cc").textContent = state.captions ? "Captions on" : "Captions off";
        updatePlayer();
      });
      $("trans").addEventListener("click", () => openDrawer("transcript"));
      $("practice").addEventListener("click", () => openDrawer("practice"));
      $("resources").addEventListener("click", () => openDrawer("resources"));
      $("settings").addEventListener("click", () => openDrawer("options"));
      $("slide-count").addEventListener("click", () => openDrawer("contents"));
      $("back-slide").addEventListener("click", () => turn(-1));
      $("next-slide").addEventListener("click", () => turn(1));
      $("close").addEventListener("click", () => drawer.close());
      $("earlier").addEventListener("click", () => {
        if (state.chapter > 0) { state.chapter--; selectChapter(state.chapter, false, false); renderDrawer(); }
      });
      $("later").addEventListener("click", () => {
        if (state.chapter < state.course.chapters.length - 1) { state.chapter++; selectChapter(state.chapter, false, false); renderDrawer(); }
      });
      drawer.addEventListener("click", (event) => {
        if (event.target === drawer) drawer.close();
      });
      const fromHash = () => {
        const match = location.hash.match(/^#(?:chapter|part)-([1-6])$/);
        if (match) selectChapter(Number(match[1]) - 1, false, false);
        else if (!location.hash || location.hash === "#start") selectChapter(0, false, true);
      };
      window.addEventListener("hashchange", fromHash);
      if (/^#(?:chapter|part)-[1-6]$/.test(location.hash)) fromHash();
      else { renderCover(); loadChapterAudio(); }
    } catch (error) {
      console.error(error);
      scene.replaceChildren(element("p", "", "The course content did not load. Open the original community brief from the application header."));
    }
  }
  init();
})();
