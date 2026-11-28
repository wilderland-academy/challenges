// Made-up data for the families' preview. Every pass is from this school year (the tracker started this year), so
// each child's credits add up to the feats listed on their page. Nothing here is a real student, family, guide or Lab.
// One family (the Alders: Ivy in kindergarten, Juniper in 3rd grade, Rowan in 7th), with Labs, Coaching Session
// takeaways, goals, books and project ideas. Dates are worked out from today, so the preview always looks like the current school year.
// Challenge ids come from the live challenge list (window.WL), so a retired challenge never shows up.
// Used by fakebase.js, which answers the Parents pages' Firestore reads from it.
(function () {
  "use strict";
  var FAMILY = "family@example.invalid";
  var GUIDES = { "K–1": "fern@example.invalid", "2–4": "willow@example.invalid", "5–8": "aspen@example.invalid" };
  var KIDS = {
    ivy: { name: "Ivy Alder", band: "K–1", grade: "K", family: true, past: 0, now: ["NL", "FE", "SP", "EN", "NL", "SG"] },
    juniper: { name: "Juniper Alder", band: "2–4", grade: "3", family: true, past: 0, now: ["EN", "EN", "NL", "NL", "FE", "SP", "SG", "CG", "AI"] },
    rowan: { name: "Rowan Alder", band: "5–8", grade: "7", family: true, past: 0, now: ["NL", "EN", "EN", "VC", "SP", "FE", "CG", "SG", "AI", "NL"], epic: true }
  };
  
  // ---------- dates ----------
  function pad(n) { return ("0" + n).slice(-2); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  var today = new Date(); today.setHours(12, 0, 0, 0);
  var Y = today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;   // this school year starts in August of Y
  // The school calendar the made-up data follows (Wilderland's real calendar may differ): school starts the Monday on
  // or after Aug 20 and ends the Friday before Memorial Day, with Labor Day, Wednesday to Friday of Thanksgiving week,
  // and winter break (Dec 21 to Jan 1) off.
  function nth(y, m, dow, n) { var d = new Date(y, m, 1, 12); while (d.getDay() !== dow) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7 * (n - 1)); return d; }
  function firstDay(sy) { var d = new Date(sy, 7, 20, 12); while (d.getDay() !== 1) d.setDate(d.getDate() + 1); return d; }
  function lastDay(sy) { var d = new Date(sy + 1, 4, 31, 12); while (d.getDay() !== 1) d.setDate(d.getDate() - 1); d.setDate(d.getDate() - 3); return d; }
  function isBreak(d) {
    var sy = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1, m = d.getMonth(), x = d.getDate();
    if (d < firstDay(sy) || d > lastDay(sy)) return true;
    var t = nth(d.getFullYear(), 10, 4, 4).getDate(), labor = nth(d.getFullYear(), 8, 1, 1).getDate();
    return (m === 11 && x >= 21) || (m === 0 && x <= 1) || (m === 10 && x >= t - 1 && x <= t + 1) || (m === 8 && x === labor);
  }
  function schoolDay(d) { return d.getDay() > 0 && d.getDay() < 6 && !isBreak(d); }
  function schoolDays(from, to) { var out = [], d = new Date(from); while (d <= to) { if (schoolDay(d)) out.push(new Date(d)); d.setDate(d.getDate() + 1); } return out; }
  // n school days from today (negative for the past).
  function shift(n) { var d = new Date(today), s = n < 0 ? -1 : 1, k = Math.abs(n); while (k > 0) { d.setDate(d.getDate() + s); if (schoolDay(d)) k--; } return d; }
  var yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  var lastYear = schoolDays(firstDay(Y - 1), lastDay(Y - 1));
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

    var boards = [];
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
      var now = K.now.slice(0, Math.max(0, Math.min(K.now.length, Math.floor(thisYear.length / 5))));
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

    // Labs: every school day, every band has one. Each band's year is a run of multi-week Labs (4 to 8 weeks) with
    // a short one (1 to 3 days) between them. The last Lab of each term stretches to fill the term, so nothing runs
    // over winter break.
    var labN = 0;
    function links(parts) {
      return (parts || []).map(function (q) { var r = W.res.filter(function (x) { return x[2].indexOf(q) >= 0; })[0]; return r ? { label: r[0], url: r[2] } : null; }).filter(Boolean);
    }
    function chs(band, comps) {
      var out = [];
      comps.forEach(function (k) { var c = W.ch.filter(function (x) { return x.b === band && x.c === k; })[0]; if (c) out.push(c.id); });
      return out;
    }
    var terms = [schoolDays(firstDay(Y), new Date(Y, 11, 20, 12)), schoolDays(new Date(Y + 1, 0, 1, 12), lastDay(Y))];
    Object.keys(PLAN).forEach(function (band) {
      PLAN[band].forEach(function (term, ti) {
        var days = terms[ti], at = 0;
        term.forEach(function (l, li) {
          var n = li === term.length - 1 ? days.length - at : l.weeks ? l.weeks * 5 : l.days;
          if (n <= 0 || at >= days.length) return;
          var first = days[at], last = days[Math.min(days.length, at + n) - 1]; at += n;
          put("labs/lab" + (++labN), { title: l.title, date: iso(first), endDate: last > first ? iso(last) : "", start: "13:00", end: "15:00", bands: [band],
            where: l.where || WHERE[band], guides: GUIDE_NAMES[band], about: l.about, home: l.home, links: links(l.links), files: [],
            challenges: chs(band, l.comps || []), created: Date.now() });
        });
      });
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

  // ---------- Labs: each band's year (term 1 is fall, term 2 is after winter break) ----------
  // weeks: a multi-week Lab (5 school days a week); days: a short Lab. The last Lab in a term fills it.
  // comps: Skill Map abilities; the Lab lists the band's first challenge in each. links: parts of "Where to learn"
  // addresses from /challenges/data.js, so every link is one the challenge list already checked.
  var WHERE = { "K–1": "Lower Campus", "2–4": "Lower Campus", "5–8": "Upper Campus" };
  var GUIDE_NAMES = { "K–1": "Ms. Fern", "2–4": "Ms. Willow", "5–8": "Ms. Aspen" };
  var PLAN = {
    "K–1": [[
      { weeks: 8, title: "Five-Mile Ride", comps: ["EN-05", "EN-03", "CG-04", "SG-06"], where: "Lower Campus loop, then the valley path",
        about: "By the end, every child rides 5 miles on their own power, including children who start without riding. Non-riders begin with the pedals off, balance-bike style; everyone else rides loops that get a little longer each week. Children check their own tires and helmets before every ride. Families ride the last mile with the crew to a finish-line breakfast.",
        home: "Ride together on weekends if you can, even 10 minutes on a quiet street. Let your child check their own helmet fit (two fingers above the eyebrows, straps snug) and tire pressure with you. Please send their bike and helmet on Mondays; we keep a few loaners.",
        links: ["teach-child-to-ride-a-bike", "woom.com/en_US/bike-handling"] },
      { days: 2, title: "Tracks and Signs Walk", comps: ["NL-04"], where: "Lower Campus creek trail",
        about: "A slow walk along the creek looking for tracks, scat, chewed sticks and other signs. Each child keeps a track card and matches prints to the animals that made them.",
        home: "On your next walk, play \"who was here?\" Ask your child to find one track or sign and guess what made it. Mud and fresh snow work best.",
        links: ["extension.usu.edu/swaner/naturalist-news/winter-wildlife"] },
      { title: "Treehouse Builders", comps: ["NL-25", "AI-06", "FE-11", "CG-10"], where: "Lower Campus, by the gate",
        about: "The crew rebuilds the old treehouse into a safe, low platform fort, with each child driving real screws with a real drill. Tool skills come one at a time on practice boards, with one adult for every two children at the tool station. Children vote on the design, name it, and each owns one part. A builder inspects it before anyone plays on it, and families come to a ribbon cutting.",
        home: "Let your child help with a real fix at home: holding the level, handing you the right screw, or driving one with you. Talk about why we wear safety glasses. Please send old clothes that can get paint and sawdust on them.",
        links: ["makezine.com/article/workshop/woodworking/skill-set-teaching-k"] }
    ], [
      { weeks: 6, title: "The 1,000-Piece Build", comps: ["SG-14", "SG-20", "CG-04", "AI-05"], where: "Lower Campus, indoors",
        about: "Each child finishes a 1,000-piece set alone from the instruction book, or a 2,000-piece set with a partner. They warm up with 100- and 300-piece builds, learn to sort and check each page, and keep a build log. No adult places a brick. Families come to a gallery where each builder explains the hardest step.",
        home: "Ask your child to show you their build log and tell you about a mistake they found and fixed. At home, any long project they finish by themselves (a puzzle, a big drawing) builds the same muscles." },
      { days: 1, title: "Winter Bird Count", comps: ["NL-03"], where: "Lower Campus meadow",
        about: "We hang pinecone feeders and count every bird that visits in an hour: chickadees, magpies, juncos and more. Each child practices naming five birds by sight.",
        home: "If you can, hang a feeder where your child can see it from a window. The free Merlin app helps put names to birds.",
        links: ["merlin.allaboutbirds.org", "feederwatch.org/about/how-to-participate"] },
      { weeks: 7, title: "Story Acting Theater", comps: ["SP-03", "SP-02", "FE-11", "SG-01"], where: "Lower Campus story circle",
        about: "Children learn folk tales well enough to tell them without a book, then act them out with the crew. Each child tells one story to the crew with a beginning, a middle and an end, then the crew performs three favorites for families.",
        home: "Read one folk tale together a few times this week, then ask your child to tell it back to you without the book. Be a great audience: lean in, react, and clap at the end.",
        links: ["storyarts.org/classroom/retelling/learntheplot", "edutopia.org/article/implementing-story-acting"] },
      { days: 2, title: "Kindness Days", comps: ["FE-05", "FE-06"], where: "Lower Campus",
        about: "Two days of small kind acts, some in secret, and specific shout-outs at closing circle: a classmate's name and exactly what they did.",
        home: "At dinner, ask: \"What's one kind thing you did today that nobody asked you to do?\" and \"Who was kind to you?\"" },
      { title: "Seed to Salad", comps: ["NL-17", "EN-07", "NL-14", "VC-08"], where: "Lower Campus garden",
        about: "Children start fast greens and radishes indoors and in cold frames, move them to the garden beds once nights stay above freezing, water and weed on a schedule, and harvest a salad they serve to families in the last week of school.",
        home: "Plant a few seeds at home in a cup on a sunny windowsill and let your child be in charge of watering. Ask them to tell you what a seed needs to grow.",
        links: ["kidsgardening.org/resources/lesson-plans-germination", "kidsgardening.org/resources/everyone-grows-planting-seedlings"] }
    ]],
    "2–4": [[
      { weeks: 8, title: "Summit Day", comps: ["NL-27", "EN-03", "NL-22", "CG-06"], where: "Lower Campus, then valley trails",
        about: "Every child hikes a real mountain trail to a summit or ridge, about 6 miles round trip, carrying their own pack and the Ten Essentials. Weekly training hikes grow in distance and climb, and map lessons start on campus. On summit day each child navigates one leg, and the crew sets and keeps its turnaround time.",
        home: "Go for a family hike on a weekend and let your child carry their own pack with water and a snack. Practice packing the Ten Essentials together. Good shoes and a rain layer every Lab day, please.",
        links: ["rei.com/learn/expert-advice/ten-essentials", "rei.com/learn/expert-advice/kids-hiking"] },
      { days: 2, title: "Bike Fix-It Days", comps: ["AI-11", "EN-05"], where: "Lower Campus",
        about: "Students learn to take a wheel off, find a leak, patch a tube and put it all back together, then ride a skills course with cones.",
        home: "Next time a tire is flat, let your child lead the fix while you hand them tools.",
        links: ["parktool.com/en-us/blog/repair-help/inner-tube-repair", "parktool.com/en-us/blog/repair-help/tire-and-tube"] },
      { title: "Pop-Up Restaurant", comps: ["EN-08", "VC-03", "VC-04", "FE-10"], where: "Lower Campus kitchen",
        about: "The crew plans, cooks and serves a three-course dinner to 40 paying guests the week before winter break. Students design the menu, price it from real grocery costs, take reservations and run every station except the oven. Every dish is tested twice before service, and the books have to balance to the dollar.",
        home: "Let your child cook one family meal a week with you, start to finish: shopping list, prep, cooking and cleanup. Talk about what each ingredient cost. Buy a ticket to the dinner if you can.",
        links: ["kidshealth.org/en/parents/kids-cook", "thespeckledpalate.com/how-to-create-a-cooking-timeline"] }
    ], [
      { weeks: 6, title: "Stage Night", comps: ["SP-08", "SP-02", "SP-09", "FE-11"], where: "Lower Campus, then the stage",
        about: "The crew writes, rehearses and performs an original 20-minute show for an audience of 100. Daily voice and stage drills, scenes rehearsed in small groups, and a visit from a local theater coach. Students run tickets, programs and an intermission bake sale.",
        home: "Be your child's practice audience. Ask them to perform their part for you twice this week, and tell them one thing that worked.",
        links: ["themoth.org/tell-your-story/storytelling-tips", "gvsu.edu/speechlab/attention-getters"] },
      { days: 1, title: "Tracks in the Snow", comps: ["NL-04"], where: "Lower Campus woods",
        about: "A winter morning following tracks through fresh snow and working out who went where, and why.",
        home: "After the next snowfall, look for tracks in your yard or on a walk and guess together who made them.",
        links: ["wildaboututah.org/tracking-wildlife-in-winter"] },
      { weeks: 7, title: "Junior Naturalists' Field Guide", comps: ["NL-01", "NL-03", "SP-12", "NL-15"], where: "Lower Campus and the creek",
        about: "Students learn our plants and birds well enough to write and illustrate a real field guide to the campus, tested by younger students. Each child writes three pages and checks every fact against two sources.",
        home: "Use a free app like Seek or Merlin on a walk together and let your child be the expert who names what you find.",
        links: ["inaturalist.org/pages/seek_app", "merlin.allaboutbirds.org"] },
      { days: 2, title: "Kindness Days", comps: ["FE-05", "FE-06"], where: "Lower Campus",
        about: "Two days of kind acts, some done in secret. Students log each one, and at closing circle the crew guesses who did what.",
        home: "If you notice a kind act at home, write it down with the date. A parent's note counts as evidence for this challenge." },
      { title: "Build the Campus Greenhouse", comps: ["AI-06", "NL-17", "NL-25", "FE-11"], where: "Lower Campus garden",
        about: "The crew builds a real greenhouse with power tools, then grows a crop they harvest and serve. Tool cards come first, joints are practiced on scrap, and a builder volunteer works beside them. Families get a garden-to-table snack from the first harvest.",
        home: "Let your child help with a real project at home that uses tools. Ask them to teach you the tool safety rule they learned.",
        links: ["makezine.com/article/workshop/woodworking/skill-set-teaching-k", "kidsgardening.org/resources/everyone-grows-planting-seedlings"] }
    ]],
    "5–8": [[
      { weeks: 8, title: "Backcountry Overnight", comps: ["NL-27", "NL-23", "NL-13", "FE-19"], where: "Upper Campus, then the backcountry",
        about: "Students plan and complete a two-night backpacking trip in October, carrying everything, cooking every meal and leaving no trace. Weekly skills sessions cover stoves, shelter, navigation and water, with two training hikes under full packs. Wilderness-first-aid adults come on the trip.",
        home: "Help your child gather their gear from the packing list, and let them pack it themselves. A trip report night with maps and photos follows; please come.",
        links: ["rei.com/learn/expert-advice/backpacking-checklist", "nps.gov/articles/000/idkt_lnt"] },
      { days: 2, title: "Fire Lab: build, tend, put out", comps: ["NL-24"], where: "Upper Campus fire circle",
        about: "Students gather tinder, kindling and fuel, light a fire with one match, keep it going, then put it out cold: drown, stir, feel. Everyone passes the fire safety Gate with a guide before lighting anything.",
        home: "Please don't practice lighting fires at home unless an adult is right there. Ask your child to explain the three things a fire needs and how they'd put one out.",
        links: ["rei.com/learn/expert-advice/campfire-basics", "smokeybear.com/campfire-safety"] },
      { title: "The $1,000 Business", comps: ["VC-03", "VC-01", "SP-10", "VC-04"], where: "Upper Campus, then a family market at Basecamp",
        about: "Teams start real businesses, sell to real customers at a public market in December, and together aim to earn $1,000. Local business owners visit each week, and each team takes a small startup loan with written terms it must repay.",
        home: "Help your child work out what each product costs to make, and let them practice their 30-second pitch on you. Please don't make it for them: the profit is theirs, and so is the work.",
        links: ["khanacademy.org/v/finding-unit-prices"] }
    ], [
      { weeks: 6, title: "Valley Builders", comps: ["VC-02", "SP-12", "AI-06", "FE-11"], where: "Upper Campus",
        about: "Five student studios launch one public website, a kid-made guide to Ogden Valley, tested by real users and pitched to people who help run the valley. Every day is planned: a spark, a lesson, a field day, a user test or an expert visit. An adult assembles and publishes what students design.",
        home: "Ask your child which part of the valley their studio is covering, and offer to be a test user. Launch night is for families and valley guests." },
      { days: 1, title: "First Aid Day", comps: ["EN-14"], where: "Upper Campus",
        about: "A full day of scenarios: cuts, blisters, sprains and slings, and calling for help with a clear report.",
        home: "Put together a small first aid kit with your child for the car or their pack, and let them explain what each item is for.",
        links: ["kidshealth.org/en/parents/cuts-sheet", "sja.org.uk/first-aid-advice/arm-sling"] },
      { weeks: 7, title: "Big Buddies: Teach a Skill", comps: ["FE-20", "SP-04", "SP-01", "AI-08"], where: "Upper and Lower Campus",
        about: "Each student learns a skill well enough to teach it, then coaches a K–1 or 2–4 buddy until the buddy can do it. They plan lessons, adapt when it isn't working, and the pass is the buddy's success, not theirs.",
        home: "Ask your child to teach you the skill they're teaching their buddy. Notice whether they explain, show, then let you try.",
        links: ["onscouting.org/2017/05/05/living-on-the-edge", "mentoring.org/resource/becoming-a-better-mentor"] },
      { days: 2, title: "Repair Café", comps: ["AI-11"], where: "Upper Campus",
        about: "Families bring broken things (zippers, bike tires, tent poles, toys) and students diagnose and fix what they can, with guides beside them.",
        home: "Bring one broken thing from home for your child to try to fix.",
        links: ["ifixit.com/Guide/Repairing+Zipper+Slider", "rei.com/learn/expert-advice/how-to-fix-a-tent-pole"] },
      { title: "Build a Boat, Cross the Reservoir", comps: ["AI-06", "EN-06", "FE-11", "CG-04"], where: "Upper Campus shop, then Pineview Reservoir",
        about: "Teams of three or four build working small boats with a boatbuilder mentor, using jigs and templates, then paddle them across the reservoir on launch day with families on shore. Water competency and capsize drills come first, life jackets are always on, and a safety boat and lifeguard are on the water.",
        home: "If you can, get your child in the water before launch day and practice floating and swimming in a life jacket. Please send a change of clothes on water days.",
        links: ["redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/water-safety"] }
    ]]
  };
  // Coaching Session takeaways the Field Guide shared with the family (at: school days from today).
  var COACH = [
    { sid: "ivy", by: "Ms. Fern", at: -3, actions: ["Hang my coat on my hook every morning", "Tell Ms. Fern one bird I saw at home"], checkIn: "Monday at morning circle", talked: ["Ivy is proud of her track card and wants to try birds next", "Finding her boots and coat on her own in the morning"] },
    { sid: "juniper", by: "Ms. Willow", at: -2, actions: ["Practice the step Ms. Willow named before my retry", "Ask a friend who passed the tarp shelter how they did it"], checkIn: "Thursday before Labs", talked: ["Her latest not yet, and what she'll practice before the retry", "She wants to save blazes for a bird guide", "Feeling nervous before presenting, and the breathing trick that helped"] },
    { sid: "juniper", by: "Ms. Willow", at: -7, actions: ["Pack my backpack the night before, every school night this week"], checkIn: "Friday at pickup", talked: ["Mornings feel rushed; she picked one habit to try", "Which Kindness Week act she's proudest of"] },
    { sid: "rowan", by: "Ms. Aspen", at: -1, actions: ["Finish the costing sheet for our team's product by Wednesday", "Make a sign with my prices"], checkIn: "Wednesday after lunch", talked: ["His team's business: what they'll sell and who will buy it", "Math Academy is going well; he wants to reach pre-algebra by spring", "Getting enough sleep before early Labs"] },
    { sid: "rowan", by: "Ms. Aspen", at: -6, actions: ["Keep my phone in the kitchen by 9 pm for 5 nights"], checkIn: "Monday morning", talked: ["Late nights on the phone, and a plan he chose himself", "His trail camera project and what parts he needs"] },
    { sid: "rowan", by: "Ms. Aspen", at: -11, actions: ["Pick my next Epic before winter break"], checkIn: "Next Coaching Session", talked: ["Which Epic fits his interests: he's leaning toward the business one"] }
  ];

  // Guides show as "Ms. <name>", so it's clear who is a guide.
  window.WLPreviewGuide = function (email) {
    var n = String(email || "").split("@")[0];
    return n ? "Ms. " + n.charAt(0).toUpperCase() + n.slice(1) : "";
  };
  window.WLPreview = {
    family: FAMILY, kids: KIDS, books: BOOKT, data: build,
    saveWorking: function (sid, list) { store("wlp-working-" + sid, JSON.stringify(list)); }
  };
})();
