# Wilderland Life Skills Challenges: preview for families

https://challenges.wilderland.academy is a public preview of the student Challenges page from
[explore.wilderland.academy](https://explore.wilderland.academy/challenges/) (repo `wilderland-academy/explore`),
which needs a school sign-in. It's for prospective families: no sign-in, no real student data.

**Don't edit the built files here** (`index.html`, `challenges/`, `wl.css`, `404.html`, `voice.html`, `parents.html`, `preview/`).
They are rebuilt from explore every night by `.github/workflows/rebuild.yml` (or by hand: Actions › Rebuild preview › Run
workflow). Change challenges in explore; change how the preview works in `build/`.

## How it's built (`build/build.mjs`)
- Renders explore's `_includes/challenges.html` as the Students site and copies the page's own files (`challenges/`, `wl.css`).
- Takes out everything that needs an account: the Explore top bar (`wlnav.js`, which also lists staff), sign-in (`auth.js`)
  and Mr. Fox (`coach/coach.js`). Puts in its own bar and a note (`build/bar.html`), and `build/preview.js` + `preview.css`.
- `preview.js` signs in a made-up student, Juniper, in the grade the visitor picks (K–1, 2–4, 5–6, 7–8; `?as=2-4`), and
  answers `progress.js`'s Firestore reads with sample data made from the current challenge list, all inside the browser.
  So My progress, ranks, not yets, "working on" and the Crew board are the real code with made-up students. Mr. Fox
  buttons open a short explanation. Links into Explore show a note instead of a sign-in page.
- Stops with an error (and publishes nothing) if explore's page changes shape in a way it doesn't recognise, or if any
  built file contains an email address or a Firebase or relay address.
- `noindex`: shared by link, not listed in search engines. Remove the robots line in `build.mjs` to change that.

Run locally: `node build/build.mjs ../explore`, then `python3 -m http.server` and open http://localhost:8000.
If explore is ever made private, add a repo secret `EXPLORE_READ_TOKEN` (fine-grained token, read-only contents of explore).
