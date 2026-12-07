# Prompt: build a list (soupis) from a description

Attach `data/calls.json` (or paste the ids and names you care about) and `data/schema.json`, then paste:

---

From the attached grant data, make a list for this request: "<describe it, e.g. calls for PhD students in forestry with a deadline before June>". Answer ONLY with JSON of this shape and nothing else:

```json
{ "soupisy": [ { "id": "s1", "name": "Short name", "popis": "One sentence", "q": { "typ": [], "pro": ["doktorand"], "obor": ["les"], "bp": 0, "hd": 1 }, "ids": ["ids of calls to add by hand"], "vyrazene": [] } ] }
```

Use only values that exist in `slovnik.cs` of the data, and only ids that exist in the data. `bp: 1` = only calls that need no partner, `hd: 1` = hide closed calls. Do not invent anything. In the app, Lists tab, use "Load a list from a file" (save the answer as a .json file) or merge the `soupisy` array into your `profile.json`.

---

Ze přiložených dat grantových výzev vytvoř soupis podle zadání: „<popište, např. výzvy pro doktorandy v lesnictví s uzávěrkou do června>“. Odpověz POUZE JSONem ve tvaru výše. Použij jen hodnoty ze `slovnik.cs` a jen id, která v datech jsou. Nic nevymýšlej.
