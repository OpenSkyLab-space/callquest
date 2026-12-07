# Prompt: update the data (AI with web access and file access)

Needs an AI that can browse the web and edit files in this folder (for example Claude Code, or another agent). A plain chat window cannot verify deadlines and must not be used for this.

---

Short version (usually enough):

> Update the data in this folder: follow kit/skill-update/SKILL.md, run the checks and tell me what changed and what you could not verify.

Longer version:


Open `kit/skill-update/SKILL.md` and follow it. The working folder is this package. Check the calls in `data/calls.json` against their sources, update dates and status sentences, add new calls that fit my profile, remove or archive finished ones, bump `verze` and `snimek`, run `python3 kit/validate.py` and `python3 kit/build.py`, and finish with `python3 kit/diff.py <old copy> data/calls.json`. Do not invent dates or success rates; when a source cannot be read, leave the entry unchanged and say so.
