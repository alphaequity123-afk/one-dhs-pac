/* Read aloud for Ask: hear a written answer in Kelly's voice. A spoken question's answer is read aloud on its own.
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
  var SPEAKER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>';
  function setIcon(button, playing) {
    button.innerHTML = playing ? STOP : SPEAKER;
    button.setAttribute("aria-pressed", playing ? "true" : "false");
    button.setAttribute("aria-label", playing ? "Stop" : "Read aloud");
    button.removeAttribute("data-busy");
  }
  var speaking = null; // { controller, button, audio }

  function stopSpeaking() {
    if (!speaking) return;
    speaking.controller.abort();
    if (speaking.audio) { try { speaking.audio.pause(); } catch (_) {} }
    setIcon(speaking.button, false);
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
    stopSpeaking();
    var text = answerText(article);
    if (!text) return;
    var controller = new AbortController();
    speaking = { controller: controller, button: button, audio: null };
    setIcon(button, true);
    button.setAttribute("data-busy", "");
    note.textContent = "Preparing audio.";
    try {
      var response = await fetch("/api/ask/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text }), signal: controller.signal });
      var type = response.headers.get("content-type") || "";
      if (!response.ok) { var problem = await response.json().catch(function () { return {}; }); throw new Error(problem.error || "Listening is not available right now, but the written answer is still here."); }
      if (type.indexOf("audio/") === 0) {
        button.removeAttribute("data-busy"); note.textContent = "Reading aloud.";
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
            button.removeAttribute("data-busy"); note.textContent = "Reading aloud.";
            var bytes = Uint8Array.from(atob(packet.audio), function (c) { return c.charCodeAt(0); });
            await playClip(new Blob([bytes], { type: "audio/wav" }), controller.signal, speaking);
          }
        }
        reader.cancel().catch(function () {});
      }
      if (!controller.signal.aborted) note.textContent = "Finished.";
    } catch (e) {
      if (!controller.signal.aborted) note.textContent = e && e.message ? e.message : "Listening is not available right now, but the written answer is still here.";
    } finally {
      if (speaking && speaking.button === button) { speaking = null; setIcon(button, false); }
    }
  }

  function addListenButtons(panel) {
    if (!config || !config.kellyVoice) return;
    panel.querySelectorAll("article.answer .answer-actions").forEach(function (actions) {
      if (actions.querySelector("[data-ask-live]")) return;
      var article = actions.closest("article.answer");
      var wrap = el("span", { "data-ask-live": "listen" });
      var button = el("button", { type: "button", "class": "ask-read" });
      setIcon(button, false);
      var note = el("span", { "class": "ask-read-status", role: "status", "aria-live": "polite" });
      button.addEventListener("click", function () { listen(article, button, note); });
      wrap.append(button, note);
      actions.insertBefore(wrap, actions.firstChild);
      // A spoken question: its finished answer is read aloud once, in Kelly's voice.
      if (article.getAttribute("data-read-aloud") === "auto" && !article.hasAttribute("data-read-aloud-done")) {
        article.setAttribute("data-read-aloud-done", "");
        listen(article, button, note);
      }
    });
  }

  /* ---------- start ---------- */
  function scan() {
    document.querySelectorAll("[data-ask-panel]").forEach(function (panel) { addListenButtons(panel); });
  }
  function begin() {
    fetch("/api/ask/live/config", { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (c) {
        if (!c || !c.kellyVoice) return;
        config = c;
        scan();
        var queued = false;
        new MutationObserver(function () { if (queued) return; queued = true; setTimeout(function () { queued = false; scan(); }, 150); }).observe(document.body, { childList: true, subtree: true });
      })
      .catch(function () {});
    window.addEventListener("pagehide", function () { stopSpeaking(); });
    // Starting to speak a new question stops any answer being read; Ask never talks over the person.
    window.addEventListener("ask:listening", function () { stopSpeaking(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin); else begin();
})();
