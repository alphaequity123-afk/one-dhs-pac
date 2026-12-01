/* Ask about this page (owner, 2026-12-01). Added under every page's own content once the page is ready: the person
   questions the page they are reading, in place. The question goes to /api/ask with this page's own words; the
   answer is written from the page, the whole library and a current web search, streamed in as it is written.
   Dictation fills the box and never sends; the speaker icon reads an answer aloud in Kelly's voice. */
(function () {
  "use strict";
  if (window.__pacPageAsk) return;
  window.__pacPageAsk = true;

  var WITHOUT = /^\/(ask|embedded-tools|share|owner|manage|login|search)(\/|$)/;
  var PAGE_TEXT_LIMIT = 24000;
  var SVG = "http://www.w3.org/2000/svg";
  var ICONS = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
    speaker: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    send: '<path d="M12 19V5M5 12l7-7 7 7"/>'
  };

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === "text") node.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), attrs[k]);
      else node.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    (children || []).forEach(function (c) { if (c != null) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return node;
  }
  function icon(name) {
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("aria-hidden", "true"); svg.setAttribute("width", "18"); svg.setAttribute("height", "18");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2"); svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round");
    svg.innerHTML = ICONS[name];
    return svg;
  }
  function clean(value, max) { return String(value || "").replace(/\s+/g, " ").trim().slice(0, max); }

  /** The page's own words, folded sections included: no menus, buttons, form fields, hidden parts or Ask itself. */
  function pageText(main) {
    var copy = main.cloneNode(true);
    copy.querySelectorAll("input, textarea, select, button, script, style, noscript, svg, [hidden], [aria-hidden='true'], nav, [data-ask-panel], #dsd-ask-panel, #pac-page-ask").forEach(function (n) { n.remove(); });
    copy.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, div, section, article, summary, td, th, br, dt, dd, a, figcaption").forEach(function (n) { n.after(" "); });
    return clean(copy.textContent, PAGE_TEXT_LIMIT);
  }

  /** Bold, italic and source marks become markup; everything else stays text. */
  var INLINE = /(\*\*[^*]+\*\*|\[\d+(?:\s*[,;]\s*\d+)*\]|(?:^|(?<=[^\w*]))\*(?![\s*])[^*\n]+?(?<!\s)\*(?![\w*]))/;
  function inline(text, turn) {
    var out = [];
    text.split(INLINE).forEach(function (part) {
      if (!part) return;
      var mark = part.match(/^\[(\d+(?:\s*[,;]\s*\d+)*)\]$/);
      if (mark) {
        mark[1].split(/[,;]/).forEach(function (n) {
          n = n.trim();
          out.push(el("sup", null, [el("a", { href: "#pac-page-ask-source-" + turn + "-" + n, "aria-label": "Source " + n, "data-source": n, text: "[" + n + "]" })]));
        });
      } else if (part.length > 4 && part.slice(0, 2) === "**" && part.slice(-2) === "**") out.push(el("strong", null, inline(part.slice(2, -2), turn)));
      else if (part.length > 2 && part[0] === "*" && part.slice(-1) === "*") out.push(el("em", null, inline(part.slice(1, -1), turn)));
      else out.push(document.createTextNode(part));
    });
    return out;
  }
  function answerBody(text, turn) {
    var frag = document.createDocumentFragment();
    // A list may follow its lead-in line directly, or be written inline after a colon (": - first - second").
    var blocks = [];
    text.replace(/:\s+-\s+(?=\S)/g, ":\n- ").replace(/([.!?])\s+-\s+(?=[A-Z])/g, "$1\n- ").split(/\n{2,}/).forEach(function (block) {
      var run = [], kind = null;
      block.split("\n").filter(function (l) { return l.trim(); }).forEach(function (line) {
        var k = /^[-*•]\s+/.test(line) ? "ul" : /^\d+\.\s+/.test(line) ? "ol" : "p";
        if (k !== kind && run.length) { blocks.push(run.join("\n")); run = []; }
        kind = k; run.push(line);
      });
      if (run.length) blocks.push(run.join("\n"));
    });
    blocks.forEach(function (block) {
      var lines = block.split("\n").filter(function (l) { return l.trim(); });
      if (!lines.length) return;
      if (lines.every(function (l) { return /^[-*•]\s+/.test(l); })) frag.appendChild(el("ul", null, lines.map(function (l) { return el("li", null, inline(l.replace(/^[-*•]\s+/, ""), turn)); })));
      else if (lines.every(function (l) { return /^\d+\.\s+/.test(l); })) frag.appendChild(el("ol", null, lines.map(function (l) { return el("li", null, inline(l.replace(/^\d+\.\s+/, ""), turn)); })));
      else if (/^#{1,3}\s+/.test(block)) frag.appendChild(el("h3", null, inline(block.replace(/^#{1,3}\s+/, ""), turn)));
      else frag.appendChild(el("p", null, inline(block, turn)));
    });
    return frag;
  }
  /** A source's name: its site and title, or the site alone when the search gave no other title. */
  function sourceName(c) {
    var title = String(c.title || "").replace(/^Web:\s*/, "").trim(), site = String(c.parentTitle || "").trim();
    if (!site || title.toLowerCase() === site.toLowerCase()) return title || site;
    return site + " › " + title;
  }
  var isWeb = function (c) { return /^web-\d+$/.test(c.slug || "") && /^https?:\/\//.test(c.sourceUrl || ""); };
  var sourceHref = function (c) { return isWeb(c) ? c.sourceUrl : (typeof c.href === "string" && c.href.charAt(0) === "/" && c.href.charAt(1) !== "/" ? c.href : "/r/" + encodeURIComponent(c.slug || "")); };
  var spokenText = function (text) { return text.replace(/\s*\[\d+(?:\s*[,;]\s*\d+)*\]/g, "").replace(/[*_#`>]/g, "").replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim().slice(0, 4000); };

  /** Plays an answer in Kelly's voice, one clip after another. */
  function readAloud(text, signal) {
    return fetch("/api/ask/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: spokenText(text) }), signal: signal }).then(function (reply) {
      if (!reply.ok || !reply.body) throw new Error("voice unavailable");
      var reader = reply.body.getReader(), decoder = new TextDecoder(), pending = "", queue = Promise.resolve();
      function play(b64) {
        return new Promise(function (resolve, reject) {
          if (signal.aborted) return resolve();
          var bytes = Uint8Array.from(atob(b64), function (ch) { return ch.charCodeAt(0); });
          var url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
          var audio = new Audio(url);
          var done = function () { URL.revokeObjectURL(url); resolve(); };
          audio.onended = done; audio.onpause = done; audio.onerror = function () { URL.revokeObjectURL(url); reject(new Error("audio failed")); };
          signal.addEventListener("abort", function () { audio.pause(); }, { once: true });
          audio.play().catch(reject);
        });
      }
      function pump() {
        return reader.read().then(function (r) {
          if (r.done || signal.aborted) return queue;
          pending += decoder.decode(r.value, { stream: true });
          var at;
          while ((at = pending.indexOf("\n\n")) >= 0) {
            var line = pending.slice(0, at).split("\n").filter(function (l) { return l.indexOf("data:") === 0; })[0];
            pending = pending.slice(at + 2);
            if (!line) continue;
            var packet = JSON.parse(line.slice(5));
            if (packet.error) throw new Error("voice could not finish");
            if (packet.audio) { var clip = packet.audio; queue = queue.then(function () { return play(clip); }); }
          }
          return pump();
        });
      }
      return pump();
    });
  }

  function Recognition() { return window.SpeechRecognition || window.webkitSpeechRecognition; }

  function build() {
    var turns = [], busy = false, recognition = null, playing = null, readingIndex = -1;
    var root = el("section", { id: "pac-page-ask", class: "pac-page-ask", "data-ask-panel": true, "aria-labelledby": "pac-page-ask-title" });
    var heading = el("h2", { id: "pac-page-ask-title", text: "Ask about this page" });
    var box = el("textarea", { id: "pac-page-ask-question", rows: "2", maxlength: "2000", placeholder: "Ask about this page. Leave out names and case details." });
    var label = el("label", { for: "pac-page-ask-question", class: "pac-sr-only", text: "Ask about this page" });
    var mic = Recognition() ? el("button", { type: "button", class: "pac-page-ask-icon", "aria-pressed": "false", "aria-label": "Dictate", title: "Dictate" }, [icon("mic")]) : null;
    var send = el("button", { type: "submit", class: "pac-page-ask-icon pac-page-ask-send", "aria-label": "Send", title: "Send" }, [icon("send")]);
    var form = el("form", { class: "pac-page-ask-composer" }, [label, box, el("span", { class: "pac-page-ask-icons" }, [mic, send])]);
    var status = el("p", { class: "pac-sr-only", role: "status", "aria-live": "polite" });
    var error = el("p", { class: "pac-page-ask-error", role: "alert", hidden: true });
    var log = el("div", { class: "pac-page-ask-log", role: "log", "aria-label": "Conversation about this page", hidden: true });
    root.append(heading, form, status, error, log);

    function showError(message) { error.textContent = message || ""; error.hidden = !message; }
    function stopDictation() { if (recognition) { var r = recognition; recognition = null; try { r.stop(); } catch (e) {} } if (mic) { mic.setAttribute("aria-pressed", "false"); mic.setAttribute("aria-label", "Dictate"); mic.replaceChildren(icon("mic")); } box.placeholder = "Ask about this page. Leave out names and case details."; }
    function stopReading() { if (playing) { playing.abort(); playing = null; } readingIndex = -1; render(); }

    if (mic) mic.addEventListener("click", function () {
      if (recognition) { stopDictation(); return; }
      var Impl = Recognition(); if (!Impl) return;
      showError("");
      var before = box.value.trim(), finalText = "", r = new Impl();
      recognition = r;
      r.lang = navigator.language || "en-US"; r.continuous = true; r.interimResults = true;
      r.onresult = function (event) {
        var interim = "";
        for (var i = event.resultIndex; i < event.results.length; i++) { var res = event.results[i]; if (res.isFinal) finalText += res[0].transcript; else interim += res[0].transcript; }
        box.value = ((before ? before + " " : "") + (finalText + interim).trim()).slice(0, 2000);
      };
      r.onerror = function (event) { if (event.error === "not-allowed" || event.error === "service-not-allowed") showError("Allow microphone access for this site to dictate your question."); stopDictation(); };
      r.onend = function () { if (recognition === r) stopDictation(); };
      r.start();
      mic.setAttribute("aria-pressed", "true"); mic.setAttribute("aria-label", "Stop dictation"); mic.replaceChildren(icon("stop"));
      box.placeholder = "Listening…";
    });

    function render() {
      log.hidden = !turns.length;
      log.setAttribute("aria-busy", busy ? "true" : "false");
      log.replaceChildren();
      turns.forEach(function (turn, i) {
        var reply = el("div", { class: "pac-page-ask-reply" });
        if (turn.answer) reply.appendChild(answerBody(turn.answer, i)); else reply.appendChild(el("p", { class: "pac-page-ask-thinking", text: "Thinking…" }));
        if (turn.done) {
          var reading = readingIndex === i;
          reply.appendChild(el("div", { class: "pac-page-ask-tools" }, [el("button", { type: "button", class: "pac-page-ask-icon", "aria-pressed": reading ? "true" : "false", "aria-label": reading ? "Stop reading aloud" : "Read aloud", title: reading ? "Stop" : "Read aloud", onclick: function () { toggleRead(i); } }, [icon(reading ? "stop" : "speaker")])]));
          if (turn.followUps.length && i === turns.length - 1 && !busy) reply.appendChild(el("div", { class: "pac-page-ask-next", role: "group", "aria-label": "Next questions" }, turn.followUps.map(function (f) { return el("button", { type: "button", text: f, onclick: function () { box.value = f; ask(f); } }); })));
          if (turn.citations.length) {
            var list = el("ol", null, turn.citations.map(function (c) {
              var web = isWeb(c);
              return el("li", { id: "pac-page-ask-source-" + i + "-" + c.n, value: String(c.n) }, [el("a", { href: sourceHref(c), target: web ? "_blank" : null, rel: web ? "noopener noreferrer" : null, text: sourceName(c) }), web ? el("span", { class: "pac-page-ask-web", text: " (web)" }) : null]);
            }));
            reply.appendChild(el("details", { class: "pac-page-ask-sources" }, [el("summary", { text: "Sources (" + turn.citations.length + ")" }), list]));
          }
        }
        log.appendChild(el("article", { class: "pac-page-ask-turn" }, [el("p", { class: "pac-page-ask-you", text: turn.question }), reply]));
      });
    }

    log.addEventListener("click", function (event) {
      var link = event.target.closest && event.target.closest("a[data-source]");
      if (!link) return;
      var target = document.getElementById(link.getAttribute("href").slice(1));
      if (!target) return;
      event.preventDefault();
      var panel = target.closest("details"); if (panel) panel.open = true;
      target.scrollIntoView({ block: "nearest" });
      target.classList.add("pac-page-ask-flash"); setTimeout(function () { target.classList.remove("pac-page-ask-flash"); }, 1600);
    });

    function toggleRead(i) {
      var same = readingIndex === i;
      stopReading();
      if (same) return;
      var controller = new AbortController();
      playing = controller; readingIndex = i; render();
      readAloud(turns[i].answer, controller.signal)
        .catch(function () { if (!controller.signal.aborted) showError("This answer couldn't be read aloud right now. The written answer is here."); })
        .then(function () { if (playing === controller) { playing = null; readingIndex = -1; render(); } });
    }

    function ask(asked) {
      var q = clean(asked != null ? asked : box.value, 2000);
      if (!q || busy) return;
      stopDictation(); stopReading();
      busy = true; send.setAttribute("aria-disabled", "true"); showError(""); status.textContent = "Thinking…";
      var main = root.closest("main") || document.querySelector("main");
      var screen = main ? { path: location.pathname.slice(0, 300), title: clean((main.querySelector("h1") || {}).textContent || document.title.split(" | ")[0], 300), text: pageText(main) } : undefined;
      var earlier = turns.slice();
      var turn = { question: q, answer: "", citations: [], followUps: [], done: false };
      turns = earlier.concat([turn]); render();
      var written = "", finished = false;
      function handle(line) {
        if (!line.trim()) return;
        var e = JSON.parse(line);
        if (e.type === "text") { written += e.delta; turn.answer = written.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0]; render(); }
        else if (e.type === "restart") { written = ""; turn.answer = ""; render(); }
        else if (e.type === "done") {
          finished = true;
          turn.answer = String(e.answer != null ? e.answer : written);
          turn.citations = Array.isArray(e.citations) ? e.citations : [];
          turn.followUps = Array.isArray(e.followUps) ? e.followUps.filter(function (f) { return typeof f === "string"; }).slice(0, 3) : [];
          turn.done = true;
        } else if (e.type === "error") throw new Error(e.error || "An answer could not be completed. Please try again.");
      }
      fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" },
        body: JSON.stringify({ question: q, history: earlier.slice(-3).map(function (t) { return { question: t.question, answer: t.answer.slice(0, 12000) }; }), screen: screen }) })
        .then(function (response) {
          if (!response.ok || !response.body) return response.json().catch(function () { return {}; }).then(function (b) { throw new Error(b.error || "An answer could not be completed. Please try again."); });
          var reader = response.body.getReader(), decoder = new TextDecoder(), pending = "";
          function pump() {
            return reader.read().then(function (r) {
              if (r.done) { if (pending.trim()) handle(pending); return; }
              pending += decoder.decode(r.value, { stream: true });
              var at;
              while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at)); pending = pending.slice(at + 1); }
              return pump();
            });
          }
          return pump();
        })
        .then(function () {
          if (!finished) throw new Error("An answer could not be completed. Please try again.");
          box.value = ""; status.textContent = "Answer ready.";
        })
        .catch(function (e) {
          turns = earlier;
          status.textContent = "";
          showError(e && e.message ? e.message : "An answer could not be completed. Please try again.");
        })
        .then(function () { busy = false; send.removeAttribute("aria-disabled"); render(); });
    }

    form.addEventListener("submit", function (event) { event.preventDefault(); ask(); });
    box.addEventListener("keydown", function (event) { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); ask(); } });

    root.reset = function () { stopDictation(); stopReading(); turns = []; box.value = ""; showError(""); status.textContent = ""; render(); };
    return root;
  }

  var panel = null, shownFor = null;
  /** Keeps the panel at the end of the current page's main content, and clears it when the page changes. */
  function place() {
    var path = location.pathname;
    var main = document.querySelector("main");
    var wanted = main && path !== "/" && !WITHOUT.test(path) && !main.querySelector("[data-ask-panel]:not(#pac-page-ask)");
    if (!wanted) { if (panel && panel.isConnected) panel.remove(); return; }
    if (!panel) panel = build();
    if (shownFor !== null && shownFor !== path) panel.reset();
    shownFor = path;
    if (panel.parentNode !== main || main.lastElementChild !== panel) main.appendChild(panel);
  }

  /** The page's own script must finish setting up the page first, so the panel is added after it. */
  function hydrated(main) { return Object.keys(main).some(function (k) { return k.indexOf("__reactFiber") === 0 || k.indexOf("__reactContainer") === 0; }); }
  var waited = 0;
  function start() {
    var main = document.querySelector("main");
    var framework = document.querySelector("script[src*='/_next/']");
    if (main && framework && !hydrated(main) && waited < 15000) { waited += 200; setTimeout(start, 200); return; }
    place();
    setInterval(place, 600);
  }
  if (document.readyState === "complete") setTimeout(start, 0); else window.addEventListener("load", function () { setTimeout(start, 0); });
  window.__pacPageAskForTests = { pageText: pageText, spokenText: spokenText, isWeb: isWeb };
})();
