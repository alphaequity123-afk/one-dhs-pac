/* Anonymous page counts (owner decision, 2026-12-02): the optional question "How useful was this for your work?"
   on course, resource and guidance pages, and one plain line in the footer, and on the About page, saying what is
   counted. Added once the page's own script has set up the page, so the published page is not disturbed, and kept
   in place as people move between pages. Only the answer and the page address are sent; nothing about the person. */
(function () {
  "use strict";
  if (window.__pacPulse) return;
  window.__pacPulse = true;

  var LINE = "We count anonymous page visits to improve the site, never who you are or what you finished.";
  var ABOUT = "They are not turned into a staff score or a supervisor report.";
  var PLACES = /^\/(courses|r|learn|learning|trainings|practice|minnesota-communities|topics|work|areas|one-dsd)\/[^\/]/;
  var ANSWERS = [["very", "Very useful"], ["somewhat", "Somewhat useful"], ["not_yet", "Not useful yet"]];

  function asksOn(path) { return PLACES.test(path) || path === "/equity-centered-practice" || path.indexOf("/equity-centered-practice/") === 0; }
  function answered(path) { try { return !!localStorage.getItem("pac-pulse:" + path); } catch (e) { return false; } }
  function remember(path) { try { localStorage.setItem("pac-pulse:" + path, "1"); } catch (e) {} }

  function footer() {
    var tag = document.querySelector(".pac-footer-tagline");
    if (!tag || document.querySelector(".pac-footer-privacy")) return;
    var line = document.createElement("p");
    line.className = "pac-footer-privacy";
    line.textContent = LINE;
    tag.insertAdjacentElement("afterend", line);
  }

  function about(path) {
    if (path !== "/about" || document.querySelector(".pac-about-privacy")) return;
    var paragraphs = document.querySelectorAll("main p");
    for (var i = 0; i < paragraphs.length; i++) {
      if (paragraphs[i].textContent.indexOf(ABOUT) !== -1) {
        var more = document.createElement("span");
        more.className = "pac-about-privacy";
        more.textContent = " " + LINE;
        paragraphs[i].appendChild(more);
        return;
      }
    }
  }

  function build(path) {
    var box = document.createElement("section");
    box.id = "pac-pulse";
    box.className = "pac-pulse";
    box.setAttribute("aria-labelledby", "pac-pulse-title");
    box.setAttribute("data-path", path);
    var title = document.createElement("h2");
    title.id = "pac-pulse-title";
    title.textContent = "How useful was this for your work?";
    var note = document.createElement("p");
    note.className = "pac-pulse-note";
    note.textContent = "Optional. Only your answer and this page’s address are counted, never who you are.";
    var choices = document.createElement("div");
    choices.className = "pac-pulse-choices";
    var status = document.createElement("p");
    status.className = "pac-pulse-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    ANSWERS.forEach(function (answer) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn--light";
      button.textContent = answer[1];
      button.addEventListener("click", function () {
        var buttons = choices.querySelectorAll("button");
        for (var j = 0; j < buttons.length; j++) buttons[j].disabled = true;
        status.textContent = "Sending your answer…";
        fetch("/api/quality/pulse", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ target: path, answer: answer[0] })
        }).then(function (reply) {
          if (!reply.ok) throw new Error("not saved");
          remember(path);
          choices.hidden = true;
          status.textContent = "Thank you. Your answer helps improve this page.";
        }).catch(function () {
          for (var j = 0; j < buttons.length; j++) buttons[j].disabled = false;
          status.textContent = "Your answer could not be sent just now. You can try again later.";
        });
      });
      choices.appendChild(button);
    });
    box.appendChild(title);
    box.appendChild(note);
    box.appendChild(choices);
    box.appendChild(status);
    return box;
  }

  var box = null;
  function place() {
    var path = location.pathname;
    footer();
    about(path);
    var main = document.querySelector("main");
    if (box && box.getAttribute("data-path") !== path) {
      if (box.isConnected && !box.querySelector(".pac-pulse-choices").hidden) box.remove();
      if (!box.isConnected) box = null;
    }
    if (!main || !asksOn(path) || (answered(path) && !box)) {
      if (box && box.isConnected && box.getAttribute("data-path") !== path) box.remove();
      return;
    }
    if (!box) box = build(path);
    var ask = document.getElementById("pac-page-ask");
    if (ask && ask.parentNode === main) {
      if (box.nextElementSibling !== ask) main.insertBefore(box, ask);
    } else if (box.parentNode !== main) {
      main.appendChild(box);
    }
  }

  /** The page's own script must finish setting up the page first, so these are added after it. */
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
})();
