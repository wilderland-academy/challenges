# Wilderland Life Skills Challenges: preview for families

https://challenges.wilderland.academy is a public preview of the Parents site's Life Skills pages from
[explore.wilderland.academy](https://explore.wilderland.academy/challenges/) (repo `wilderland-academy/explore`),
which needs a school sign-in. It's for prospective families: the Parents site with a made-up family, no sign-in, no real student data.

**Don't edit the built files here** (`index.html`, `challenges/`, `parents/`, `lifeskills/`, `books/`, `wl.css`, `404.html`,
`voice.html`, `parents.html`, `log.html`, `preview/`).
They are rebuilt from explore every night by `.github/workflows/rebuild.yml` (or by hand: Actions › Rebuild preview › Run
workflow). Change challenges in explore; change how the preview works in `build/`.

## What's in it
- Parents only: no student view and nothing about the student AI coach. `/` opens My Children (old `#c=<challenge>`
  links open the Challenges map).
- `/parents/lifeskills/` My Children: a made-up family (the Alders: Ivy in K, Juniper in 3rd, Rowan in 7th) with
  progress, goals, Summit Session takeaways, books, project ideas and help at home. `#c=ivy|juniper|rowan` opens a child,
  `#schedule` the Labs schedule (8 made-up Labs with notes and links for home).
- `/parents/challenges/` the Parents Challenges map with the children tagged (its family summary is hidden; each child's
  page covers it); `/parents/passoff/` as families see it, minus its "Using AI at home" section.
- All made-up data is in `build/sample.js` (dates are worked out from today, so it always looks current).

## How it's built (`build/build.mjs`)
- Renders explore's `_includes/challenges.html` as the Parents site and copies the page's own files (`challenges/`, `wl.css`).
- Takes out everything that needs an account: the Explore top bar (`wlnav.js`, which also lists staff), sign-in (`auth.js`)
  and the student AI coach. Puts in its own bar and a note (`build/bar.html`), and `build/preview.js` + `preview.css`.
- The Parents pages run explore's own code (`lifeskills/app.js`, `challenges/family.js`) with their Firebase imports
  pointed at `build/fakebase.js`, an in-browser stand-in that answers from `build/sample.js`. Staff emails and Firebase
  keys are stripped from the copies.
- `preview.js` adds the note under the bar, marks the current tab, and answers links into Explore with a note.
- Stops with an error (and publishes nothing) if explore's page changes shape in a way it doesn't recognise, or if any
  built file contains an email address or a Firebase or relay address, or any page mentions Mr. Fox.
- `noindex`: shared by link, not listed in search engines. Remove the robots line in `build.mjs` to change that.

Run locally: `node build/build.mjs ../explore`, then `python3 -m http.server` and open http://localhost:8000.
If explore is ever made private, add a repo secret `EXPLORE_READ_TOKEN` (fine-grained token, read-only contents of explore).
