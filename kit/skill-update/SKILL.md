---
name: skill-update
description: Refresh the grant-calls data snapshot (data/calls.json) by verifying deadlines at the providers, adding fitting new calls, archiving finished ones and bumping the version. Use when asked to update the grant overview data.
---

# Updating the grant-calls snapshot

Work inside the package folder. Never invent a date, an amount or a success rate. A plain chat without web access cannot do this task; say so and stop.

## Steps

1. **Copy first.** `cp data/calls.json calls.old.json`.
2. **Read** `data/calls.json`, `data/schema.json` and `kit/sources.json`.
3. **Verify, nearest first.** For each entry in `rows` whose `overeno` is empty or older than 30 days, and whose deadline is within three months, open the `zdroj` link and read the provider page (or the official call text). Then the rest of `rows` with deadlines within about eight weeks, then estimates (`est: true`) whose call may already have been published. Finally look at `programy` with a status of `nevyhlaseno`, `ohlaseno`, `uzavreno` or `neovereno` for a new call.
4. **For every checked entry** set `overeno` to today, `jistota` (`overeno`, `harmonogram`, `odhad`, `neovereno`), `stav_vyzvy` (see `schema.json`) and a one-sentence `stav_text` saying what is announced, when the call is expected and why, or that no date could be found. If a deadline moved, change `start`, `end`, `label` and `more`.
5. **New calls.** Search the providers in `sources.json` and other reliable sources for calls that fit the user's fields. Add each with a deadline to `rows`, others to `programy`, with labels only from `slovnik` (`obory: ["vse"]` = no field restriction; an empty `partner` list = needs nobody), a `zdroj` link, an estimate `prace_dni`, and `castka_eur` where the provider states it.
6. **Success rate.** Fill `uspesnost` only when the provider publishes the share of supported proposals in the last round, and put the source in `uspesnost_zdroj`. Otherwise leave it `null`.
7. **Finished calls.** Move any entry in `rows` whose last deadline has passed and that has no next round to `archiv`: `{id, name, skoncila, jak, zdroj}`. If the call returns each year, change it to the next expected round with `est: true` instead.
8. **Stale wording.** Reread every `stav_text` and `label` for phrases that the passing of time made wrong ("open until", "expected", "remaining") and rewrite them in the correct tense.
9. **Version.** Set `snimek` to today and raise `verze` (minor for data changes). Keep amounts at the stated `kurz_czk_eur`.
10. **Check and build.** `python3 kit/validate.py`, fix errors, then `python3 kit/build.py`.
11. **Report** with `python3 kit/diff.py calls.old.json data/calls.json`, and list the entries you could not verify and why. Write the report in plain language for a person who does not read JSON: what was added, removed and changed, what could not be verified, and that the user should reload `index.html` (the profile stays).

## Rules

- Texts contain no personal names and no statements about a team ("we", "our").
- Do not copy long passages from provider pages; summarise in your own words and keep the link.
- Do not submit anything anywhere and do not contact providers.
