/* Ask: one conversation for typing and talking (owner, 2026-11-30). The question box sits at the top; answers
   appear directly beneath it, newest first. Talking turns on spoken answers in the approved Kelly voice.
   Turn-taking: the microphone pauses while Kelly speaks. */
(function () {
  "use strict";
  var form = document.getElementById("ask-form");
  if (!form) return;
  var box = document.getElementById("ask-question");
  var log = document.getElementById("ask-log");
  var errorLine = document.getElementById("ask-error");
  var statusLine = document.getElementById("ask-status");
  var fileInput = document.getElementById("ask-attachment");
  var attachButton = document.getElementById("ask-attach");
  var attachedSlot = document.getElementById("ask-attached-slot");
  var micButton = document.getElementById("ask-mic");
  var sendButton = document.getElementById("ask-send");

  var CLIP = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2"/></svg>';
  var MIC = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var MIC_OFF = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/></svg>';

  var turns = [], busy = false, status = "", file = null, attachment = null;
  var voiceOn = false, speaking = false, note = null;

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    for (var key in attrs || {}) {
      if (key === "class") node.className = attrs[key];
      else if (key === "text") node.textContent = attrs[key];
      else if (key === "html") node.innerHTML = attrs[key];
      else if (key === "on") for (var name in attrs.on) node.addEventListener(name, attrs.on[name]);
      else if (attrs[key] !== null && attrs[key] !== undefined) node.setAttribute(key, attrs[key]);
    }
    (children || []).forEach(function (child) { if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child); });
    return node;
  }
  function setError(message) { errorLine.textContent = message || ""; errorLine.hidden = !message; }
  function setStatus(message) { status = message || ""; statusLine.textContent = status; }
  function visibleWhileWriting(text) { return text.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0]; }

  /* Text fit for speaking: no citation marks, markdown or link syntax. */
  function speakable(text) {
    return text.replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/^#{1,6}\s*/gm, "")
      .replace(/^\s*[-*•]\s+/gm, "").replace(/^\s*\d+\.\s+/gm, "").replace(/[*_`>|]/g, "").replace(/\s+\n/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
  }

  /* Kelly reads a whole answer as one continuous recording. Playback waits until enough is ready that the rest
     will arrive before it is needed, so there are no pauses mid-answer. */
  function KellySpeaker(onState, onError) {
    var self = this, context = null, sources = new Set(), abort = null, epoch = 0, on = false;
    function set(next) { if (on !== next) { on = next; onState(next); } }
    this.unlock = function () { if (!context) context = new (window.AudioContext || window.webkitAudioContext)(); context.resume(); };
    this.stop = function () {
      epoch++;
      try { if (abort) abort.abort(); } catch (e) { /* stopped */ }
      sources.forEach(function (source) { try { source.onended = null; source.stop(); } catch (e) { /* stopped */ } });
      sources.clear(); set(false);
    };
    this.speak = async function (text) {
      var clean = speakable(text);
      self.stop();
      if (!clean) return;
      var mine = epoch;
      if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
      var control = new AbortController(); abort = control;
      set(true);
      var expected = Math.max(2, clean.split(/\s+/).length / 2.5);
      var ready = [], received = 0, firstAt = 0, firstLength = 0, playing = false, playUntil = 0, finished = false;
      function schedule(audio) {
        var source = context.createBufferSource();
        source.buffer = audio; source.connect(context.destination);
        var start = Math.max(context.currentTime + 0.08, playUntil);
        source.start(start); playUntil = start + audio.duration;
        sources.add(source);
        source.onended = function () { sources.delete(source); if (mine === epoch && finished && !sources.size) set(false); };
      }
      function maybeStart() {
        if (playing) return;
        var go = finished;
        if (!go && ready.length >= 2) {
          var rate = (received - firstLength) / Math.max(0.2, (performance.now() - firstAt) / 1000);
          go = rate > 0 && ((expected - received) / rate) * 1.15 <= received;
        }
        if (!go) return;
        playing = true;
        ready.splice(0).forEach(schedule);
      }
      try {
        var reply = await fetch("/api/ask/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: clean }), signal: control.signal });
        if (!reply.ok || !reply.body) throw new Error("voice " + reply.status);
        var reader = reply.body.getReader(), decoder = new TextDecoder(), buffer = "";
        for (;;) {
          var step = await reader.read();
          if (mine !== epoch) return;
          if (step.done) break;
          buffer += decoder.decode(step.value, { stream: true });
          var at;
          while ((at = buffer.indexOf("\n\n")) >= 0) {
            var line = buffer.slice(0, at).split("\n").find(function (l) { return l.indexOf("data: ") === 0; });
            buffer = buffer.slice(at + 2);
            if (!line) continue;
            var packet = JSON.parse(line.slice(6));
            if (packet.error) throw new Error("voice could not finish");
            if (!packet.audio) continue;
            var bytes = Uint8Array.from(atob(packet.audio), function (c) { return c.charCodeAt(0); });
            var audio = await context.decodeAudioData(bytes.buffer);
            if (mine !== epoch) return;
            if (!firstAt) { firstAt = performance.now(); firstLength = audio.duration; }
            received += audio.duration;
            if (playing) schedule(audio); else { ready.push(audio); maybeStart(); }
          }
        }
        finished = true;
        maybeStart();
        if (!sources.size) set(false);
      } catch (error) {
        if (mine === epoch && !control.signal.aborted) { self.stop(); onError(); console.warn("Ask voice", error); }
      }
    };
  }

  /* Listens until the person has finished: after about two seconds of silence with something said, the whole
     statement is handed over at once. */
  function Listener(onText, onDone, onProblem, pauseMs) {
    var recognition = null, active = false, finalText = "", timer = null, self = this;
    this.start = function () {
      var Impl = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Impl) { onProblem("Voice input isn't available in this browser. Chrome or Edge supports it."); return; }
      active = true; finalText = "";
      var current = new Impl();
      current.continuous = true; current.interimResults = true; current.lang = navigator.language || "en-US";
      current.onresult = function (event) {
        var interim = "";
        for (var i = event.resultIndex; i < event.results.length; i++) {
          var result = event.results[i];
          if (result.isFinal) finalText += result[0].transcript; else interim += result[0].transcript;
        }
        onText((finalText + interim).trim());
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { var text = finalText.trim(); if (!text) return; self.pause(); onDone(text); }, pauseMs || 2000);
      };
      current.onerror = function (event) { if (event.error === "not-allowed" || event.error === "service-not-allowed") { active = false; onProblem("Allow microphone access for this site to talk to Ask."); } };
      current.onend = function () { if (active && recognition === current) { try { current.start(); } catch (e) { /* restarted */ } } };
      recognition = current;
      try { current.start(); } catch (e) { /* already started */ }
    };
    this.pause = function () {
      active = false;
      if (timer) clearTimeout(timer); timer = null;
      var current = recognition; recognition = null;
      try { if (current) current.abort(); } catch (e) { /* stopped */ }
      finalText = "";
    };
  }

  var speaker = null, listener = null;
  function listenAgain() { if (!voiceOn || busy || speaking) return; listener.start(); }
  function ensureVoice() {
    if (!speaker) speaker = new KellySpeaker(function (on) { speaking = on; renderControls(); if (!on) setTimeout(listenAgain, 600); },
      function () { setError("The voice couldn't finish this answer. The written answer is above."); });
    if (!listener) listener = new Listener(function (text) { box.value = text; }, function (text) { box.value = text; submit(); },
      function (message) { setError(message); voiceOn = false; renderControls(); });
  }
  function toggleTalk() {
    ensureVoice();
    if (voiceOn) { voiceOn = false; listener.pause(); speaker.stop(); renderControls(); return; }
    speaker.unlock(); setError("");
    voiceOn = true; renderControls();
    if (!busy) listener.start();
  }

  function renderControls() {
    box.placeholder = speaking ? "Speaking…" : voiceOn ? "Listening…" : "Ask anything. Leave out names and case details.";
    micButton.className = voiceOn ? "ask-icon ask-mic ask-mic-on" : "ask-icon ask-mic";
    micButton.setAttribute("aria-pressed", String(voiceOn));
    micButton.setAttribute("aria-label", speaking ? "Stop speaking" : voiceOn ? "Stop listening" : "Talk");
    micButton.title = speaking ? "Stop" : voiceOn ? "Stop listening" : "Talk";
    micButton.innerHTML = voiceOn ? MIC_OFF : MIC;
    attachButton.disabled = busy;
    sendButton.setAttribute("aria-disabled", String(busy));
    attachedSlot.textContent = "";
    if (file || attachment) {
      attachedSlot.appendChild(el("span", { class: "ask-attached" }, [el("span", { html: CLIP }), " " + (file ? file.name : attachment.title),
        el("button", { type: "button", class: "ask-remove", "aria-label": "Remove attachment", text: "×", on: { click: function () { if (busy) return; file = null; attachment = null; fileInput.value = ""; renderControls(); } } })]));
    }
  }

  /* A small, inert formatting subset; source citations are the only generated links. */
  function inline(parent, text, turn) {
    text.split(/(\*\*[^*]+\*\*|\[\d+\])/).forEach(function (part) {
      if (!part) return;
      var citation = part.match(/^\[(\d+)\]$/);
      if (citation) {
        var has = turns[turn] && turns[turn].citations.some(function (c) { return String(c.n) === citation[1]; });
        if (!has) return;
        parent.appendChild(el("sup", {}, [el("a", { class: "cite", href: "#source-" + turn + "-" + citation[1], "aria-label": "Source " + citation[1], text: "[" + citation[1] + "]",
          on: { click: function () { var d = document.getElementById("sources-" + turn); if (d) d.open = true; } } })]));
      } else if (part.indexOf("**") === 0 && part.slice(-2) === "**") { var strong = el("strong"); inline(strong, part.slice(2, -2), turn); parent.appendChild(strong); }
      else parent.appendChild(document.createTextNode(part.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1$2")));
    });
  }
  function answerNodes(text, turn) {
    return text.split(/\n{2,}/).filter(Boolean).map(function (block) {
      var heading = block.match(/^#{1,3}\s+([^\n]+)$/) || block.match(/^\*\*([^*\n]+:)\*\*$/);
      var node;
      if (heading) { node = el("h3"); inline(node, heading[1], turn); return node; }
      var lines = block.split("\n").filter(function (line) { return line.trim(); });
      var list = lines.every(function (line) { return /^\d+\.\s+/.test(line); }) ? "ol" : lines.every(function (line) { return /^\s*[-*•]\s+/.test(line); }) ? "ul" : null;
      if (list) {
        node = el(list);
        lines.forEach(function (line) { var item = el("li"); inline(item, line.replace(/^\s*(\d+\.|[-*•])\s+/, ""), turn); node.appendChild(item); });
        return node;
      }
      node = el("p", { style: "white-space:pre-line" }); inline(node, block, turn); return node;
    });
  }

  function answerAsText(turn) {
    var answer = turn.answer.replace(/\s*\[(\d+)\]/g, " [$1]").trim();
    var sources = turn.citations.map(function (c) { return "[" + c.n + "] " + c.title + " — " + new URL(c.href || "/r/" + c.slug, window.location.origin).href; });
    return [turn.question, "", answer].concat(sources.length ? ["", "Sources"].concat(sources) : []).join("\n");
  }
  async function copyAnswer(turn, i) {
    try { await navigator.clipboard.writeText(answerAsText(turn)); note = { turn: i, text: "Copied" }; }
    catch (e) { note = { turn: i, text: "Copy isn't available here" }; }
    renderLog();
  }
  async function shareAnswer(turn, i) {
    var text = answerAsText(turn);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: turn.question, text: text }); note = null; renderLog(); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); note = { turn: i, text: "Copied" }; }
    catch (e) { note = { turn: i, text: "Share isn't available here" }; }
    renderLog();
  }

  function renderLog() {
    log.hidden = !turns.length;
    log.setAttribute("aria-busy", String(busy));
    log.textContent = "";
    var last = turns.length - 1;
    for (var n = 0; n < turns.length; n++) (function (i) {
      var turn = turns[i], writing = busy && i === last;
      var you = el("p", { class: "ask-you", id: "answer-" + i, tabindex: "-1" }, [turn.question]);
      if (turn.attachmentTitle) you.appendChild(el("span", { class: "ask-attached" }, [el("span", { html: CLIP }), " " + turn.attachmentTitle]));
      var reply = el("div", { class: "ask-reply" });
      if (turn.answer) answerNodes(turn.answer, i).forEach(function (node) { reply.appendChild(node); });
      else reply.appendChild(el("p", { class: "ask-thinking", text: status || "Thinking…" }));
      if (turn.attachmentNote) reply.appendChild(el("p", { class: "ask-note", text: turn.attachmentNote }));
      if (turn.outcome !== "writing" && !writing) reply.appendChild(el("div", { class: "ask-tools" }, [
        el("button", { type: "button", text: "Copy", on: { click: function () { copyAnswer(turn, i); } } }),
        el("button", { type: "button", text: "Share", on: { click: function () { shareAnswer(turn, i); } } }),
        el("span", { role: "status", "aria-live": "polite", text: note && note.turn === i ? note.text : "" })]));
      if (turn.followUps && turn.followUps.length && i === last && !busy) reply.appendChild(el("div", { class: "ask-next", role: "group", "aria-label": "Next questions" },
        turn.followUps.map(function (f, k) {
          return el("button", { type: "button", class: k === 0 ? "ask-recommended" : null, on: { click: function () { if (busy) return; box.value = f; submit(); } } },
            [k === 0 ? el("span", { class: "ask-badge", text: "Recommended" }) : null, f]);
        })));
      if (turn.citations.length) reply.appendChild(el("details", { class: "ask-sources", id: "sources-" + i }, [el("summary", { text: "Sources (" + turn.citations.length + ")" }),
        el("ol", {}, turn.citations.map(function (c) {
          return el("li", { id: "source-" + i + "-" + c.n, tabindex: "-1", value: c.n }, [el("a", { href: c.href || "/r/" + c.slug, text: c.title }), el("blockquote", { text: c.excerpt || "" })]);
        }))]));
      if (turn.related && turn.related.length) reply.appendChild(el("details", { class: "ask-sources" }, [el("summary", { text: "Read next" }),
        el("ul", {}, turn.related.map(function (r) { return el("li", {}, [el("a", { href: "/r/" + r.slug, text: r.title })]); }))]));
      log.appendChild(el("article", { class: "ask-turn", "aria-labelledby": "answer-" + i }, [you, reply]));
    })(turns.length - 1 - n);
  }

  async function submit() {
    var q = box.value.trim();
    if (busy) return;
    if (!q) { setError("Type or say your question first."); box.focus(); return; }
    busy = true; setError(""); setStatus(file && !attachment ? "Reading your attachment…" : "Thinking…");
    if (listener) listener.pause();
    if (speaker) speaker.stop();
    var speak = voiceOn, earlier = turns.slice();
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 310000);
    var current = attachment;
    function show(answer, citations, outcome, related, followUps) {
      var turn = { question: q, answer: answer, citations: citations || [], outcome: outcome || "writing", related: related || [], followUps: followUps || [] };
      if (current) { turn.attachmentTitle = current.title; turn.attachmentNote = current.note; }
      turns = earlier.concat([turn]); renderLog();
    }
    renderControls(); show("");
    try {
      var material = attachment;
      if (file && !material) {
        if (file.size > 20 * 1024 * 1024 || !file.size) throw new Error("Choose a nonempty file no larger than 20 MB.");
        var body = new FormData(); body.append("file", file);
        var read = await fetch("/api/ask-attachment?for=ask", { method: "POST", body: body, signal: controller.signal });
        var data = await read.json().catch(function () { return {}; });
        if (!read.ok || !data.source || typeof data.source.text !== "string" || !data.source.text.trim()) throw new Error(data.error || "The attachment could not be read. Try another file.");
        material = { title: data.source.title, text: data.source.text };
        if (data.note) material.note = data.note;
        attachment = material; current = material;
        setStatus("Attachment read. Preparing your answer…"); show("");
      }
      var payload = { question: q, history: earlier.slice(-3).map(function (t) { return { question: t.question, answer: t.answer }; }) };
      if (speak) payload.spoken = true;
      if (material) payload.attachment = material;
      var response = await fetch("/api/ask", { method: "POST", signal: controller.signal, headers: { "content-type": "application/json", accept: "application/x-ndjson" }, body: JSON.stringify(payload) });
      if (!response.ok || !response.body) {
        var failed = await response.json().catch(function () { return {}; });
        throw new Error(failed.error || "An answer could not be completed. Please try again.");
      }
      var reader = response.body.getReader(), decoder = new TextDecoder(), pending = "", written = "", finished = false;
      var handle = function (line) {
        if (!line.trim()) return;
        var event = JSON.parse(line);
        if (event.type === "text") { written += event.delta; show(visibleWhileWriting(written)); }
        else if (event.type === "restart") { written = ""; show(""); }
        else if (event.type === "done") {
          finished = true;
          if (speak && speaker) speaker.speak(visibleWhileWriting(String(event.answer || written)));
          busy = false;
          show(event.answer, event.citations, event.outcome || "answered", event.related || [], Array.isArray(event.followUps) ? event.followUps.filter(function (f) { return typeof f === "string"; }).slice(0, 3) : []);
        }
        else if (event.type === "error") throw new Error(event.error || "An answer could not be completed. Please try again.");
      };
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        pending += decoder.decode(step.value, { stream: true });
        var at;
        while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at)); pending = pending.slice(at + 1); }
      }
      if (pending.trim()) handle(pending);
      if (!finished) throw new Error("An answer could not be completed. Please try again.");
      box.value = "";
      setStatus("Answer ready.");
    } catch (e) {
      if (speaker) speaker.stop();
      turns = earlier; setStatus("");
      setError(controller.signal.aborted ? "The answer took too long to complete. Your question is still here so you can try again." : e instanceof Error ? e.message : "An answer could not be completed. Please try again.");
    } finally {
      clearTimeout(timeout); busy = false;
      renderControls(); renderLog();
      if (!speak) setTimeout(listenAgain, 300);
    }
  }

  form.addEventListener("submit", function (event) { event.preventDefault(); submit(); });
  box.addEventListener("keydown", function (event) { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); } });
  attachButton.addEventListener("click", function () { fileInput.click(); });
  fileInput.addEventListener("change", function () { file = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null; attachment = null; setError(""); renderControls(); });
  micButton.addEventListener("click", toggleTalk);
  if (window.SpeechRecognition || window.webkitSpeechRecognition) micButton.hidden = false;
  window.addEventListener("pagehide", function () { if (speaker) speaker.stop(); if (listener) listener.pause(); });
  renderControls();
  if (box.value.trim()) submit();
})();
