// Builds the public families' preview of the student Challenges page from the explore repo.
//
//   node build/build.mjs <path to an explore checkout>
//
// Explore (explore.wilderland.academy) needs a school sign-in. This preview is the same student page, from the same
// files, with everything that needs an account taken out: no sign-in, no Firebase, no Mr. Fox chat, no staff lists.
// A made-up student (build/preview.js) stands in so families can see My progress, ranks and the Crew board.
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
const read = p => fs.readFileSync(path.join(SRC, p), "utf8");
const fail = m => { console.error("build: " + m); process.exit(1); };
const warn = m => console.warn("build: warning: " + m);

// ---------- 1. Render the Jekyll include as the Students site ----------
// Only the Liquid explore uses today: if / elsif / else / endif / unless / endunless on include.site == "x".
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
  const stack = [{ on: true, taken: true }];   // on: emit text; taken: a branch of this block already matched
  const live = () => stack.every(s => s.on);
  while ((m = tok.exec(src))) {
    if (live()) out += src.slice(last, m.index);
    last = tok.lastIndex;
    const [, tag, expr] = m, top = stack[stack.length - 1];
    if (tag === "if" || tag === "unless") { const v = tag === "if" ? test(expr) : !test(expr); stack.push({ on: v, taken: v, kind: tag }); }
    else if (tag === "elsif") { const v = !top.taken && test(expr); top.on = v; top.taken = top.taken || v; }
    else if (tag === "else") { top.on = !top.taken; top.taken = true; }
    else { if (stack.length < 2) fail("unbalanced Liquid"); stack.pop(); }
  }
  if (stack.length !== 1) fail("unbalanced Liquid");
  out += src.slice(last);
  return out.replace(/\{\{\s*include\.(\w+)\s*\}\}/g, (_, k) => vars[k]);
}
let html = liquid(read("_includes/challenges.html"), { site: "students" });

// ---------- 2. Swap the account-only parts for the preview's own ----------
// Required: if one of these isn't found, explore changed shape and a person should look before it ships.
function must(from, to, what) {
  const n = html.split(from).length - 1;
  if (n === 0) fail("couldn't find " + what);
  html = html.split(from).join(to);
}
// Nice to have: wording that only reads wrong in a preview. Warn, don't stop.
function should(from, to, what) {
  if (!html.includes(from)) { warn("wording changed, check: " + what); return; }
  html = html.split(from).join(to);
}
const BAR = fs.readFileSync(path.join(HERE, "bar.html"), "utf8").trim();
// The shared Explore bar: its script sends signed-out visitors to the Explore sign-in page and holds staff lists.
html = html.replace(/<div class="wlbar"[^>]*><\/div><script src="\/wlnav\.js"><\/script>/, () => BAR);
if (html.includes("wlnav.js")) fail("the Explore top bar is still in the page");
must('<script type="module" src="/coach/coach.js"></script>', "", "the Mr. Fox script");
html = html.replace(/<script type="module" src="\/auth\.js"[^>]*><\/script>/, "");
if (html.includes("/auth.js")) fail("the sign-in script is still in the page");
must('<script src="/challenges/data.js"></script>', '<script src="/preview/preview.js"></script>\n<script src="/challenges/data.js"></script>', "the data script");
must('<link rel="stylesheet" href="/wl.css">', '<link rel="stylesheet" href="/wl.css">\n<link rel="stylesheet" href="/preview/preview.css">', "the shared stylesheet");
must("<title>Wilderland Challenges</title>",
  '<title>Wilderland Life Skills Challenges: a preview for families</title>\n<meta name="robots" content="noindex">\n<link rel="canonical" href="https://challenges.wilderland.academy/">', "the page title");
// Families can't open Explore's Parents pages without an account.
html = html.replace(/\s*<a href="\/parents\/passoff\/">[^<]*<\/a>/g, "");
should("Your plan is saved to your account, so it follows you to any device.", "In this preview, your plan is saved in this browser only.", "the plan note");
should("Your plan is saved to your account. The plan link", "In this preview, your plan is saved in this browser only. The plan link", "the plan sheet note");
if (/href="\/(parents|guides|goals|coach|students|lifeskills)\//.test(html)) warn("the page still links into Explore; preview.js will catch the click");
fs.writeFileSync(path.join(OUT, "index.html"), html);

// ---------- 3. Copy the page's own files ----------
const ASSETS = ["styles.css", "data.js", "ai.js", "app.js", "modal.js", "progress.js", "icons.svg", "LUCIDE-LICENSE.txt", "fonts", "img", "voice"];
const dest = path.join(OUT, "challenges");
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
for (const a of ASSETS) {
  const from = path.join(SRC, "challenges", a);
  if (!fs.existsSync(from)) fail("missing challenges/" + a);
  fs.cpSync(from, path.join(dest, a), { recursive: true });
}
fs.copyFileSync(path.join(SRC, "wl.css"), path.join(OUT, "wl.css"));
fs.mkdirSync(path.join(OUT, "preview"), { recursive: true });
for (const f of ["preview.js", "preview.css"]) fs.copyFileSync(path.join(HERE, f), path.join(OUT, "preview", f));

// The voice feelings practice page (a "Where to learn" link in data.js, written as "voice.html").
let voice = read("challenges/voice.html");
voice = voice.replace(/<div class="wlbar"[^>]*><\/div><script src="\/wlnav\.js"><\/script>/, () => BAR)
  .replace(/<script type="module" src="\/auth\.js"[^>]*><\/script>/, "")
  .replace('<link rel="stylesheet" href="/wl.css">', '<link rel="stylesheet" href="/wl.css">\n<link rel="stylesheet" href="/preview/preview.css">\n<meta name="robots" content="noindex">')
  .replace(/href="\.\/(#[^"]*)?"/g, (_, h) => 'href="/' + (h || "") + '"').replace(/href="index\.html"/g, 'href="/"');
if (/wlnav\.js|\/auth\.js/.test(voice)) fail("voice.html still has the Explore bar or sign-in");
fs.writeFileSync(path.join(dest, "voice.html"), voice);

// Old and relative addresses.
const hop = (to, title) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="robots" content="noindex">
<script>location.replace(${to});</script>
</head><body style="font-family:system-ui;padding:40px"><p><a href="/">Wilderland Life Skills Challenges</a></p></body></html>
`;
fs.writeFileSync(path.join(OUT, "voice.html"), hop('"/challenges/voice.html"', "Voice feelings practice"));
fs.writeFileSync(path.join(dest, "index.html"), hop('"/" + location.hash', "Wilderland Life Skills Challenges"));
fs.writeFileSync(path.join(OUT, "404.html"), hop('"/" + location.hash', "Wilderland Life Skills Challenges"));
// Old pages from before the move to Explore: the parent guide now needs an Explore account.
fs.writeFileSync(path.join(OUT, "parents.html"), hop('"/#how"', "Wilderland Life Skills Challenges"));

// ---------- 4. Nothing private goes out ----------
// No email addresses (Explore's shared scripts list staff), no Firebase project, no relay address.
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const shipped = walk(OUT).filter(f => /\.(html|js|css|svg|txt)$/.test(f) && !/[\\/](build|\.git|\.github)[\\/]/.test(f));
for (const f of shipped) {
  const t = fs.readFileSync(f, "utf8"), rel = path.relative(OUT, f);
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/.test(t.replace(/@(media|font-face|import|keyframes|supports|charset)\b/g, ""))) fail(rel + " contains an email address");
  if (/apiKey|firebaseio|identitytoolkit|workers\.dev/.test(t)) fail(rel + " mentions Firebase or the relay");
}
console.log("Built the preview: " + shipped.length + " files checked, nothing private found.");
