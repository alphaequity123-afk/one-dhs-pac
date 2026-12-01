/* Ask Live: hear Ask's answers in Kelly's voice, and talk with Ask in a live spoken conversation.
   Added to the Ask page by the front door. The written Ask is unchanged; if anything here is unavailable,
   the page simply works as before. */
(function () {
  "use strict";
  if (window.__askLive) return;
  window.__askLive = true;

  var config = null;
  var el = function (tag, attrs, text) {
    var node = document.createElement(tag);
    for (var k in attrs || {}) node.setAttribute(k, attrs[k]);
    if (text) node.textContent = text;
    return node;
  };

  /* ---------- Kelly reads an answer aloud ---------- */
  var speaking = null; // { controller, button, audio }

  function stopSpeaking() {
    if (!speaking) return;
    speaking.controller.abort();
    if (speaking.audio) { try { speaking.audio.pause(); } catch (_) {} }
    speaking.button.textContent = "Listen";
    speaking.button.setAttribute("aria-pressed", "false");
    speaking = null;
  }

  function answerText(article) {
    var copy = article.cloneNode(true);
    copy.querySelectorAll("h2, sup, .sources, .answer-actions, .ask-followups, .related, .meta, button, [data-ask-live]").forEach(function (n) { n.remove(); });
    copy.querySelectorAll("p, li, h3").forEach(function (n) { n.after(" "); });
    return (copy.textContent || "").replace(/\s+/g, " ").trim().slice(0, 10000);
  }

  function playClip(blob, signal, holder) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var audio = new Audio(url);
      holder.audio = audio;
      var done = function (fn, arg) { URL.revokeObjectURL(url); fn(arg); };
      audio.onended = function () { done(resolve); };
      audio.onerror = function () { done(reject, new Error("This answer could not be played.")); };
      signal.addEventListener("abort", function () { audio.pause(); done(resolve); }, { once: true });
      audio.play().catch(function (e) { done(reject, e); });
    });
  }

  async function listen(article, button, note) {
    if (speaking && speaking.button === button) { stopSpeaking(); note.textContent = "Stopped."; return; }
    stopSpeaking(); stopLive();
    var text = answerText(article);
    if (!text) return;
    var controller = new AbortController();
    speaking = { controller: controller, button: button, audio: null };
    button.textContent = "Stop";
    button.setAttribute("aria-pressed", "true");
    note.textContent = "Kelly is getting ready to read this answer…";
    try {
      var response = await fetch("/api/ask/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text }), signal: controller.signal });
      var type = response.headers.get("content-type") || "";
      if (!response.ok) { var problem = await response.json().catch(function () { return {}; }); throw new Error(problem.error || "Listening is not available right now, but the written answer is still here."); }
      if (type.indexOf("audio/") === 0) {
        note.textContent = "Kelly is reading the answer.";
        await playClip(await response.blob(), controller.signal, speaking);
      } else {
        var reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        var pending = "", expected = 0, finished = false;
        while (!finished && !controller.signal.aborted) {
          var part = await reader.read();
          if (part.done) break;
          pending += part.value;
          var frames = pending.split(/\r?\n\r?\n/); pending = frames.pop();
          for (var i = 0; i < frames.length && !controller.signal.aborted; i++) {
            var line = frames[i].split(/\r?\n/).filter(function (l) { return l.indexOf("data:") === 0; }).map(function (l) { return l.slice(5); }).join("");
            if (!line.trim()) continue;
            var packet = JSON.parse(line);
            if (packet.error) throw new Error(packet.error);
            if (packet.done) { finished = true; break; }
            if (!packet.audio) continue;
            if (packet.verified === false || (typeof packet.sequence === "number" && packet.sequence !== expected)) throw new Error("This answer could not be played, but the written answer is still here.");
            expected++;
            note.textContent = "Kelly is reading the answer.";
            var bytes = Uint8Array.from(atob(packet.audio), function (c) { return c.charCodeAt(0); });
            await playClip(new Blob([bytes], { type: "audio/wav" }), controller.signal, speaking);
          }
        }
        reader.cancel().catch(function () {});
      }
      if (!controller.signal.aborted) note.textContent = "Finished reading.";
    } catch (e) {
      if (!controller.signal.aborted) note.textContent = e && e.message ? e.message : "Listening is not available right now, but the written answer is still here.";
    } finally {
      if (speaking && speaking.button === button) { speaking = null; button.textContent = "Listen"; button.setAttribute("aria-pressed", "false"); }
    }
  }

  function addListenButtons(panel) {
    if (!config || !config.kellyVoice) return;
    panel.querySelectorAll("article.answer .answer-actions").forEach(function (actions) {
      if (actions.querySelector("[data-ask-live]")) return;
      var article = actions.closest("article.answer");
      var wrap = el("span", { "data-ask-live": "listen" });
      var button = el("button", { type: "button", "class": "button secondary", "aria-pressed": "false", title: "Hear this answer read aloud by Kelly" }, "Listen");
      var note = el("span", { "class": "meta ask-live-note", role: "status", "aria-live": "polite" });
      button.addEventListener("click", function () { listen(article, button, note); });
      wrap.append(button, note);
      actions.insertBefore(wrap, actions.firstChild);
    });
  }

  /* ---------- Live spoken conversation (Gemini Live) ---------- */
  var live = null; // { socket, context, stream, node, playAt, sources, ui }

  function b64(buffer) {
    var bytes = new Uint8Array(buffer), s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  function playPcm(base64) {
    if (!live) return;
    var raw = atob(base64), n = raw.length >> 1;
    var buffer = live.context.createBuffer(1, n, 24000), channel = buffer.getChannelData(0);
    for (var i = 0; i < n; i++) { var v = raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8); channel[i] = (v >= 0x8000 ? v - 0x10000 : v) / 32768; }
    var source = live.context.createBufferSource();
    source.buffer = buffer; source.connect(live.context.destination);
    live.playAt = Math.max(live.playAt, live.context.currentTime + 0.05);
    source.start(live.playAt); live.playAt += buffer.duration;
    live.sources.push(source);
    source.onended = function () { if (live) live.sources = live.sources.filter(function (s) { return s !== source; }); };
  }

  function hush() {
    if (!live) return;
    live.sources.forEach(function (s) { try { s.stop(); } catch (_) {} });
    live.sources = []; live.playAt = 0;
  }

  function say(ui, who, text) {
    if (!text) return;
    var last = ui.log.lastElementChild;
    if (last && last.getAttribute("data-who") === who && !last.hasAttribute("data-closed")) { last.lastChild.textContent += text; }
    else { var p = el("p", { "data-who": who }); p.append(el("strong", {}, who === "you" ? "You: " : "Ask: "), document.createTextNode(text)); ui.log.append(p); }
    ui.log.scrollTop = ui.log.scrollHeight;
  }
  function closeTurns(ui) { ui.log.querySelectorAll("p:not([data-closed])").forEach(function (p) { p.setAttribute("data-closed", ""); }); }

  function stopLive(message) {
    if (!live) return;
    var ui = live.ui;
    try { live.socket.close(); } catch (_) {}
    hush();
    if (live.stream) live.stream.getTracks().forEach(function (t) { t.stop(); });
    if (live.context) live.context.close().catch(function () {});
    live = null;
    ui.start.textContent = "Start talking";
    ui.start.setAttribute("aria-pressed", "false");
    ui.box.removeAttribute("data-on");
    ui.status.textContent = message || "The live conversation has ended. You can start again or type your question below.";
  }

  async function startLive(ui) {
    if (live) { stopLive(); return; }
    stopSpeaking();
    ui.status.textContent = "Asking for your microphone…";
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (_) { ui.status.textContent = "The microphone is not available. Check the browser's microphone permission for this site, or type your question below."; return; }
    var context = new (window.AudioContext || window.webkitAudioContext)();
    try { await context.audioWorklet.addModule("/_live/pcm-worklet.js"); }
    catch (_) { stream.getTracks().forEach(function (t) { t.stop(); }); ui.status.textContent = "This browser cannot hold a live conversation. You can type your question below."; return; }
    var socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/ask/live-ws");
    live = { socket: socket, context: context, stream: stream, node: null, playAt: 0, sources: [], ui: ui };
    ui.start.textContent = "End conversation";
    ui.start.setAttribute("aria-pressed", "true");
    ui.box.setAttribute("data-on", "");
    ui.status.textContent = "Connecting…";

    socket.onmessage = function (event) {
      var message; try { message = JSON.parse(event.data); } catch (_) { return; }
      if (message.type === "unavailable" || message.type === "error") { stopLive(message.message); return; }
      if (message.type === "closed") { stopLive(); return; }
      if (message.setupComplete) {
        var node = new AudioWorkletNode(context, "pcm-capture-processor");
        live.node = node;
        node.port.onmessage = function (e) {
          if (live && socket.readyState === 1 && !ui.mute.checked) socket.send(JSON.stringify({ realtimeInput: { audio: { data: b64(e.data), mimeType: "audio/pcm;rate=16000" } } }));
        };
        context.createMediaStreamSource(stream).connect(node);
        ui.status.textContent = "Listening. Speak when you are ready; you can interrupt at any time.";
        return;
      }
      var content = message.serverContent;
      if (!content) return;
      if (content.interrupted) { hush(); closeTurns(ui); ui.status.textContent = "Listening."; }
      if (content.inputTranscription && content.inputTranscription.text) say(ui, "you", content.inputTranscription.text);
      if (content.outputTranscription && content.outputTranscription.text) say(ui, "ask", content.outputTranscription.text);
      var parts = (content.modelTurn && content.modelTurn.parts) || [];
      parts.forEach(function (part) { if (part.inlineData && part.inlineData.data) { ui.status.textContent = "Ask is speaking. Start talking to interrupt."; playPcm(part.inlineData.data); } });
      if (content.turnComplete) { closeTurns(ui); ui.status.textContent = "Listening."; }
    };
    socket.onclose = function () { if (live && live.socket === socket) stopLive(); };
    socket.onerror = function () { if (live && live.socket === socket) stopLive("Live conversation could not start. Please try again, or type your question below."); };
  }

  function addLivePanel(panel) {
    if (!config || !config.geminiLive || document.getElementById("ask-live-box")) return;
    var form = panel.querySelector("form");
    if (!form || !form.querySelector("#ask-question") || !form.querySelector("input[type=file]")) return; // the full Ask page only
    if (!(navigator.mediaDevices && window.AudioWorkletNode && window.WebSocket)) return;
    var box = el("section", { id: "ask-live-box", "class": "ask-live-box", "aria-labelledby": "ask-live-title", "data-ask-live": "panel" });
    var ui = { box: box };
    box.append(el("h2", { id: "ask-live-title" }, "Talk with Ask"));
    box.append(el("p", { "class": "meta" }, "Have a spoken conversation. Ask listens through your microphone and answers aloud; a written record appears here. Spoken answers are general guidance without source links, so type your question below when you need an answer with sources. Please leave out names, case details and other private information."));
    var row = el("p", { "class": "ask-live-row" });
    ui.start = el("button", { type: "button", "class": "button", "aria-pressed": "false" }, "Start talking");
    var muteLabel = el("label", { "class": "ask-live-mute" });
    ui.mute = el("input", { type: "checkbox" });
    muteLabel.append(ui.mute, document.createTextNode(" Mute my microphone"));
    row.append(ui.start, muteLabel);
    ui.status = el("p", { "class": "meta", role: "status", "aria-live": "polite" });
    ui.log = el("div", { "class": "ask-live-log", tabindex: "0", role: "log", "aria-label": "Live conversation" });
    box.append(row, ui.status, ui.log);
    ui.start.addEventListener("click", function () { startLive(ui); });
    panel.parentNode.insertBefore(box, panel);
  }

  /* ---------- start ---------- */
  function scan() {
    document.querySelectorAll("[data-ask-panel]").forEach(function (panel) { addListenButtons(panel); addLivePanel(panel); });
    if (live && !document.body.contains(live.ui.box)) stopLive();
  }
  function begin() {
    fetch("/api/ask/live/config", { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (c) {
        if (!c || (!c.kellyVoice && !c.geminiLive)) return;
        config = c;
        scan();
        var queued = false;
        new MutationObserver(function () { if (queued) return; queued = true; setTimeout(function () { queued = false; scan(); }, 150); }).observe(document.body, { childList: true, subtree: true });
      })
      .catch(function () {});
    window.addEventListener("pagehide", function () { stopSpeaking(); stopLive(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin); else begin();
})();
