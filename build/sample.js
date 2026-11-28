// Made-up data for the families' preview. Nothing here is a real student, family, guide or Lab.
// One family (the Alders: Ivy in kindergarten, Juniper in 3rd grade, Rowan in 7th) plus Wren (6th) for the
// student view's grades 5–6, made-up crews for the crew board, Labs, Summit Session takeaways, goals, books and
// project ideas. Dates are worked out from today, so the preview always looks like the current school year.
// Challenge ids come from the live challenge list (window.WL), so a retired challenge never shows up.
// Used by preview.js (the student page's progress) and fakebase.js (the Parents pages), so both show the same family.
(function () {
  "use strict";
  var FAMILY = "family@example.invalid";
  var GUIDES = { "K–1": "fern@example.invalid", "2–4": "willow@example.invalid", "5–8": "aspen@example.invalid" };
  var KIDS = {
    ivy: { name: "Ivy Alder", band: "K–1", grade: "K", family: true, past: 0, now: ["NL", "FE", "SP", "EN"] },
    juniper: { name: "Juniper Alder", band: "2–4", grade: "3", family: true, past: 5, now: ["EN", "EN", "NL", "NL", "FE", "SP"] },
    wren: { name: "Wren Hollis", band: "5–8", grade: "6", family: false, past: 13, now: ["NL", "NL", "SG", "EN", "FE", "AI"], epic: true },
    rowan: { name: "Rowan Alder", band: "5–8", grade: "7", family: true, past: 27, now: ["NL", "EN", "EN", "VC", "SP", "FE", "CG"], epic: true }
  };
  var CREW = ["Maya L.", "Theo B.", "Ezra K.", "Hazel M.", "Owen D.", "Lila P.", "Sam W.", "Nora G.", "Jonah F.", "Ava C.", "Miles H.", "Quinn S.", "Elsie V.", "Arlo N.", "Cal O.", "Bea T.", "Finn R.", "Tess Y."];

  // ---------- dates ----------
  function pad(n) { return ("0" + n).slice(-2); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  var today = new Date(); today.setHours(12, 0, 0, 0);
  var Y = today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;   // this school year starts in August of Y
  // Weekends, winter break, summer, and Wednesday to Friday of Thanksgiving week.
  function thanksgiving(y) { var d = new Date(y, 10, 1, 12); while (d.getDay() !== 4) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 21); return d; }
  function isBreak(d) {
    var m = d.getMonth(), x = d.getDate(), t = thanksgiving(d.getFullYear()).getDate();
    return (m === 11 && x >= 21) || (m === 0 && x <= 2) || (m >= 5 && m <= 7 && !(m === 7 && x >= 25)) || (m === 10 && x >= t - 1 && x <= t + 1);
  }
  function schoolDay(d) { return d.getDay() > 0 && d.getDay() < 6 && !isBreak(d); }
  function schoolDays(from, to) { var out = [], d = new Date(from); while (d <= to) { if (schoolDay(d)) out.push(new Date(d)); d.setDate(d.getDate() + 1); } return out; }
  // n school days from today (negative for the past).
  function shift(n) { var d = new Date(today), s = n < 0 ? -1 : 1, k = Math.abs(n); while (k > 0) { d.setDate(d.getDate() + s); if (schoolDay(d)) k--; } return d; }
  var yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  var lastYear = schoolDays(new Date(Y - 1, 8, 1, 12), new Date(Y, 4, 25, 12));
  var thisYear = schoolDays(new Date(Y, 8, 2, 12), yesterday);
  var friday = (function () { var d = new Date(today); while (d.getDay() !== 5) d.setDate(d.getDate() + 1); return d; })();
  var monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 12);
  var yearEnd = new Date(Y + 1, 4, 29, 12);

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  var built = null;
  function build() {
    if (built) return built;
    var W = window.WL; if (!W) return null;
    var BY = {}; W.ch.forEach(function (c) { BY[c.id] = c; });
    var skillOf = function (c) { return W.comps[c.c] && W.comps[c.c].k; };
    function pool(band, half) {
      return W.ch.filter(function (c) { return c.b === band && (!half || c.gr === "5–8" || c.gr === half); }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    }
    var docs = {};   // Firestore-style path -> fields
    function put(path, o) { docs[path] = o; }

    var boards = [], crewAt = 0;
    Object.keys(KIDS).forEach(function (sid, ki) {
      var K = KIDS[sid], half = K.band === "5–8" ? (Number(K.grade) <= 6 ? "5–6" : "7–8") : null, mine = pool(K.band, half), used = {};
      function pick(k, n, epic) {
        var list = mine.filter(function (c) { return !used[c.id] && (!k || skillOf(c) === k) && (epic ? c.z === "Epic" : c.z !== "Epic"); });
        if (!list.length) list = mine.filter(function (c) { return !used[c.id] && c.z !== "Epic"; });
        var c = list[(n * 7 + ki * 3) % (list.length || 1)];
        if (c) used[c.id] = 1;
        return c;
      }
      var entries = [], n = 0;
      function pass(c, day, note) { if (!c || !day) return; entries.push({ id: sid + "-e" + (++n), cid: c.id, result: "pass", date: iso(day), credits: c.cr || 1, created: day.getTime(), note: note || "" }); }
      var keys = W.skills.map(function (s) { return s.k; }), credits = 0, i = 0;
      while (credits < K.past && i < 80) {
        var c = pick(keys[i % keys.length], i);
        if (c) { pass(c, lastYear[Math.floor((i + 0.5) * lastYear.length / (K.past + 1)) % lastYear.length]); credits += c.cr || 1; }
        i++;
      }
      var now = K.now.slice(0, Math.max(0, Math.min(K.now.length, Math.floor(thisYear.length / 6))));
      if (K.epic && now.length > 2) now[1] = "EPIC";
      now.forEach(function (k, j) {
        var c = k === "EPIC" ? (pick(null, j, true) || pick(null, j)) : pick(k, j + 3);
        pass(c, thisYear[Math.floor((j + 1) * thisYear.length / (now.length + 1))]);
      });
      var ny = pick("CG", 2) || pick(null, 5);
      if (ny && thisYear.length > 3) {
        var day = thisYear[thisYear.length - 3], retry = shift(7), how = ny.how || [], step = how.length > 1 ? how.length - 2 : 0;
        entries.push({ id: sid + "-e" + (++n), cid: ny.id, result: "notyet", date: iso(day), created: day.getTime(),
          missing: "Close, but not every part of the standard was there on the day.",
          practice: how[step] ? "Step " + (step + 1) + ": " + how[step] : "Go back over the steps with your guide.", retry: iso(retry) });
      }
      var next = pick("SP", 4) || pick(null, 9), save1 = pick("NL", 6), save2 = pick("VC", 8), save3 = pick("AI", 10);
      var working = [ny, next].filter(Boolean).map(function (c) { return c.id; });
      try { var w = JSON.parse(store("wlp-working-" + sid) || "null"); if (w && w.every(function (id) { return BY[id]; })) working = w; } catch (e) { }
      var passes = entries.filter(function (e) { return e.result === "pass"; });
      var trail = passes.reduce(function (s, e) { return s + e.credits; }, 0);
      K.sid = sid; K.entries = entries; K.trail = trail; K.half = half;
      put("lsStudents/" + sid, { name: K.name, band: K.band, grade: K.grade, guide: GUIDES[K.band], parents: K.family ? [FAMILY] : [], celebrated: Math.floor(trail / 4) * 4 });
      entries.forEach(function (e) { var x = Object.assign({}, e); delete x.id; put("lsStudents/" + sid + "/entries/" + e.id, x); });
      var first = K.name.split(" ")[0], last = K.name.split(" ")[1][0] + ".";
      var board = { name: first + " " + last, band: K.band, credits: trail, working: working, passed: passes.map(function (e) { return { c: e.cid, d: e.date }; }), updated: Date.now() };
      put("lsBoard/" + sid, board); boards.push(Object.assign({ id: sid }, board));

      // What they saved on the student sites, as /auth.js shares it (lsShared/{sid}/sites/{site}: { data: JSON of localStorage keys }).
      var picks = [save1, save2, save3, next].filter(Boolean).map(function (c) { return c.id; });
      put("lsShared/" + sid + "/sites/challenges", { data: JSON.stringify({ "wl-picks": JSON.stringify(picks) }) });
      put("lsShared/" + sid + "/sites/goals", { data: JSON.stringify({ "wl-goals": JSON.stringify({ list: goals(K, working, BY) }) }) });
      put("lsShared/" + sid + "/sites/books", { data: JSON.stringify({ "lantern-stacks": JSON.stringify(BOOKS[K.band]) }) });
      put("lsShared/" + sid + "/sites/projects", { data: JSON.stringify({ "atlas-sparks": JSON.stringify(SPARKS[K.band]) }) });
    });

    // Classmates for the crew board, in every band.
    ["K–1", "2–4", "5–8"].forEach(function (b, bi) {
      var pl = pool(b), recent = thisYear.length ? thisYear : lastYear;
      for (var m = 0; m < 6 && pl.length; m++, crewAt++) {
        var at = function (x) { return pl[(crewAt * 11 + x * 5) % pl.length]; };
        var cr = [3, 7, 12, 18, 25, 34][(m + bi) % 6] + (b === "5–8" ? 8 : 0);
        var pd = [0, 1, 2, 3].slice(0, 2 + (m % 3)).map(function (x) {
          return { c: at(x).id, d: iso(recent[Math.max(0, recent.length - 1 - ((crewAt * 3 + x * 7) % Math.min(recent.length, 40)))]) };
        });
        var bd = { name: CREW[crewAt % CREW.length], band: b, credits: b === "K–1" ? pd.length : cr, working: [at(5).id, at(6).id].slice(0, 1 + (m % 2)), passed: pd, updated: Date.now() };
        put("lsBoard/crew" + crewAt, bd); boards.push(Object.assign({ id: "crew" + crewAt }, bd));
      }
    });

    LABS.forEach(function (l, i) {
      var start = shift(l.at), end = l.days > 1 ? shift(l.at + l.days - 1) : null;
      put("labs/lab" + (i + 1), { title: l.title, date: iso(start), endDate: end ? iso(end) : "", start: l.start, end: l.end, bands: l.bands, where: l.where, guides: l.guides,
        about: l.about, home: l.home, links: l.links || [], files: [], challenges: (l.challenges || []).filter(function (c) { return BY[c]; }), created: Date.now() });
    });

    COACH.forEach(function (c, i) {
      var d = shift(c.at); d.setHours(10 + (i % 4), 30, 0, 0);
      put("coachShare/share" + (i + 1), { sid: c.sid, family: [FAMILY], byName: c.by, sessionAt: d.getTime(), at: d.getTime(), actions: c.actions, checkIn: c.checkIn, talked: c.talked });
    });

    built = { docs: docs, boards: boards, kids: KIDS, family: FAMILY };
    return built;
  }

  // ---------- goals, books, project ideas ----------
  function goals(K, working, BY) {
    var w = working[0], list = [];
    function g(o) { o.id = K.sid + "-g" + (list.length + 1); o.created = iso(shift(-10)); o.done = o.done || ""; o.at = o.at || 0; list.push(o); }
    if (w) g({ span: "week", area: "life", kind: "one", item: w, due: iso(friday), label: "Pass “" + BY[w].t + "”", why: K.band === "K–1" ? "" : "I want to finish it before the Lab next week." });
    g({ span: "month", area: "life", kind: "count", n: K.band === "K–1" ? 2 : 3, due: iso(monthEnd), label: "Pass " + (K.band === "K–1" ? 2 : 3) + " Life Skills challenges" });
    if (K.band === "K–1") g({ span: "week", area: "acad", kind: "text", text: "Read a picture book to my big brother every night", label: "Read a picture book to my big brother every night", due: iso(friday) });
    if (K.band === "2–4") {
      g({ span: "week", area: "acad", kind: "count", appName: "Zearn", unit: "lessons", n: 8, at: 5, due: iso(friday), label: "Zearn: 8 lessons" });
      g({ span: "year", area: "store", kind: "count", item: "custom", text: "a pocket field guide to birds", n: 40, at: 18, due: iso(yearEnd), label: "Save 40 blazes for a pocket field guide to birds", why: "So I can name every bird at the feeder." });
      g({ span: "week", area: "habit", text: "Pack my own backpack the night before", freq: "every school night", label: "Pack my own backpack the night before (every school night)", due: iso(shift(-3)), done: iso(shift(-3)) });
    }
    if (K.band === "5–8") {
      g({ span: "month", area: "acad", kind: "count", appName: "Math Academy", unit: "XP", n: 600, at: 410, due: iso(monthEnd), label: "Math Academy: 600 XP", why: "I want to start pre-algebra before spring." });
      g({ span: "year", area: "project", text: "Build a solar-powered trail camera for the creek", label: "Build a solar-powered trail camera for the creek", due: iso(yearEnd), why: "To see what visits the creek at night." });
      g({ span: "week", area: "habit", text: "Phone in the kitchen by 9 pm", freq: "5 nights", label: "Phone in the kitchen by 9 pm (5 nights)", due: iso(shift(-4)), done: iso(shift(-4)) });
    }
    return list;
  }
  // Book ids here are the preview's own; fakebase.js answers the Books page's titles for them.
  var BOOKT = { pv1: "Owl Moon", pv2: "Frog and Toad Are Friends", pv3: "The Snowy Day", pv4: "Charlotte's Web", pv5: "The Wild Robot", pv6: "Mercy Watson to the Rescue", pv7: "My Side of the Mountain", pv8: "Hatchet", pv9: "The Hobbit", pv10: "Wonder", pv11: "Where the Red Fern Grows", pv12: "Bridge to Terabithia" };
  var BOOKS = {
    "K–1": { saved: ["pv1", "pv2"], want: ["pv3"], nope: [] },
    "2–4": { saved: ["pv4", "pv6"], want: ["pv5"], nope: ["pv11"] },
    "5–8": { saved: ["pv8", "pv7"], want: ["pv9", "pv10"], nope: ["pv12"] }
  };
  var SPARKS = {
    "K–1": [{ t: "Paint rocks to mark the trail to the creek" }],
    "2–4": [{ t: "Build a bird feeder squirrels can't raid" }, { t: "Make a comic book about our chickens" }],
    "5–8": [{ t: "Solar-powered trail camera for the creek" }, { t: "Map the Valley's best sledding hills" }, { t: "Start a bike repair stand at Basecamp" }]
  };

  // ---------- Labs (at: school days from today; negative is past) ----------
  var R = "https://www.rei.com/learn/expert-advice/";
  var LABS = [
    { at: -14, title: "Tracks and Signs Walk", bands: ["K–1", "2–4"], start: "09:30", end: "11:30", where: "Lower Campus creek trail", guides: "Fern and Willow",
      challenges: ["NL-04.3", "NL-04.1"],
      about: "A slow walk along the creek looking for tracks, scat, chewed sticks and other signs. Each child keeps a track card, and the older students coach the younger ones on what made each print.",
      home: "On your next walk, play \"who was here?\" Ask your child to find one track or sign and guess what made it, then check together. Mud and fresh snow work best." },
    { at: -6, title: "Kindness Week", bands: ["2–4"], days: 5, start: "", end: "", where: "Upper and Lower Campus", guides: "Willow",
      challenges: ["FE-05.2"],
      about: "A week of small kind acts, some done in secret. Students log each one, and at Friday's closing circle the crew guesses who did what.",
      home: "Ask at dinner: \"What's one kind thing you did today that nobody asked you to do?\" If you notice a kind act at home, write it down with the date. A parent's note counts as evidence for this challenge." },
    { at: 2, title: "Bird Feeder Lab", bands: ["K–1"], start: "09:00", end: "11:00", where: "Lower Campus meadow", guides: "Fern",
      challenges: ["NL-03.1"],
      about: "We'll make pinecone feeders, hang them by the creek and learn to name the birds that come: chickadees, magpies, juncos and more. Each child practices naming five birds by sight.",
      home: "If you can, hang a feeder where your child can see it from a window and spend five minutes a day noticing who visits. The free Merlin app can help put names to birds. Send a photo of your feeder to share at circle.",
      links: [{ label: "Merlin Bird ID app (Cornell Lab)", url: "https://merlin.allaboutbirds.org/" }, { label: "Counting birds at your feeder (Project FeederWatch)", url: "https://feederwatch.org/about/how-to-participate/" }] },
    { at: 4, title: "Fire Lab: build, tend, put out", bands: ["5–8"], start: "13:00", end: "15:00", where: "Upper Campus fire circle", guides: "Aspen",
      challenges: ["NL-24.3", "NL-24.4"],
      about: "Students gather tinder, kindling and fuel, build a fire with one match, keep it going, then put it out cold: drown, stir, feel. Everyone passes the fire safety Gate with a guide before lighting anything.",
      home: "Please don't practice lighting fires at home unless an adult is right there. You can help by asking your child to explain the three things a fire needs and how they'd put one out. Send warm layers and gloves; we'll be outside all afternoon.",
      links: [{ label: "How to build a campfire (REI)", url: R + "campfire-basics.html" }, { label: "How to put out a campfire: drown, stir, feel (Smokey Bear)", url: "https://smokeybear.com/campfire-safety" }] },
    { at: 7, title: "Snow Shelter Build", bands: ["2–4", "5–8"], days: 2, start: "09:00", end: "12:00", where: "Upper Campus woods", guides: "Willow and Aspen",
      challenges: ["NL-23.1", "NL-23.2"],
      about: "Two mornings in the snow. Grades 2–4 set up tarp shelters that stay dry underneath; grades 5–8 build debris shelters and test them for 30 minutes. Mixed crews, with older students as builders and younger ones as checkers.",
      home: "Dress in layers both days: a base layer, a warm middle layer and a waterproof shell, plus a spare pair of gloves and socks in a bag. A great practice at home is letting your child dress for the weather on their own and checking each other's layers.",
      links: [{ label: "Layering basics (REI)", url: R + "layering-basics.html" }] },
    { at: 9, title: "Campfire Stories", bands: ["K–1"], start: "13:30", end: "14:30", where: "Lower Campus story circle", guides: "Fern",
      challenges: ["SP-03.5"],
      about: "Each child retells a folk tale like The Three Billy Goats Gruff to the crew, with a beginning, a middle and an end, a loud voice and a face that shows the feeling.",
      home: "Read one folk tale together a few times this week, then ask your child to tell it back to you without the book. Pretend you're the audience at a campfire: lean in, react and clap at the end.",
      links: [{ label: "How to tell a campfire story (Missouri Dept. of Conservation, Xplor)", url: "https://mdc.mo.gov/magazines/xplor/2019-09/how" }] },
    { at: 12, title: "Market Day", bands: ["5–8"], days: 3, start: "", end: "", where: "Upper Campus, then a family market at Basecamp", guides: "Aspen",
      challenges: ["VC-03.3", "VC-03.5"],
      about: "Three days to make something people will actually buy, price it and sell it. Day 1 is design and costing, day 2 is making and practicing the pitch, day 3 is the market itself, open to families.",
      home: "Help your child work out what each one costs to make (materials, plus their time if they want). Let them practice their 30-second pitch on you, and come to the market on day 3 if you can. Please don't make it for them: the money they earn is theirs, and so is the work.",
      links: [{ label: "Solving a unit price problem (Khan Academy)", url: "https://www.khanacademy.org/v/finding-unit-prices" }] },
    { at: 15, title: "Snow Science", bands: ["5–8"], start: "09:00", end: "12:00", where: "Upper Campus slope (low angle)", guides: "Aspen",
      challenges: ["NL-29.3"],
      about: "On a low-angle slope well away from avalanche terrain, students dig a snow pit with a guide, find the layers and talk about what they tell us. This is an introduction, not avalanche training.",
      home: "Look at the Utah Avalanche Center forecast together one morning and talk about what the danger rating means. Send snow boots, snow pants and goggles if you have them." ,
      links: [{ label: "Utah Avalanche Center", url: "https://utahavalanchecenter.org/" }] }
  ];
  // Summit Session takeaways the Field Guide shared with the family (at: school days from today).
  var COACH = [
    { sid: "ivy", by: "Fern", at: -3, actions: ["Hang my coat on my hook every morning", "Tell Fern one bird I saw at home"], checkIn: "Monday at morning circle", talked: ["Ivy is proud of her track card and wants to try birds next", "Finding her boots and coat on her own in the morning"] },
    { sid: "juniper", by: "Willow", at: -2, actions: ["Practice the step Willow named before my retry", "Ask Nora how she passed the tarp shelter"], checkIn: "Thursday before Labs", talked: ["Her latest not yet, and what she'll practice before the retry", "She wants to save blazes for a bird guide", "Feeling nervous before presenting, and the breathing trick that helped"] },
    { sid: "juniper", by: "Willow", at: -7, actions: ["Pack my backpack the night before, every school night this week"], checkIn: "Friday at pickup", talked: ["Mornings feel rushed; she picked one habit to try", "Which Kindness Week act she's proudest of"] },
    { sid: "rowan", by: "Aspen", at: -1, actions: ["Finish the costing sheet for my Market Day product by Wednesday", "Make a sign with my prices"], checkIn: "Wednesday after lunch", talked: ["Market Day: what he'll make and who will buy it", "Math Academy is going well; he wants to reach pre-algebra by spring", "Getting enough sleep before early Labs"] },
    { sid: "rowan", by: "Aspen", at: -6, actions: ["Keep my phone in the kitchen by 9 pm for 5 nights"], checkIn: "Monday morning", talked: ["Late nights on the phone, and a plan he chose himself", "His trail camera project and what parts he needs"] },
    { sid: "rowan", by: "Aspen", at: -11, actions: ["Pick one Epic to start before winter break"], checkIn: "Next Summit Session", talked: ["Which Epic fits his interests: he's leaning toward the business one"] }
  ];

  window.WLPreview = {
    family: FAMILY, kids: KIDS, books: BOOKT, data: build,
    saveWorking: function (sid, list) { store("wlp-working-" + sid, JSON.stringify(list)); }
  };
})();
