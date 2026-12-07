# Instructions for AI coding agents

This is a static, dependency-free web app (`index.html` + `app/`) with a data snapshot (`data/`) and an optional update kit (`kit/`).

- Open `index.html` directly; there is no build step for the app. `data/calls.js` is generated from `data/calls.json` by `python3 kit/build.py`. Never edit `calls.js` by hand.
- Validate data with `python3 kit/validate.py` before and after any change. Run `node tests/core.test.js` for the logic and `node tests/e2e.js` (needs Playwright and Chromium) for the interface.
- Do not add libraries, network requests, analytics or fonts loaded from the internet. The app must work from a file.
- The data must stay anonymous: no names of people (the author metadata in `CITATION.cff`, `.zenodo.json`, `LICENSE`, `LICENSE-DATA` and the READMEs is the only exception), no statements about a team, no e-mail addresses. Run `python3 tests/privacy_check.py` before a release.
- A profile (`profile.json`) is validated by `GRANTY.validateProfile` in `app/core.js`. Keep it backward compatible: raise `PROFILE_VERSION` only with a migration.
- The data rules live in two places that must stay identical: `kit/validate.py` and `G.validateData` in `app/core.js` (the app uses it when a user loads data in Settings).
- Never invent call dates, amounts or success rates. See `kit/skill-update/SKILL.md`.
- Do not submit applications or contact providers.
