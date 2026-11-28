// The families' preview (challenges.wilderland.academy). Loaded first on every page, after sample.js.
// <html data-wlp="family | page"> (set by build/build.mjs) says which kind of page this is:
// - family: the Parents site's My Children, Labs schedule and Challenges pages, run by their real code against
//   fakebase.js and the made-up Alder family in sample.js.
// - page: plain pages (Passing off at home, the voice practice page).
// On every page: the note under the bar, the current tab, and links into Explore (which needs an account) answered
// with a note instead of a sign-in page. Nothing here is real student data, and nothing leaves the browser.
(function () {
  "use strict";
  var MODE = document.documentElement.getAttribute("data-wlp") || "page";
  var P = window.WLPreview;
  function toast(t) {
    var el = document.getElementById("toast") || document.querySelector(".toast");
    if (!el) { el = document.createElement("div"); el.className = "toast wlp-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("show"); }, 3200);
  }
  window.wlPreviewToast = toast;
  // The Challenges map starts on the family's middle band (Explore starts parents on their child's band).
  window.wlBand = function () { return "2–4"; };

  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var url = String(input && input.url || input);
    // The Books site's catalog, for the book titles on a child's profile.
    if (/^(https?:\/\/[^/]+)?\/books\/?$/.test(url)) {
      var body = Object.keys(P.books).map(function (id) { return '{id:"' + id + '",t:"' + P.books[id].replace(/"/g, '\\"') + '"}'; }).join("\n");
      return Promise.resolve(new Response(body, { status: 200, headers: { "Content-Type": "text/html" } }));
    }
    // Anything that would need an account stays in the browser.
    if (/googleapis\.com|firebase|gstatic\.com|workers\.dev/.test(url)) return Promise.resolve(new Response("{}", { status: 403 }));
    return realFetch(input, init);
  };

  function note() {
    var box = document.getElementById("wl-preview"); if (!box) return;
    var first = function (sid) { return P.kids[sid].name.split(" ")[0]; };
    box.innerHTML = MODE === "family"
      ? '<div class="wlp-in"><p><b>This is what Wilderland parents see</b> when they sign in. The Alder family is made up: ' +
        first("ivy") + " in kindergarten, " + first("juniper") + " in 3rd grade and " + first("rowan") + ' in 7th<span class="wlp-long">, with made-up guides, Labs and Coaching Sessions, so you can picture following your own child’s progress</span>.</p></div>'
      : '<div class="wlp-in"><p><b>From the Wilderland Parents site,</b> as families see it once they join.</p></div>';
  }
  function tabs() {
    var path = location.pathname, cur = /^\/parents\/lifeskills\//.test(path) ? (/^#schedule/.test(location.hash) ? "lifeskills" : "children")
      : /^\/parents\/(challenges|passoff)\//.test(path) ? "lifeskills" : "";
    Array.prototype.forEach.call(document.querySelectorAll("[data-wlp-tab]"), function (a) {
      if (a.getAttribute("data-wlp-tab") === cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  // Pages that exist in the preview. Anything else on this site is part of Explore and needs an account.
  var OPEN = /^\/(index\.html)?$|^\/(challenges|preview|lifeskills)\/|^\/voice\.html$|^\/wl\.css$|^\/parents\/(lifeskills|challenges)\/(index\.html)?$|^\/parents\/passoff\/((index|log)\.html)?$/;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a || a.target === "_blank") return;
    var u; try { u = new URL(a.getAttribute("href"), location.href); } catch (x) { return; }
    if (u.origin !== location.origin || OPEN.test(u.pathname)) return;
    e.preventDefault(); e.stopPropagation();
    toast("That page is part of Explore, which needs a Wilderland account.");
  }, true);
  // My Children opens on Juniper (the app would open the first child alphabetically).
  var DEFAULT_CHILD = "#c=juniper";
  function defaultChild() {
    if (location.pathname === "/parents/lifeskills/" && (!location.hash || location.hash === "#")) history.replaceState(null, "", location.pathname + location.search + DEFAULT_CHILD);
  }
  defaultChild();
  addEventListener("hashchange", function () {
    if (location.pathname === "/parents/lifeskills/" && (!location.hash || location.hash === "#")) { location.replace(DEFAULT_CHILD); return; }
    tabs();
  });
  document.addEventListener("DOMContentLoaded", function () { note(); tabs(); });
})();
