// The families' preview (challenges.wilderland.academy). Loaded first on every page, after sample.js.
// <html data-wlp="student | family | page"> (set by build/build.mjs) says which kind of page this is:
// - student: the student Challenges page. A made-up student is "signed in" in the grade the visitor picks, so My
//   progress, ranks and the Crew board draw exactly as for a real student (progress.js runs unchanged; its Firestore
//   reads are answered here from sample.js). Mr. Fox, the student AI coach, is explained instead of opened.
// - family: the Parents site's My Children, Labs schedule and Challenges pages, run by their real code against
//   fakebase.js and the made-up Alder family.
// - page: plain Parents pages (Passing off at home, Mr. Fox for families).
// On every page: the note under the bar, the current tab, and links into Explore (which needs an account) answered
// with a note instead of a sign-in page. Nothing here is real student data, and nothing leaves the browser.
(function () {
  "use strict";
  var MODE = document.documentElement.getAttribute("data-wlp") || "page";
  var P = window.WLPreview;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function toast(t) {
    var el = document.getElementById("toast") || document.querySelector(".toast");
    if (!el) { el = document.createElement("div"); el.className = "toast wlp-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("show"); }, 3200);
  }
  window.wlPreviewToast = toast;
  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  function reply(body, type) { return Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers: { "Content-Type": type || "application/json" } })); }

  // ---------- the student page ----------
  var GRADES = [
    { as: "K-1", label: "K–1", sid: "ivy" }, { as: "2-4", label: "2–4", sid: "juniper" },
    { as: "5-6", label: "5–6", sid: "wren" }, { as: "7-8", label: "7–8", sid: "rowan" }
  ];
  var want = (/[?&]as=([^&#]+)/.exec(location.search) || [])[1] || store("wlp-as") || "2-4";
  var G = GRADES.filter(function (g) { return g.as === want; })[0] || GRADES[1];
  var KID = P.kids[G.sid];
  if (MODE === "student") {
    store("wlp-as", G.as);
    var role = { role: "student", band: KID.band, grade: KID.grade, sid: G.sid };
    window.wlRole = role;
    window.wlFirebase = { auth: { currentUser: { uid: G.sid, displayName: KID.name, getIdToken: function () { return Promise.resolve("preview"); } } } };
    window.wlAuthState = { ready: true, user: window.wlFirebase.auth.currentUser };
    document.addEventListener("DOMContentLoaded", function () { document.dispatchEvent(new CustomEvent("wl-role", { detail: role })); });
  }
  if (MODE === "family") window.wlBand = function () { return "2–4"; };

  // Firestore's REST format (what progress.js reads), answered from sample.js.
  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "string") return { stringValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "boolean") return { booleanValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    var f = {}; Object.keys(v).forEach(function (k) { f[k] = enc(v[k]); }); return { mapValue: { fields: f } };
  }
  function restDoc(path, o) { var f = {}; Object.keys(o).forEach(function (k) { f[k] = enc(o[k]); }); return { name: "projects/preview/databases/(default)/documents/" + path, fields: f }; }
  function list(D, base) {
    var depth = base.split("/").length + 1;
    return Object.keys(D).filter(function (p) { return p.indexOf(base + "/") === 0 && p.split("/").length === depth; }).map(function (p) { return restDoc(p, D[p]); });
  }
  window.fetch = function (input, init) {
    var url = String(input && input.url || input), method = (init && init.method || "GET").toUpperCase();
    if (/^https:\/\/firestore\.googleapis\.com\//.test(url)) {
      var d = P.data(); if (!d) return Promise.resolve(new Response("{}", { status: 503 }));
      var D = d.docs, p = url.replace(/^.*\/documents\/?/, "").split("?")[0];
      if (/:runQuery$/.test(p)) return reply([]);
      if (method === "PATCH") {
        try {
          var w = (JSON.parse(init.body).fields.working.arrayValue.values || []).map(function (x) { return x.stringValue; });
          if (D[p]) D[p].working = w;
          var m = /^lsBoard\/([^/]+)$/.exec(p); if (m) P.saveWorking(m[1], w);
        } catch (e) { }
        return reply({});
      }
      if (D[p]) return reply(restDoc(p, D[p]));
      var docs = list(D, p);
      if (docs.length || /^(lsBoard|lsStudents\/[^/]+\/entries)$/.test(p)) return reply({ documents: docs });
      return Promise.resolve(new Response("{}", { status: 404 }));
    }
    // The Books site's catalog, for the book titles on a child's profile.
    if (/^(https?:\/\/[^/]+)?\/books\/?$/.test(url)) {
      return reply(Object.keys(P.books).map(function (id) { return '{id:"' + id + '",t:"' + P.books[id].replace(/"/g, '\\"') + '"}'; }).join("\n"), "text/html");
    }
    // Anything else that would need an account stays in the browser too.
    if (/googleapis\.com|firebase|gstatic\.com|workers\.dev/.test(url)) return Promise.resolve(new Response("{}", { status: 403 }));
    return realFetch(input, init);
  };

  // ---------- Mr. Fox, explained (student page) ----------
  function el(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; }
  var fox = null;
  function openFox() {
    if (!fox) {
      fox = el('<dialog class="sheet wlp-fox" aria-labelledby="wlp-fox-title"><div class="sheet-inner">' +
        '<div class="sheet-head"><h2 id="wlp-fox-title"><span aria-hidden="true">🦊</span> Mr. Fox, the student AI coach</h2>' +
        '<button class="icon-btn" type="button" data-wlp-close aria-label="Close"><svg class="ic" aria-hidden="true"><use href="/challenges/icons.svg#i-x"/></svg></button></div>' +
        '<div class="sheet-sec"><p>Students in grades 2 to 8 can open Mr. Fox from any challenge to make a plan, practice, or get unstuck. Here is how it works:</p><ul class="wlp-list">' +
        "<li>It asks questions and gives hints. It won’t do the challenge for them, and it can’t pass them. Only a guide can.</li>" +
        "<li>For now, it doesn’t help with academic work.</li>" +
        "<li>Guides can read every conversation, and anything worrying sends staff an alert.</li>" +
        "<li>It teaches good AI habits as it goes, like checking what it says.</li></ul>" +
        '<p class="muted">The coach is turned off in this preview. Students in K–1 don’t use it; their challenges are led by a guide.</p></div>' +
        '<div class="sheet-actions"><a class="btn" href="/parents/ai/">How Mr. Fox keeps students safe</a><button class="btn ghost" type="button" data-wlp-close>Close</button></div></div></dialog>');
      document.body.appendChild(fox);
      fox.addEventListener("click", function (e) { if (e.target === fox || e.target.closest("[data-wlp-close]")) fox.close(); });
    }
    if (!fox.open) fox.showModal();
  }
  if (MODE === "student") window.WLCoach = { open: openFox, close: function () { if (fox && fox.open) fox.close(); } };

  // ---------- the note under the bar, the current tab, links that need an account ----------
  function note() {
    var box = document.getElementById("wl-preview"); if (!box) return;
    var first = function (sid) { return P.kids[sid].name.split(" ")[0]; };
    if (MODE === "student") {
      box.innerHTML = '<div class="wlp-in"><p><b>This is the page Wilderland students use</b> to find, plan and track their Life Skills challenges<span class="wlp-long">, ' +
        "rebuilt every night from the real one</span>. " + first(G.sid) + ' and the crew are made-up students<span class="wlp-long">, so you can see how progress, ranks and the crew board look</span>.</p>' +
        '<div class="wlp-pick" role="group" aria-label="See it as a student in grades"><span>See it as a student in grades</span>' +
        GRADES.map(function (g) { return '<a class="chip" href="/?as=' + g.as + location.hash + '" aria-pressed="' + (g.as === G.as) + '">' + g.label + "</a>"; }).join("") + "</div></div>";
    } else if (MODE === "family") {
      box.innerHTML = '<div class="wlp-in"><p><b>This is what Wilderland parents see</b> when they sign in. The Alder family is made up: ' +
        first("ivy") + " in kindergarten, " + first("juniper") + " in 3rd grade and " + first("rowan") + ' in 7th<span class="wlp-long">, with made-up guides, Labs and Summit Sessions, so you can picture following your own child’s progress</span>.</p>' +
        '<div class="wlp-pick" role="group" aria-label="Open a child"><span>Open</span>' +
        ["ivy", "juniper", "rowan"].map(function (s) { return '<a class="chip" href="/parents/lifeskills/#c=' + s + '">' + first(s) + "</a>"; }).join("") +
        '<a class="chip" href="/parents/lifeskills/#schedule">Labs schedule</a></div></div>';
    } else {
      box.innerHTML = '<div class="wlp-in"><p><b>From the Wilderland Parents site,</b> as families see it once they join.</p></div>';
    }
  }
  function tabs() {
    var path = location.pathname, hash = location.hash, cur = path === "/" || path === "/index.html" || /^\/challenges\//.test(path) ? "student"
      : /^\/parents\/lifeskills\//.test(path) ? (/^#schedule/.test(hash) ? "lifeskills" : "children")
      : /^\/parents\/(challenges|passoff)\//.test(path) ? "lifeskills" : /^\/parents\/ai\//.test(path) ? "fox" : "";
    Array.prototype.forEach.call(document.querySelectorAll("[data-wlp-tab]"), function (a) {
      if (a.getAttribute("data-wlp-tab") === cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".wlp-pick a[href*='#']"), function (a) {
      var h = a.getAttribute("href"); if (h.indexOf("/parents/lifeskills/") === 0) a.setAttribute("aria-pressed", String(path === "/parents/lifeskills/" && h.slice(h.indexOf("#")) === (hash || "#c=" + "ivy")));
    });
  }
  // Pages that exist in the preview. Anything else on this site is part of Explore and needs an account.
  var OPEN = /^\/(index\.html)?$|^\/(challenges|preview|lifeskills)\/|^\/voice\.html$|^\/wl\.css$|^\/parents\/(lifeskills|challenges|ai)\/(index\.html)?$|^\/parents\/passoff\/((index|log)\.html)?$/;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a || a.target === "_blank") return;
    var u; try { u = new URL(a.getAttribute("href"), location.href); } catch (x) { return; }
    if (u.origin !== location.origin || OPEN.test(u.pathname)) return;
    e.preventDefault(); e.stopPropagation();
    toast("That page is part of Explore, which needs a Wilderland account.");
  }, true);
  addEventListener("hashchange", tabs);
  document.addEventListener("DOMContentLoaded", function () {
    note(); tabs();
    // Mark the made-up parts of the student page as samples once progress.js has drawn them.
    function label() {
      [["progress-title", "Sample student"], ["crew-title", "Made-up crew"]].forEach(function (x) {
        var h = document.getElementById(x[0]);
        if (h && !h.querySelector(".wlp-sample")) h.insertAdjacentHTML("beforeend", ' <span class="wlp-sample">' + x[1] + "</span>");
      });
    }
    ["progress", "crew"].forEach(function (id) { var s = document.getElementById(id); if (s) new MutationObserver(label).observe(s, { childList: true }); });
    label();
  });
})();
