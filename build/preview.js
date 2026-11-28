// The families' preview of the student Challenges page (challenges.wilderland.academy).
// Loaded before the page's own scripts. It stands in for everything that needs a school account:
// - a made-up student, Juniper, "signed in" in the grade the visitor picks, so My progress, ranks and the Crew board
//   draw exactly as they do for a real student (progress.js runs unchanged; its Firestore reads are answered here,
//   from sample data, and nothing leaves the browser);
// - Mr. Fox, the student AI coach, explained instead of opened;
// - links into Explore (which needs an account) answered with a note instead of a sign-in page.
// Nothing here is real student data. Built into the site by build/build.mjs.
(function () {
  "use strict";
  var GRADES = [
    { as: "K-1", label: "K–1", band: "K–1", grade: "1" },
    { as: "2-4", label: "2–4", band: "2–4", grade: "3" },
    { as: "5-6", label: "5–6", band: "5–8", grade: "6" },
    { as: "7-8", label: "7–8", band: "5–8", grade: "7" }
  ];
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var want = (/[?&]as=([^&#]+)/.exec(location.search) || [])[1] || store("wlp-as") || "2-4";
  var P = GRADES.filter(function (g) { return g.as === want; })[0] || GRADES[1];
  store("wlp-as", P.as);
  var NAME = "Juniper Sample", SID = "sample";

  // ---------- a stand-in sign-in for progress.js ----------
  var role = { role: "student", band: P.band, grade: P.grade, sid: SID };
  window.wlRole = role;
  window.wlFirebase = { auth: { currentUser: { uid: SID, displayName: NAME, getIdToken: function () { return Promise.resolve("preview"); } } } };
  window.wlAuthState = { ready: true, user: window.wlFirebase.auth.currentUser };
  document.addEventListener("DOMContentLoaded", function () {
    document.dispatchEvent(new CustomEvent("wl-role", { detail: role }));
  });

  // ---------- sample data, made from the real challenge list so it never points at a retired challenge ----------
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function weekday(d) { while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1); return d; }
  function schoolDays(from, to) { var out = [], d = new Date(from); while (d <= to) { if (d.getDay() > 0 && d.getDay() < 6) out.push(new Date(d)); d.setDate(d.getDate() + 1); } return out; }
  var today = new Date(); today.setHours(12, 0, 0, 0);
  var yStart = new Date(today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1, 7, 25, 12);   // school starts late August
  var lastYear = schoolDays(new Date(yStart.getFullYear() - 1, 8, 1, 12), new Date(yStart.getFullYear(), 4, 25, 12));
  var yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  var thisYear = schoolDays(new Date(yStart.getFullYear(), 8, 2, 12), yesterday);

  // How far along each sample student is: credits from earlier years, and passes this year by life skill.
  var PLAN = {
    "K-1": { past: 6, now: ["NL", "NL", "FE", "EN", "SG"] },
    "2-4": { past: 5, now: ["EN", "EN", "NL", "NL", "FE", "SP"] },
    "5-6": { past: 13, now: ["NL", "NL", "SG", "EN", "FE", "AI"], epic: true },
    "7-8": { past: 27, now: ["NL", "EN", "EN", "VC", "SP", "FE", "CG"], epic: true }
  }[P.as];
  var CREW = ["Rowan T.", "Maya L.", "Theo B.", "Ivy R.", "Ezra K.", "Hazel M.", "Owen D.", "Lila P.", "Sam W.", "Nora G.", "Jonah F.", "Ava C.", "Miles H.", "Quinn S.", "Elsie V.", "Arlo N.", "Wren J.", "Cal O."];
  var data = null;
  function build() {
    if (data) return data;
    var W = window.WL; if (!W) return null;
    var comps = W.comps, skillOf = function (c) { return comps[c.c] && comps[c.c].k; };
    function pool(band, sub) {
      return W.ch.filter(function (c) { return c.b === band && (!sub || c.gr === "5–8" || c.gr === sub); })
        .sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    }
    var sub = P.band === "5–8" ? (P.as === "5-6" ? "5–6" : "7–8") : null;
    var mine = pool(P.band, sub), used = {};
    function pick(k, n, epic) {
      var list = mine.filter(function (c) { return !used[c.id] && (!k || skillOf(c) === k) && (epic ? c.z === "Epic" : c.z !== "Epic"); });
      var c = list[(n * 7) % (list.length || 1)];
      if (!c) list = mine.filter(function (x) { return !used[x.id] && x.z !== "Epic"; }), c = list[(n * 7) % (list.length || 1)];
      if (c) used[c.id] = 1;
      return c;
    }
    var entries = [], n = 0;
    function pass(c, day) { if (!c || !day) return; entries.push({ id: "e" + (++n), cid: c.id, result: "pass", date: iso(day), credits: c.cr || 1, created: day.getTime() }); }
    // Earlier years: one challenge at a time from across the skills.
    var keys = W.skills.map(function (s) { return s.k; }), credits = 0, i = 0;
    while (credits < PLAN.past && i < 60) {
      var c = pick(keys[i % keys.length], i);
      if (c) { pass(c, lastYear[Math.floor((i + 0.5) * lastYear.length / (PLAN.past + 1)) % lastYear.length]); credits += c.cr || 1; }
      i++;
    }
    // This year, spread over the school days so far (fewer early in the year).
    var now = PLAN.now.slice(0, Math.max(0, Math.min(PLAN.now.length, Math.floor(thisYear.length / 6))));
    if (PLAN.epic && now.length > 2) now[1] = "EPIC";
    now.forEach(function (k, j) {
      var c = k === "EPIC" ? (pick(null, j, true) || pick(null, j)) : pick(k, j + 3);
      pass(c, thisYear[Math.floor((j + 1) * thisYear.length / (now.length + 1))]);
    });
    // One not yet, with what to practice taken from the challenge's own steps.
    var ny = pick("CG", 2) || pick(null, 5), notyet = null;
    if (ny && thisYear.length > 3) {
      var day = thisYear[thisYear.length - 3], retry = new Date(day); retry.setDate(retry.getDate() + 10); weekday(retry);
      var how = ny.how || [], step = how.length > 1 ? how.length - 2 : 0;
      notyet = { id: "e" + (++n), cid: ny.id, result: "notyet", date: iso(day), created: day.getTime(),
        missing: "Close, but not every part of the standard was there on the day.",
        practice: how[step] ? "Step " + (step + 1) + ": " + how[step] : "Go back over the steps with your guide.",
        retry: iso(retry) };
      entries.push(notyet);
    }
    var next = pick("SP", 4) || pick(null, 9);
    var working = [ny, next].filter(Boolean).map(function (c) { return c.id; });
    try { var saved = JSON.parse(store("wlp-working-" + P.as) || "null"); if (saved && saved.every(function (id) { return W.ch.some(function (c) { return c.id === id; }); })) working = saved; } catch (e) { }
    var passes = entries.filter(function (e) { return e.result === "pass"; });
    var trail = passes.reduce(function (s, e) { return s + e.credits; }, 0);
    var boards = [{ id: SID, name: "Juniper S.", band: P.band, credits: trail, working: working,
      passed: passes.map(function (e) { return { c: e.cid, d: e.date }; }) }];
    // The crew: made-up classmates in this band and every older one (a student can look up, never down).
    var bands = ["K–1", "2–4", "5–8"].slice(["K–1", "2–4", "5–8"].indexOf(P.band)), who = 0;
    bands.forEach(function (b, bi) {
      var pl = pool(b), recent = thisYear.length ? thisYear : lastYear;
      for (var m = 0; m < 6 && pl.length; m++, who++) {
        var at = function (x) { return pl[(who * 11 + x * 5) % pl.length]; };
        var cr = b === "K–1" ? 0 : [3, 7, 12, 18, 25, 34][(m + bi) % 6] + (b === "5–8" ? 8 : 0);
        var pd = [0, 1, 2, 3].slice(0, 2 + (m % 3)).map(function (x) {
          var d = recent[Math.max(0, recent.length - 1 - ((who * 3 + x * 7) % Math.min(recent.length, 40)))];
          return { c: at(x).id, d: iso(d) };
        });
        boards.push({ id: "crew" + who, name: CREW[who % CREW.length], band: b, credits: b === "K–1" ? pd.length : cr,
          working: [at(5).id, at(6).id].slice(0, 1 + (m % 2)), passed: pd });
      }
    });
    data = { me: { name: NAME, band: P.band, grade: P.grade }, entries: entries, boards: boards };
    return data;
  }

  // ---------- Firestore's REST format, answered locally ----------
  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "string") return { stringValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "boolean") return { booleanValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    return { mapValue: { fields: fields(v) } };
  }
  function fields(o) { var f = {}; Object.keys(o).forEach(function (k) { if (k !== "id") f[k] = enc(o[k]); }); return f; }
  var ROOT = "projects/preview/databases/(default)/documents";
  function doc(path, o) { return { name: ROOT + path + "/" + o.id, fields: fields(o) }; }
  function reply(body) { return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })); }
  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var url = String(input && input.url || input);
    if (!/^https:\/\/firestore\.googleapis\.com\//.test(url)) {
      // Anything else that would need an account stays in the browser too.
      if (/googleapis\.com|firebase|workers\.dev/.test(url)) return Promise.resolve(new Response("{}", { status: 403 }));
      return realFetch(input, init);
    }
    var d = build(); if (!d) return Promise.resolve(new Response("{}", { status: 503 }));
    var p = url.replace(/^.*\/documents/, "").split("?")[0], method = (init && init.method || "GET").toUpperCase();
    if (p === "/lsStudents/" + SID) return reply(doc("/lsStudents", Object.assign({ id: SID }, d.me)));
    if (p === "/lsStudents/" + SID + "/entries") return reply({ documents: d.entries.map(function (e) { return doc("/lsStudents/" + SID + "/entries", e); }) });
    if (p === "/lsBoard" && method === "GET") return reply({ documents: d.boards.map(function (b) { return doc("/lsBoard", b); }) });
    if (p === "/lsBoard/" + SID && method === "PATCH") {
      try {
        var w = JSON.parse(init.body).fields.working.arrayValue.values || [];
        d.boards[0].working = w.map(function (x) { return x.stringValue; });
        store("wlp-working-" + P.as, JSON.stringify(d.boards[0].working));
      } catch (e) { }
      return reply({});
    }
    if (/:runQuery$/.test(p)) return reply([]);
    return Promise.resolve(new Response("{}", { status: 404 }));
  };

  // ---------- Mr. Fox, explained ----------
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
        '<div class="sheet-actions"><button class="btn" type="button" data-wlp-close>Got it</button></div></div></dialog>');
      document.body.appendChild(fox);
      fox.addEventListener("click", function (e) { if (e.target === fox || e.target.closest("[data-wlp-close]")) fox.close(); });
    }
    if (!fox.open) fox.showModal();
  }
  window.WLCoach = { open: openFox, close: function () { if (fox && fox.open) fox.close(); } };

  // ---------- the note under the bar, the grade picker, and links that need an account ----------
  function toast(t) {
    var el = document.getElementById("toast"); if (!el) return;
    el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("show"); }, 3200);
  }
  function note() {
    var box = document.getElementById("wl-preview"); if (!box) return;
    box.innerHTML = '<div class="wlp-in"><p><b>This is the page Wilderland students use</b> to find, plan and track their Life Skills challenges<span class="wlp-long">, ' +
      'rebuilt every night from the real one</span>. Juniper and the crew are made-up students<span class="wlp-long">, so you can see how progress, ranks and the crew board look</span>.</p>' +
      '<div class="wlp-pick" role="group" aria-label="See it as a student in grades"><span>See it as a student in grades</span>' +
      GRADES.map(function (g) { return '<a class="chip" href="?as=' + g.as + location.hash + '" aria-pressed="' + (g.as === P.as) + '"' + (g.as === P.as ? ' aria-current="true"' : "") + ">" + g.label + "</a>"; }).join("") +
      "</div></div>";
  }
  var OPEN = /^\/(challenges\/(?!index\.html)|preview\/|voice\.html|wl\.css)|^\/$/;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    if (a.closest(".wlp-pick")) return;
    var u; try { u = new URL(a.getAttribute("href"), location.href); } catch (x) { return; }
    if (u.origin !== location.origin || OPEN.test(u.pathname)) return;
    if (/^\/(challenges\/)?(index\.html)?$/.test(u.pathname) && u.hash) return;
    e.preventDefault();
    toast("That page is part of Explore, which needs a Wilderland account.");
  }, true);
  // Mark the made-up parts as samples once progress.js has drawn them.
  function label() {
    [["progress-title", "Sample student"], ["crew-title", "Made-up crew"]].forEach(function (x) {
      var h = document.getElementById(x[0]);
      if (h && !h.querySelector(".wlp-sample")) h.insertAdjacentHTML("beforeend", ' <span class="wlp-sample">' + x[1] + "</span>");
    });
  }
  document.addEventListener("DOMContentLoaded", function () {
    note();
    ["progress", "crew"].forEach(function (id) {
      var s = document.getElementById(id); if (s) new MutationObserver(label).observe(s, { childList: true });
    });
    label();
  });
})();
