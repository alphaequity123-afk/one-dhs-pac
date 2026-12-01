(function () {
  "use strict";
  // Printed pages show folded sections open, and return them as they were afterwards.
  var opened = [];
  window.addEventListener("beforeprint", function () {
    opened = Array.prototype.filter.call(document.querySelectorAll("main details:not([open])"), function (d) { d.open = true; return true; });
  });
  window.addEventListener("afterprint", function () { opened.forEach(function (d) { d.open = false; }); opened = []; });
  // "Save this page": a clean PDF or Word copy of the page's own content, unless the page offers its own downloads.
  var SKIP = /^\/(?:$|ask|search|manage|login|owner|share|embedded-tools)(?:\/|$)/;
  function place() {
    var main = document.querySelector("main");
    var path = location.pathname;
    var row = document.getElementById("pac-page-copy");
    if (!main || SKIP.test(path) || main.querySelector(".downloads, [aria-label^='Download or share'], [aria-label^='Download this'], [data-resource-download], .page-copy")) {
      if (row) row.remove();
      return;
    }
    if (row && row.getAttribute("data-path") === path && main.contains(row)) return;
    if (row) row.remove();
    row = document.createElement("p");
    row.id = "pac-page-copy";
    row.className = "pac-page-copy";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Save a copy of this page");
    row.setAttribute("data-path", path);
    var label = document.createElement("span");
    label.textContent = "Save this page:";
    row.appendChild(label);
    [["pdf", "PDF"], ["docx", "Word"]].forEach(function (pair) {
      var a = document.createElement("a");
      a.href = "/api/downloads/page?path=" + encodeURIComponent(path) + "&format=" + pair[0];
      a.setAttribute("download", "");
      a.textContent = pair[1];
      row.appendChild(a);
    });
    var ask = main.querySelector(".pac-page-ask, #page-ask, [data-ask-panel]");
    if (ask && ask.parentNode) ask.parentNode.insertBefore(row, ask); else main.appendChild(row);
  }
  function later() { window.setTimeout(place, 600); }
  if (document.readyState === "complete") later(); else window.addEventListener("load", later);
  // In-site moves replace the page content; the row follows the page it belongs to.
  window.setInterval(place, 1500);
  window.addEventListener("popstate", later);
})();
