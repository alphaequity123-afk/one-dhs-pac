(function () {
  "use strict";
  // The leadership teaching is read aloud by John, one of the program's own voices (owner, 2026-12-02). The saved
  // page still carries the earlier buttons, which spoke in the device's built-in voice. This takes those same three
  // buttons over; nothing is added to the page and the device voice is never used.
  var section = document.querySelector("section.development-reading");
  var Context = window.AudioContext || window.webkitAudioContext;
  if (!section || !window.fetch || !Context || !window.MutationObserver) return;

  // Listen, Pause, Stop: small and quiet (owner, 2026-12-02). The status is for screen readers only.
  if (!document.getElementById("pac-page-voice-style")) {
    var style = document.createElement("style");
    style.id = "pac-page-voice-style";
    style.textContent = ".development-voice{gap:.5rem!important;margin:.5rem 0 1rem!important}" +
      "html body:not(#v1):not(#v2):not(#v3):not(#v4):not(#v5):not(#v6):not(#v7) main .development-voice button{font-size:.9rem!important;line-height:1.2!important;min-height:34px!important;padding:.3rem .95rem!important}" +
      ".development-voice-status{position:absolute!important;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}";
    document.head.appendChild(style);
  }
  var INTRO = "Hear the core teaching read aloud. The text below is the same teaching.";
  var state = "Stopped", context = null, sources = [], control = null, epoch = 0;

  function parts() {
    var buttons = section.querySelectorAll(".development-actions button");
    if (buttons.length < 3) return null;
    var row = buttons[0].parentNode;
    if (!row.hasAttribute("data-pac-voice")) {
      if (buttons[0].textContent.indexOf("Read teaching aloud") < 0) return null;
      row.setAttribute("data-pac-voice", "");
      row.classList.add("development-voice");
    }
    var block = row.parentNode;
    return { read: buttons[0], pause: buttons[1], stop: buttons[2], intro: block.querySelector("p"), status: block.querySelector('p[role="status"]') };
  }

  function write(node, words) {
    if (!node || node.textContent === words) return;
    if (node.childNodes.length === 1 && node.firstChild.nodeType === 3) node.firstChild.nodeValue = words; else node.textContent = words;
  }

  function paint() {
    var p = parts();
    if (!p) return;
    write(p.intro, INTRO);
    write(p.read, "Listen");
    write(p.pause, state === "Paused" ? "Resume" : "Pause");
    write(p.stop, "Stop");
    if (p.status && !p.status.classList.contains("development-voice-status")) p.status.classList.add("development-voice-status");
    var off = state !== "Reading" && state !== "Paused";
    if (p.pause.disabled !== off) p.pause.disabled = off;
    write(p.status, state === "Unavailable" ? "Reading unavailable. The full text is below." : state);
  }

  function set(next) { state = next; paint(); }

  /** The page's title and its teaching paragraphs, as they are shown. */
  function teaching() {
    var title = document.querySelector("main h1, h1"), out = title ? [title.textContent.trim()] : [];
    for (var i = 0; i < section.children.length; i++) {
      var child = section.children[i];
      if (child.tagName !== "P") continue;
      if (child.querySelector("strong, a")) break;
      var words = child.textContent.trim();
      if (words) out.push(words);
    }
    return out.join("\n\n");
  }

  function silence() {
    epoch++;
    try { if (control) control.abort(); } catch (e) { /* stopped */ }
    sources.forEach(function (source) { try { source.onended = null; source.stop(); } catch (e) { /* stopped */ } });
    sources = [];
  }

  function decode(b64) {
    var raw = atob(b64), bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Promise(function (resolve, reject) { context.decodeAudioData(bytes.buffer, resolve, reject); });
  }

  function read() {
    var text = teaching();
    if (!text) return;
    silence();
    Array.prototype.forEach.call(document.querySelectorAll("audio,video"), function (media) { media.pause(); });
    // A reading is something the person asked to hear, so a phone's ringer switch does not silence it.
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* not offered here */ }
    if (!context) context = new Context();
    context.resume();
    var mine = epoch, signal = new AbortController();
    control = signal;
    set("Starting");
    // About 2.5 words a second at John's pace.
    var expected = Math.max(2, text.split(/\s+/).length / 2.5);
    var ready = [], received = 0, firstAt = 0, firstLength = 0, playing = false, playUntil = 0, finished = false;

    function schedule(audio) {
      var source = context.createBufferSource();
      source.buffer = audio;
      source.connect(context.destination);
      var start = Math.max(context.currentTime + 0.08, playUntil);
      source.start(start);
      playUntil = start + audio.duration;
      sources.push(source);
      source.onended = function () {
        sources = sources.filter(function (other) { return other !== source; });
        if (mine === epoch && finished && !sources.length) set("Stopped");
      };
    }

    // Playing waits until enough is ready that the rest will arrive before it is needed, so there are no gaps.
    function maybeStart() {
      if (playing) return;
      var go = finished;
      if (!go && ready.length >= 2) {
        var rate = (received - firstLength) / Math.max(0.2, (performance.now() - firstAt) / 1000);
        go = rate > 0 && ((expected - received) / rate) * 1.15 <= received;
      }
      if (!go) return;
      playing = true;
      if (state === "Starting") set("Reading");
      ready.splice(0).forEach(schedule);
    }

    function take(line) {
      if (line.charAt(0) !== "{") return Promise.resolve();
      var packet = JSON.parse(line);
      if (packet.error) throw new Error("voice could not finish");
      if (!packet.audio) return Promise.resolve();
      return decode(packet.audio).then(function (audio) {
        if (mine !== epoch) return;
        if (!firstAt) { firstAt = performance.now(); firstLength = audio.duration; }
        received += audio.duration;
        if (playing) schedule(audio); else { ready.push(audio); maybeStart(); }
      });
    }

    fetch("/api/ask/read-aloud", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: text, voice: "john" }), signal: signal.signal
    }).then(function (reply) {
      if (!reply.ok || !reply.body) throw new Error("voice " + reply.status);
      var reader = reply.body.getReader(), decoder = new TextDecoder(), buffer = "";
      function pump() {
        return reader.read().then(function (result) {
          if (mine !== epoch) return;
          if (result.done) return;
          buffer += decoder.decode(result.value, { stream: true });
          var chain = Promise.resolve(), at;
          while ((at = buffer.indexOf("\n")) >= 0) {
            (function (line) { chain = chain.then(function () { return mine === epoch ? take(line) : undefined; }); })(buffer.slice(0, at).replace(/^data:\s*/, "").trim());
            buffer = buffer.slice(at + 1);
          }
          return chain.then(pump);
        });
      }
      return pump();
    }).then(function () {
      if (mine !== epoch) return;
      if (!received) throw new Error("no audio");
      finished = true;
      maybeStart();
      if (!sources.length) set("Stopped");
    }).catch(function () {
      if (mine === epoch && !signal.signal.aborted) { silence(); set("Unavailable"); }
    });
  }

  window.addEventListener("click", function (event) {
    var button = event.target && event.target.closest ? event.target.closest("button") : null;
    if (!button || !section.contains(button)) return;
    var p = parts();
    if (!p || (button !== p.read && button !== p.pause && button !== p.stop)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (button === p.read) read();
    else if (button === p.stop) { silence(); set("Stopped"); }
    else if (state === "Paused") { context.resume(); set("Reading"); }
    else if (state === "Reading") { context.suspend(); set("Paused"); }
  }, true);

  new MutationObserver(paint).observe(section, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["disabled"] });
  paint();
})();
