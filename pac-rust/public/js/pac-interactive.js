(function () {
  "use strict";

  // Mobile menu toggle
  const menuBtn = document.getElementById("site-menu-btn");
  const nav = document.getElementById("site-nav");
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // Interactive 12-scenario practice buttons
  document.querySelectorAll(".scenario-choice-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.getAttribute("data-scenario");
      const fit = btn.getAttribute("data-fit");
      const fb = btn.getAttribute("data-feedback");
      const lens = btn.getAttribute("data-lens");
      const box = document.getElementById("feedback-" + sid);
      if (!box) return;
      const fitLabel =
        fit === "strongest"
          ? "Strongest fit"
          : fit === "partial"
          ? "Partial fit — worth refining"
          : "Common trap to watch for";
      box.innerHTML = "";
      const p1 = document.createElement("p");
      const strong = document.createElement("strong");
      strong.textContent = fitLabel + ": ";
      p1.appendChild(strong);
      p1.appendChild(document.createTextNode(fb || ""));
      box.appendChild(p1);
      if (lens) {
        const p2 = document.createElement("p");
        const s2 = document.createElement("strong");
        s2.textContent = "Intercultural lens: ";
        p2.appendChild(s2);
        p2.appendChild(document.createTextNode(lens));
        box.appendChild(p2);
      }
      box.style.display = "block";
    });
  });

  // Work Packet draft builder + local Working Folio
  const FOLIO_KEY = "pac.workingFolio.v1";
  function renderFolio() {
    const countEl = document.getElementById("wp-folio-count");
    const listEl = document.getElementById("wp-folio-list");
    if (!countEl || !listEl) return;
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem(FOLIO_KEY) || "[]");
    } catch (_) {}
    countEl.textContent = items.length + " saved draft(s) in this browser.";
    listEl.innerHTML = "";
    items.slice(0, 8).forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item.title + " (" + item.savedAt.slice(0, 10) + ")";
      listEl.appendChild(li);
    });
  }
  renderFolio();

  function buildDraftText(form) {
    const title = form.getAttribute("data-packet-title") || "Work Packet";
    const unit = form.getAttribute("data-unit") || "One DHS";
    const lines = [
      "# " + title,
      "Program: " + unit + " People, Access and Culture",
      "Date: " + new Date().toISOString().slice(0, 10),
      "Note: Non-PII working draft. Leave out client names and private case details.",
      "",
    ];
    form.querySelectorAll("textarea[data-field-key]").forEach((ta) => {
      const label = ta.getAttribute("data-field-label") || ta.getAttribute("data-field-key");
      const val = (ta.value || "").trim() || "(Not yet filled in)";
      lines.push("## " + label);
      lines.push(val);
      lines.push("");
    });
    lines.push("---");
    lines.push("Property of Gary Banks");
    return lines.join("\n");
  }

  document.querySelectorAll(".wp-form").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const pid = form.getAttribute("data-packet-id") || "work-packet";
      const text = buildDraftText(form);
      const pre = form.querySelector(".wp-preview");
      if (pre) {
        pre.textContent = text;
        pre.style.display = "block";
      }
      const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = pid + "-draft.md";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    const saveBtn = form.querySelector(".wp-save-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        const text = buildDraftText(form);
        let items = [];
        try {
          items = JSON.parse(localStorage.getItem(FOLIO_KEY) || "[]");
        } catch (_) {}
        items.unshift({
          id: Date.now().toString(),
          packetId: form.getAttribute("data-packet-id"),
          title: form.getAttribute("data-packet-title"),
          unit: form.getAttribute("data-unit"),
          savedAt: new Date().toISOString(),
          draft: text,
        });
        localStorage.setItem(FOLIO_KEY, JSON.stringify(items.slice(0, 25)));
        renderFolio();
        saveBtn.textContent = "Saved to browser Folio";
      });
    }
  });

  // Ask form
  const askForm = document.getElementById("pac-ask-form");
  if (askForm) {
    askForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("pac-ask-input");
      const status = document.getElementById("pac-ask-status");
      const answerBox = document.getElementById("pac-ask-answer");
      const submitBtn = document.getElementById("pac-ask-submit");
      const question = (input && input.value ? input.value : "").trim();
      if (question.length < 2) {
        status.textContent = "Enter a question of at least 2 characters.";
        return;
      }
      submitBtn.disabled = true;
      status.textContent = "Searching program resources...";
      answerBox.innerHTML = "";
      try {
        const res = await fetch("/api/ask", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ question }),
        });
        const data = await res.json();
        if (!res.ok) {
          status.textContent = data.error || "Could not complete request.";
          return;
        }
        status.textContent = "";
        const pre = document.createElement("div");
        (data.answer || "").split("\n\n").forEach((para) => {
          const p = document.createElement("p");
          p.textContent = para;
          pre.appendChild(p);
        });
        answerBox.appendChild(pre);
        if (Array.isArray(data.citations) && data.citations.length) {
          const srcDiv = document.createElement("div");
          srcDiv.className = "sources";
          const h3 = document.createElement("h2");
          h3.textContent = "Cited program resources";
          srcDiv.appendChild(h3);
          const ol = document.createElement("ol");
          data.citations.forEach((c) => {
            const li = document.createElement("li");
            const a = document.createElement("a");
            a.href = c.href;
            a.textContent = c.title;
            li.appendChild(a);
            ol.appendChild(li);
          });
          srcDiv.appendChild(ol);
          answerBox.appendChild(srcDiv);
        }
      } catch (_) {
        status.textContent = "Network error while contacting Ask.";
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  // Quality feedback buttons
  document.querySelectorAll("button[data-feedback]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const category = btn.getAttribute("data-feedback");
      const target = btn.getAttribute("data-target") || window.location.pathname;
      const status = document.getElementById("pac-feedback-status");
      try {
        const res = await fetch("/api/quality/feedback", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ context: "page", target, category }),
        });
        if (status) {
          status.textContent = res.ok
            ? "Thank you — feedback recorded."
            : "Could not record feedback right now.";
        }
      } catch (_) {
        if (status) status.textContent = "Could not record feedback right now.";
      }
    });
  });
})();
