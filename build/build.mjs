// Builds the families' preview (challenges.wilderland.academy) from the explore repo.
//
//   node build/build.mjs <path to an explore checkout>
//
// Explore (explore.wilderland.academy) needs a sign-in. This preview is the same pages, from the same files, with
// everything that needs an account swapped out: no sign-in, no Firebase, no Mr. Fox chat, no staff lists.
//   /                        goes to My Children (old challenge links, #c=<challenge id>, go to the Challenges map)
//   /parents/lifeskills/     the Parents site's My Children page and Labs schedule (#schedule), the real code
//                            (lifeskills/app.js) running against build/fakebase.js and a made-up family (build/sample.js)
//   /parents/challenges/     the Parents site's Challenges map, with that family's children tagged
//   /parents/passoff/        Passing off at home (a plain page)
// Parents only: there is no student view, and nothing about the student AI coach.
// Run nightly by .github/workflows/rebuild.yml. If explore changes in a way this script doesn't recognise, it stops
// with an error instead of publishing a broken or leaky page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, "..");
const SRC = path.resolve(process.argv[2] || "");
if (!process.argv[2] || !fs.existsSync(path.join(SRC, "_includes/challenges.html"))) {
  console.error("Usage: node build/build.mjs <explore checkout>"); process.exit(1);
}
const read = p => { const f = path.join(SRC, p); if (!fs.existsSync(f)) fail("missing " + p + " in explore"); return fs.readFileSync(f, "utf8"); };
const fail = m => { console.error("build: " + m); process.exit(1); };
const warn = m => console.warn("build: warning: " + m);
const write = (rel, text) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); OUTPUTS.add(rel.split("/")[0]); };
const OUTPUTS = new Set();
// Start clean, so a page explore dropped (or the preview stopped showing) doesn't linger.
for (const d of ["parents", "lifeskills", "preview", "books", "challenges"]) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });

// ---------- Liquid: only what explore uses (if / elsif / else / unless on include.site == "x", and {{ include.x }}) ----------
function liquid(src, vars) {
  const tok = /\{%-?\s*(if|elsif|else|endif|unless|endunless)\b([^%]*?)-?%\}/g;
  const other = src.replace(tok, "").replace(/\{\{\s*include\.\w+\s*\}\}/g, "").match(/\{%|\{\{/);
  if (other) fail("the include uses Liquid this script doesn't know: " + src.slice(src.indexOf(other[0]), src.indexOf(other[0]) + 60));
  const test = expr => {
    const m = /^\s*include\.(\w+)\s*==\s*"([^"]*)"\s*$/.exec(expr);
    if (!m) fail("unknown Liquid condition: " + expr);
    return String(vars[m[1]]) === m[2];
  };
  let out = "", last = 0, m;
  const stack = [{ on: true, taken: true }];
  const live = () => stack.every(s => s.on);
  while ((m = tok.exec(src))) {
    if (live()) out += src.slice(last, m.index);
    last = tok.lastIndex;
    const [, tag, expr] = m, top = stack[stack.length - 1];
    if (tag === "if" || tag === "unless") { const v = tag === "if" ? test(expr) : !test(expr); stack.push({ on: v, taken: v }); }
    else if (tag === "elsif") { const v = !top.taken && test(expr); top.on = v; top.taken = top.taken || v; }
    else if (tag === "else") { top.on = !top.taken; top.taken = true; }
    else { if (stack.length < 2) fail("unbalanced Liquid"); stack.pop(); }
  }
  if (stack.length !== 1) fail("unbalanced Liquid");
  out += src.slice(last);
  return out.replace(/\{\{\s*include\.(\w+)\s*\}\}/g, (_, k) => vars[k]);
}

// ---------- the swaps every page gets ----------
const BAR = fs.readFileSync(path.join(HERE, "bar.html"), "utf8").trim();
const HEAD = '<link rel="stylesheet" href="/preview/preview.css">\n<script src="/preview/sample.js"></script>\n<script src="/preview/preview.js"></script>\n<meta name="robots" content="noindex">\n</head>';
// Wording the preview uses for now: "Coaching Sessions", not "Summit Sessions".
const words = t => t.replace(/Summit Session/g, "Coaching Session");
function previewPage(html, mode, what) {
  html = words(html);
  const fix = (from, to, label) => { const before = html; html = html.replace(from, to); if (html === before) fail(what + ": couldn't find " + label); };
  // The shared Explore bar: its script sends signed-out visitors to the sign-in page and lists staff.
  fix(/<div class="wlbar"[^>]*><\/div>\s*<script src="\/wlnav\.js"><\/script>/, () => BAR, "the Explore top bar");
  html = html.replace(/<script type="module" src="\/auth\.js"[^>]*><\/script>/g, "")
    .replace(/<script type="module" src="\/coach\/coach\.js"><\/script>/g, "")
    .replace(/<script[^>]*src="\/notify\.js"[^>]*><\/script>/g, "")
    .replace(/<meta name="robots"[^>]*>\s*/g, "");
  fix(/<\/head>/, HEAD, "</head>");
  fix(/<html([^>]*)>/, (_, a) => `<html${a} data-wlp="${mode}">`, "<html>");
  // Nothing left that signs in, chats or phones home.
  if (/wlnav\.js|\/auth\.js|coach\.js|notify\.js|<script[^>]+src="https?:/.test(html)) fail(what + " still loads an Explore account script or an outside script");
  return html;
}
// Scripts copied from explore that talk to Firebase: point them at the preview's stand-in, and take out the project's
// keys and any email address (staff lists).
function previewScript(js, what) {
  js = words(js).replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[0-9.]+\/firebase-[a-z-]+\.js/g, "/preview/fakebase.js")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "preview")
    .replace(/"[a-z0-9-]+\.(firebaseapp\.com|firebasestorage\.app|appspot\.com)"/g, '"preview.invalid"')
    .replace(/[A-Za-z0-9._%+-]+@(?!example\.invalid)[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, "redacted@example.invalid");
  if (/gstatic\.com|https:\/\/[^"'`\s]*\/firebase/.test(js)) fail(what + " still loads Firebase from outside");
  return js;
}

// ---------- 2. The Parents Challenges map, with the made-up family's children tagged ----------
let html = previewPage(liquid(read("_includes/challenges.html"), { site: "parents" }), "family", "Challenges (parents)");
html = html.replace("<title>Wilderland Challenges</title>", "<title>Life Skills · Wilderland parents (preview)</title>");
write("parents/challenges/index.html", html);

// ---------- 3. My Children and the Labs schedule ----------
html = read("parents/lifeskills/index.html");
html = html.replace(/<script>\/\* The tracker's account menu[^<]*<\/script>/, '<div class="acct wlp-acct" id="acct" hidden></div>');
if (!html.includes('id="acct"')) fail("My Child: couldn't find the account menu");
html = html.replace('<a href="/parents/passoff/">Passing off at home</a>', '<a href="/parents/passoff/">At home</a>');
html = previewPage(html, "family", "My Child");
if (!html.includes('src="/lifeskills/app.js"')) fail("My Child no longer loads /lifeskills/app.js");
write("parents/lifeskills/index.html", html);
// Guides show as "Ms. <name>" in the preview (sample.js, WLPreviewGuide).
let tracker = previewScript(read("lifeskills/app.js"), "lifeskills/app.js");
const GN = 'g.split("@")[0].replace(/^./, x => x.toUpperCase())';
if (!tracker.includes(GN)) fail("lifeskills/app.js: guide names are worked out differently now");
tracker = tracker.split(GN).join("(window.WLPreviewGuide ? window.WLPreviewGuide(g) : " + GN + ")");
write("lifeskills/app.js", tracker);
write("lifeskills/styles.css", read("lifeskills/styles.css"));
// The Life Skills menu says "At home" in the preview (the page is about supporting challenges at home, not only passing them off).
const subnav = read("lifeskills/subnav.js").replace('"Passing off at home", "/parents/passoff/"', '"At home", "/parents/passoff/"');
if (!subnav.includes('"At home", "/parents/passoff/"')) fail("lifeskills/subnav.js: couldn't rename Passing off at home");
write("lifeskills/subnav.js", subnav);

// ---------- 4. Plain Parents pages ----------
// Passing off at home, without its "Using AI at home" section (the preview leaves out the student AI coach).
// In the preview it's "At home": helping your child work through challenges at home (build/athome.html), then the
// pass-off guide as it is.
html = read("parents/passoff/index.html");
html = html.replace(/\s*<a href="#ai">[^<]*<\/a>/, "").replace(/\s*<section class="doc-sec" id="ai"[\s\S]*?<\/section>/, "");
const athome = (re, to, label) => { const before = html; html = html.replace(re, to); if (html === before) fail("At home: couldn't find " + label); };
athome(/<title>[^<]*<\/title>/, "<title>At home · Wilderland Parents</title>", "the title");
athome(/<meta name="description"[^>]*>/, '<meta name="description" content="How Wilderland parents help their child work through Life Skills challenges at home, and pass them off when they’re ready.">', "the description");
athome(/<h1 id="page-title">[^<]*<\/h1>/, '<h1 id="page-title">Supporting your child at home</h1>', "the page heading");
athome(/<p class="lede">[\s\S]*?<\/p>/, "<p class=\"lede\">Most of the work on a Life Skills challenge is practice, and a lot of that practice can happen at home. Here’s how to help your child work through a challenge, and how to pass it off with them when they’re ready, held to the same bar a guide would hold.</p>", "the lede");
athome(/<a href="#coach">/, '<a href="#practice">Helping them practice</a>\n      <a href="#coach">', "the page menu");
athome(/<a class="skip" href="#coach">/, '<a class="skip" href="#practice">', "the skip link");
athome(/(\s*)<section class="doc-sec" id="coach"/, (m, sp) => "\n" + fs.readFileSync(path.join(HERE, "athome.html"), "utf8").replace(/\s+$/, "") + sp + '<section class="doc-sec" id="coach"', "the first section");
write("parents/passoff/index.html", previewPage(html, "page", "parents/passoff/index.html"));
write("parents/passoff/log.html", previewPage(read("parents/passoff/log.html"), "page", "parents/passoff/log.html"));
write("parents/parents.css", read("parents/parents.css"));
// Fonts the Parents pages load from the Books site.
for (const m of read("parents/parents.css").matchAll(/url\((\/books\/f\/[a-z0-9-]+\.woff2)\)/g)) fs.mkdirSync(path.join(OUT, "books/f"), { recursive: true }), fs.copyFileSync(path.join(SRC, m[1]), path.join(OUT, m[1])), OUTPUTS.add("books");

// ---------- 5. The Challenges page's own files ----------
const ASSETS = ["styles.css", "data.js", "ai.js", "app.js", "modal.js", "icons.svg", "LUCIDE-LICENSE.txt", "fonts", "img", "voice"];
fs.rmSync(path.join(OUT, "challenges"), { recursive: true, force: true });
for (const a of ASSETS) {
  const from = path.join(SRC, "challenges", a);
  if (!fs.existsSync(from)) fail("missing challenges/" + a);
  fs.mkdirSync(path.join(OUT, "challenges"), { recursive: true });
  fs.cpSync(from, path.join(OUT, "challenges", a), { recursive: true });
}
write("challenges/family.js", previewScript(read("challenges/family.js"), "challenges/family.js"));
write("wl.css", read("wl.css"));
for (const f of ["preview.js", "preview.css", "sample.js", "fakebase.js"]) write("preview/" + f, fs.readFileSync(path.join(HERE, f), "utf8"));

// The voice feelings practice page (a "Where to learn" link in data.js, written as "voice.html").
let voice = previewPage(read("challenges/voice.html"), "page", "voice.html")
  .replace(/href="\.\/(#[^"]*)?"/g, (_, h) => 'href="/' + (h || "") + '"').replace(/href="index\.html"/g, 'href="/"');
write("challenges/voice.html", voice);

// Old and relative addresses.
const hop = (to, title) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="robots" content="noindex">
<script>location.replace(${to});</script>
</head><body style="font-family:system-ui;padding:40px"><p><a href="/">Wilderland Life Skills Challenges</a></p></body></html>
`;
write("voice.html", hop('"/challenges/voice.html"', "Voice feelings practice"));
// Home is My Children. Old links to a challenge (#c=EN-03.2) or a shared plan (#plan=) open the Challenges map.
const HOME = '(/^#(c=[A-Za-z]{2}-|plan=)/.test(location.hash) ? "/parents/challenges/" + location.hash : "/parents/lifeskills/" + (location.hash || "#c=juniper"))';
write("index.html", hop(HOME, "Wilderland Life Skills: a preview for families"));
write("challenges/index.html", hop(HOME, "Wilderland Life Skills Challenges"));
write("404.html", hop(HOME, "Wilderland Life Skills Challenges"));
write("parents.html", hop('"/parents/passoff/" + location.hash', "Passing off at home"));
write("log.html", hop('"/parents/passoff/log.html"', "Home pass-off log"));

// ---------- 6. Nothing private goes out ----------
// No email address but the preview's own made-up ones, no Firebase keys or hosts, no relay address.
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const shipped = [...OUTPUTS].flatMap(r => { const f = path.join(OUT, r); return fs.statSync(f).isDirectory() ? walk(f) : [f]; }).filter(f => /\.(html|js|css|svg|txt)$/.test(f));
for (const f of shipped) {
  const t = fs.readFileSync(f, "utf8"), rel = path.relative(OUT, f);
  const mails = (t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g) || []).filter(x => !/@example\.invalid$/.test(x) && !/^[^@]*@\d+x\./.test(x));
  if (mails.length) fail(rel + " contains an email address");
  if (/\.html$/.test(f) && /Mr\.? Fox|🦊/.test(t)) fail(rel + " mentions Mr. Fox");
  if (/Summit Session/.test(t)) fail(rel + " still says Summit Session");
  if (/AIza[0-9A-Za-z_-]{20,}|firebaseapp\.com|firebasestorage\.app|workers\.dev|gstatic\.com\/firebasejs/.test(t)) fail(rel + " mentions Firebase or the relay");
}
console.log("Built the preview: " + shipped.length + " files checked, nothing private found.");
