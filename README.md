# Wilderland Life Skills Challenges: preview for families

https://challenges.wilderland.academy is a public preview of the student Challenges page from
[explore.wilderland.academy](https://explore.wilderland.academy/challenges/) (repo `wilderland-academy/explore`),
which needs a school sign-in. It's for prospective families: no sign-in, no real student data.

**Don't edit the built files here** (`index.html`, `challenges/`, `parents/`, `lifeskills/`, `books/`, `wl.css`, `404.html`,
`voice.html`, `parents.html`, `log.html`, `preview/`).
They are rebuilt from explore every night by `.github/workflows/rebuild.yml` (or by hand: Actions › Rebuild preview › Run
workflow). Change challenges in explore; change how the preview works in `build/`.

## What's in it
- `/` the student Challenges page, as a made-up student in the grade the visitor picks (`?as=K-1|2-4|5-6|7-8`).
- `/parents/lifeskills/` My Children: a made-up family (the Alders: Ivy in K, Juniper in 3rd, Rowan in 7th) with
  progress, goals, Summit Session takeaways, books, project ideas and help at home. `#c=ivy|juniper|rowan` opens a child,
  `#schedule` the Labs schedule (8 made-up Labs with notes and links for home).
- `/parents/challenges/` the Parents Challenges map with the children tagged; `/parents/passoff/` and `/parents/ai/`
  as families see them.
- All made-up data is in `build/sample.js` (dates are worked out from today, so it always looks current).

## How it's built (`build/build.mjs`)
- Renders explore's `_includes/challenges.html` as the Students site and copies the page's own files (`challenges/`, `wl.css`).
- Takes out everything that needs an account: the Explore top bar (`wlnav.js`, which also lists staff), sign-in (`auth.js`)
  and Mr. Fox (`coach/coach.js`). Puts in its own bar and a note (`build/bar.html`), and `build/preview.js` + `preview.css`.
- The Parents pages run explore's own code (`lifeskills/app.js`, `challenges/family.js`) with their Firebase imports
  pointed at `build/fakebase.js`, an in-browser stand-in that answers from `build/sample.js`. Staff emails and Firebase
  keys are stripped from the copies.
- `preview.js` signs in a made-up student, Juniper, in the grade the visitor picks (K–1, 2–4, 5–6, 7–8; `?as=2-4`), and
  answers `progress.js`'s Firestore reads with sample data made from the current challenge list, all inside the browser.
  So My progress, ranks, not yets, "working on" and the Crew board are the real code with made-up students. Mr. Fox
  buttons open a short explanation. Links into Explore show a note instead of a sign-in page.
- Stops with an error (and publishes nothing) if explore's page changes shape in a way it doesn't recognise, or if any
  built file contains an email address or a Firebase or relay address.
- `noindex`: shared by link, not listed in search engines. Remove the robots line in `build.mjs` to change that.

Run locally: `node build/build.mjs ../explore`, then `python3 -m http.server` and open http://localhost:8000.
If explore is ever made private, add a repo secret `EXPLORE_READ_TOKEN` (fine-grained token, read-only contents of explore).
