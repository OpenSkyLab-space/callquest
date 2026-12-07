# Kit for refreshing your own data (optional)

The app in the parent folder works without this folder. This is how the data in `data/calls.json` are refreshed or extended. Checking dates remains the responsibility of whoever uses them.

| File | What it does |
|---|---|
| `validate.py` | Checks `data/calls.json`: required fields, allowed values, dates, unique ids, that every success rate has a source, that Czech and English labels match. |
| `build.py` | Runs the validation and writes `data/calls.js`, which `index.html` loads. |
| `diff.py` | Compares two snapshots and lists new, removed and changed calls. |
| `skill-update/SKILL.md` | The procedure for an AI agent that can browse the web and edit files: verify deadlines at the providers, add new calls, archive finished ones, bump the version. |
| `skill-summary/SKILL.md` | A template for summarising one call text (also usable as a plain prompt, see `../prompts/call-summary.md`). |
| `sources.json` | Provider websites that appear in the data; the update skill checks these first. Default scope is the Czech Republic and the EU, change it to your country. |
| `weekly-task.md` | Text of a weekly scheduled task for tools that can run one. |

## Update in four steps

1. Keep a copy of the current data: `cp data/calls.json calls.old.json`.
2. Give an AI agent with web and file access the text from `../prompts/data-update.md`.
3. Run `python3 kit/validate.py` and `python3 kit/build.py` (Python 3.8 or newer, no packages).
4. Reload `index.html`. Your profile stays in the browser. `python3 kit/diff.py calls.old.json data/calls.json` shows what changed.

## Rules the data follows

- Every date and success rate comes from a source and has a link. When a source cannot be read, the entry is left unchanged and marked unverified.
- `prace_dni` is a default estimate of person-days, not a fact. Users override it in their profile.
- `stav_text` is one sentence about the call status and is never empty.
- A call whose deadline has passed is moved from `rows` to `archiv` with a link to the source.
- Texts contain no names of people and no statements about your own team.

## Without Python

The app can also load updated data itself: Settings, "Update the data". It accepts a whole `calls.json` or a patch with only new and changed entries (the app copies a ready request for a chat AI with web search). The same data rules are checked in the browser. "Restore the original data" returns to the packaged file.
