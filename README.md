# CallQuest

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24932062.svg)](https://doi.org/10.5281/zenodo.24932062)
[![License: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Data: CC BY 4.0](https://img.shields.io/badge/data-CC%20BY%204.0-lightgrey.svg)](LICENSE-DATA)

**[English](#english)** · **[Česky](#česky)**

Download the release package from Zenodo: [10.5281/zenodo.24932062](https://doi.org/10.5281/zenodo.24932062). This README carries the same text as `README.html` in the package, converted for GitHub.

## English

A standalone web page for a small research team to keep track of grant and funding calls: filters, search, a planner that shows when to start writing and where deadlines collide, an explainable match score, your own preparation status and success rate. It runs from a file in your browser. There is no server, no account and no network access.

**Release 1.0.0. The data is a snapshot from 7 December 2026, focused on the Czech Republic and the EU. Nobody promises to update it.** Dates go stale quickly: the app shows the age of the data and of each check, but you are responsible for verifying a deadline at the provider before you rely on it. Later versions of this package are technical fixes only.

**Scope: the Czech research environment.** The data cover national providers (for example GA ČR, TA ČR, the Ministry of Agriculture, OP TAK, DZS, the Czech-German Future Fund) and the EU and international programmes that Czech applicants can use (for example Horizon Europe and ERC, Erasmus+, COST, the Visegrad Fund). The app is not a general international grant search: eligibility labels, amounts and the “for whom” categories assume Czech applicants. To adapt it to another country, change `data/calls.json` and `kit/sources.json`.

Non-technical start: [START_HERE.html](START_HERE.html).

### Use (two steps are enough)

1.  Unzip, double-click `index.html`.
2.  On the welcome screen choose how to set up your profile: with an AI assistant (the button copies a ready text; the assistant returns a `profile.json` that you paste or upload), by hand with a short form, or browse without a profile.

The profile (`profile.json`) holds your role, fields, partners you already have, your writing capacity, hidden and followed calls, your own ratings, preparation status, own calls and lists. It is stored in your browser (`localStorage`) and can be exported and imported. See `profile.example.json` and `data/schema.json`. Keys inside the profile and the data are in Czech; the interface is Czech and English.

### What the app does

- **Calls:** a table of calls with a deadline and a table of programmes without one; filters by type, for whom, field, “no partner needed”, “hide closed”; full-text search (accent-insensitive) across names, status sentences, labels and your notes; the filter is in the address, so a link shares it; a status line says why items are hidden.
- **Plan and capacity:** from the deadline and the estimated person-days it computes the latest start for the calls you mark as “idea” or “writing”, and shows weeks in which deadlines overlap and your capacity falls short.
- **Preparation status and own success rate:** idea, writing, submitted, accepted, rejected, not submitted, plus a verdict A to D and a note. From your decided applications the app computes your own success rate and the real EUR per day of work, and says when the sample is too small (fewer than 5).
- **Recommendations:** calls ordered by a plain sum of points for visible reasons (“suitable for PhD student”, “field matches”, “needs no partner”, “workload fits”). No hidden component; weights are editable in Settings.
- **Own calls:** a form to add a call that is not in the data; it lives in your profile and survives replacing the data.
- **Lists:** saved filters with hand-picked calls, printable, shareable by link or file.
- **Timeline**, **archive** of finished calls with source links, **deadline export** (`deadlines.ics`), **what changed since your last visit**, Czech and English interface.

### Privacy and limits

- Nothing is sent anywhere. The page loads no external scripts, fonts or images.
- Do not paste confidential plans or unsubmitted proposals into public AI tools when setting up a profile.
- The profile setup with an AI was tried with Claude. Other assistants should work, but this was not verified. The profile check on import catches malformed or disallowed values in an AI’s output; whether the answers describe your situation correctly is up to you.
- The interface was tested in Chromium (`tests/e2e.js`, 52 checks). Current Firefox and Safari should work; they were not part of the test run.
- Call names and status sentences are in Czech. The interface and labels are Czech and English.
- 18 programme entries have no source link. They are groups of several programmes (for example “Digital Europe, LIFE, EIT”) or general categories (for example large private foundations). Some of them state dates without a link; verify those at the provider. Entries marked “unverified” were not checked at the source.
- The data contain no names of people and no statements about any team.

### Contents

| Path                                                      | What it is                                                                                                                                |
|-----------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| `index.html`                                              | The app. Open it directly.                                                                                                                |
| `START_HERE.html`, `README.html`                          | Instructions (this file).                                                                                                                 |
| `profile.example.json`                                    | Example of a personal profile.                                                                                                            |
| `app/`                                                    | `core.js` logic, `i18n.js` texts, `ui.js` interface, `style.css`.                                                                         |
| `data/`                                                   | `calls.json` the snapshot, `calls.js` the same for the browser (generated), `schema.json`.                                                |
| `prompts/`                                                | Texts for AI assistants: `profile-setup.md`, `lists.md`, `call-summary.md`, `data-update.md`.                                             |
| `kit/`                                                    | Optional: `validate.py`, `build.py`, `diff.py`, `sources.json`, `weekly-task.md`, `skill-update/`, `skill-summary/`; see `kit/README.md`. |
| `tests/`                                                  | Optional, not needed to use the app: `core.test.js`, `i18n.test.js`, `e2e.js`, `privacy_check.py`.                                        |
| `LICENSE`, `LICENSE-DATA`, `CITATION.cff`, `.zenodo.json` | Licences and citation metadata.                                                                                                           |
| `AGENTS.md`, `CLAUDE.md`                                  | Rules for AI coding agents that edit the package.                                                                                         |

### Updating the data

The data are a snapshot from 7 December 2026. Deadlines move and calls close, so after a few weeks parts of the data will be wrong. **You keep the data current yourself, and the package is built for exactly that.** The update is a job for an AI agent; you only start it and check the result. Check every deadline at the provider before you rely on it.


#### How to update the data: three steps

1.  Use an AI agent that can browse the web and edit files (for example Claude Code or another coding agent) in one of two ways: **on your computer** with access to this folder, **or on the web** with this folder uploaded to a repository (for example on GitHub).
2.  Paste this one request and wait until it finishes:  
    `Update the data in this folder: follow kit/skill-update/SKILL.md, run the checks and tell me what changed and what you could not verify.`
3.  Read the agent’s report, then reload `index.html` in the browser. Your profile stays. Done.

The agent makes the backup copy, runs the checks and builds the data file itself. Doing those parts by hand is described below and in `kit/README.md`.

**Option without installing anything:** in *Settings → Update the data* copy the request, give it together with your `data/calls.json` to a chat AI that can search the web, and load its JSON answer back in the same place. A chat usually checks fewer entries than an agent does. The app checks the answer before it uses it, and “Restore the original data” undoes it. The data stay in this browser only. This route is tested in the app, but not yet with a real chat AI.


**How it works in detail:**

1.  **What you need:** an AI agent that can browse the web and read and write files in a folder, and Python 3.8 or newer. The agent runs either **on your computer** with access to this folder, **or on the web** with this folder in a repository (for example a private one on GitHub). Examples are Claude Code or another coding agent with web access. The procedure was written and tried with Claude Code in mind; other agents should manage it, but that has not been verified. A plain chat window cannot verify deadlines.
2.  **Start it:** open this folder in the agent and paste the one-line request from the box above (a longer version is in `prompts/data-update.md`). The agent first makes a backup copy `calls.old.json`, then follows `kit/skill-update/SKILL.md`: it checks the deadlines at the providers listed in `kit/sources.json`, adds new calls that fit, moves finished ones to the archive, rewrites the status sentences and raises the version. It must not invent dates; what it cannot verify stays marked “unverified”.
3.  **Check and build:** the agent runs `python3 kit/validate.py`, `python3 kit/build.py` and the comparison `python3 kit/diff.py calls.old.json data/calls.json` itself and reports the result. You can repeat them by hand (Python 3.8 or newer, no packages needed; on Windows the command may be `python`). Read the list of added, removed and changed calls before you trust the new data, then reload `index.html`. Your profile stays in the browser.
4.  **Make it regular:** `kit/weekly-task.md` is the text for a weekly scheduled task in tools that can run one. Otherwise repeat step 2 by hand, for example once a month or before a planning meeting.
5.  **Share it:** if a team uses one copy of the folder (for example on a shared drive), one update serves everybody. Every person’s profile stays in their own browser.
6.  **Other country or funders:** change `kit/sources.json` and the starting data. Calls you want to add just for yourself go to the “Own calls” tab and need no change of the data.

Limits: depending on your tool, the agent may use your quota or cost money. The scripts in `kit/` were tested; the agent procedure itself has not been run end to end, so read the first diff carefully. You stay responsible for what you apply to.

### Tests (optional)

`node tests/core.test.js` (logic, no dependencies), `node tests/i18n.test.js`, `node tests/e2e.js` (browser checks; needs Playwright), `python3 kit/validate.py`, `python3 tests/privacy_check.py`.

### Licence, authorship, citation

Code: MIT (`LICENSE`). Data and texts: CC BY 4.0 (`LICENSE-DATA`). The data are facts from public websites of the providers, summarised in our own words with a link to each source; the providers' names and pages remain theirs.

Author: Jan Komárek, Czech University of Life Sciences Prague (ORCID [0000-0002-3505-6755](https://orcid.org/0000-0002-3505-6755)). Created within the OpenSkyLab.space (OSL) activities. The software was developed with the help of an AI assistant (Claude, Anthropic); the author reviewed and tested the result. Cite as: Komárek, J. (2026). CallQuest: standalone overview of grant calls (version 1.0.0). Zenodo. <https://doi.org/10.5281/zenodo.24932062>. Machine-readable form: `CITATION.cff`.

---

## Česky

Samostatná webová stránka pro malý výzkumný tým, který hlídá grantové a dotační výzvy: filtry, vyhledávání, plánovač, který ukáže, kdy začít psát a kde se termíny srážejí, vysvětlitelné skóre shody, vlastní stav příprav a vlastní úspěšnost. Běží ze souboru v prohlížeči. Nemá server, účet ani přístup k síti.

**Vydání 1.0.0. Data jsou snímek ze 7. prosince 2026 se zaměřením na Českou republiku a EU. Nikdo neslibuje jejich aktualizaci.** Termíny rychle stárnou: aplikace ukazuje stáří dat i jednotlivých kontrol, ale ověřit termín u poskytovatele před jeho použitím je na vás. Další verze balíčku budou jen technické opravy.

**Zaměření: české výzkumné prostředí.** Data pokrývají národní poskytovatele (například GA ČR, TA ČR, MZe, OP TAK, DZS, Česko-německý fond budoucnosti) a evropské i mezinárodní programy, které mohou využít čeští žadatelé (například Horizont Evropa a ERC, Erasmus+, COST, Visegrádský fond). Aplikace není obecný mezinárodní vyhledávač grantů: štítky způsobilosti, částky i kategorie „pro koho“ počítají s českými žadateli. Pro jinou zemi je potřeba upravit `data/calls.json` a `kit/sources.json`.

Start bez techniky: [START_HERE.html](START_HERE.html?lang=cs).

### Použití (stačí dva kroky)

1.  Rozbalte zip a dvojklikem otevřete `index.html`.
2.  Na uvítací obrazovce zvolte, jak nastavit profil: s AI asistentem (tlačítko zkopíruje hotový text, asistent vrátí `profile.json`, který vložíte nebo nahrajete), ručně krátkým formulářem, nebo jen procházet bez profilu.

Profil (`profile.json`) obsahuje vaši roli, obory, partnery, které už máte, kapacitu na psaní, skryté a sledované výzvy, vlastní hodnocení, stav příprav, vlastní výzvy a soupisy. Ukládá se ve vašem prohlížeči (`localStorage`) a lze ho exportovat a importovat. Viz `profile.example.json` a `data/schema.json`. Klíče uvnitř profilu a dat jsou česky; rozhraní je česky a anglicky.

### Co aplikace umí

- **Výzvy:** tabulka výzev s termínem a tabulka programů bez termínu; filtry podle typu, pro koho, oboru, „nepotřebuje partnera“, „skrýt uzavřené“; fulltext (bez ohledu na diakritiku) přes názvy, věty o stavu, štítky i vaše poznámky; filtr je v adrese, takže ho sdílí odkaz; stavový řádek říká, proč jsou některé položky skryté.
- **Plán a kapacita:** z termínu a odhadu osobodnů spočítá nejzazší začátek pro výzvy označené „nápad“ nebo „psaní“ a ukáže týdny, kdy se termíny překrývají a kapacita nestačí.
- **Stav příprav a vlastní úspěšnost:** nápad, psaní, podáno, přijato, zamítnuto, nepodáno, k tomu verdikt A až D a poznámka. Z rozhodnutých žádostí aplikace spočítá vaši úspěšnost a skutečné EUR na den práce a upozorní, že vzorek je malý (méně než 5).
- **Doporučení:** výzvy seřazené podle prostého součtu bodů za viditelné důvody („hodí se pro doktoranda“, „obor sedí“, „nepotřebuje partnera“, „pracnost vychází“). Žádná skrytá složka; váhy jdou upravit v Nastavení.
- **Vlastní výzvy:** formulář pro výzvu, která v datech není; je uložena v profilu a přežije výměnu dat.
- **Soupisy:** uložené filtry s ručně vybranými výzvami, tisknutelné, sdílitelné odkazem nebo souborem.
- **Časová osa**, **archiv** skončených výzev s odkazy na zdroje, **export termínů** (`deadlines.ics`), **co se změnilo od poslední návštěvy**, rozhraní česky a anglicky.

### Soukromí a omezení

- Nic se nikam neodesílá. Stránka nenačítá externí skripty, písma ani obrázky.
- Při nastavování profilu s AI nevkládejte do veřejných nástrojů důvěrné plány ani nepodané žádosti.
- Nastavení profilu s AI bylo vyzkoušeno s Claude. Jiní asistenti by měli fungovat, ale ověřeno to nebylo. Kontrola profilu při importu zachytí chybný formát nebo nepovolené hodnoty ve výstupu AI; zda odpovědi správně popisují vaši situaci, musíte posoudit vy.
- Rozhraní bylo testováno v Chromiu (`tests/e2e.js`, 52 kontrol). Aktuální Firefox a Safari by měly fungovat, ale nebyly součástí testu.
- Názvy výzev a věty o stavu jsou česky. Rozhraní a štítky jsou česky a anglicky.
- 18 položek v programech nemá odkaz na zdroj. Jsou to skupiny více programů (například „Digital Europe, LIFE, EIT“) nebo obecné kategorie (například velké soukromé nadace). U některých jsou uvedena data bez odkazu; ověřte je u poskytovatele. Položky označené „neověřeno“ nebyly u zdroje zkontrolovány.
- Data neobsahují jména osob ani tvrzení o nějakém týmu.

### Obsah

| Cesta                                                     | Co to je                                                                                                                                   |
|-----------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| `index.html`                                              | Aplikace. Otevřete ji přímo.                                                                                                               |
| `START_HERE.html`, `README.html`                          | Návody (tento soubor).                                                                                                                     |
| `profile.example.json`                                    | Příklad osobního profilu.                                                                                                                  |
| `app/`                                                    | `core.js` logika, `i18n.js` texty, `ui.js` rozhraní, `style.css`.                                                                          |
| `data/`                                                   | `calls.json` snímek, `calls.js` totéž pro prohlížeč (generované), `schema.json`.                                                           |
| `prompts/`                                                | Texty pro AI asistenty: `profile-setup.md`, `lists.md`, `call-summary.md`, `data-update.md`.                                               |
| `kit/`                                                    | Volitelné: `validate.py`, `build.py`, `diff.py`, `sources.json`, `weekly-task.md`, `skill-update/`, `skill-summary/`; viz `kit/README.md`. |
| `tests/`                                                  | Volitelné, k používání aplikace nejsou potřeba: `core.test.js`, `i18n.test.js`, `e2e.js`, `privacy_check.py`.                              |
| `LICENSE`, `LICENSE-DATA`, `CITATION.cff`, `.zenodo.json` | Licence a metadata pro citování.                                                                                                           |
| `AGENTS.md`, `CLAUDE.md`                                  | Pravidla pro AI agenty, kteří balíček upravují.                                                                                            |

### Aktualizace dat

Data jsou snímek ze 7. prosince 2026. Termíny se posouvají a výzvy se uzavírají, takže po několika týdnech bude část dat neplatná. **Data si udržujete aktuální sami a balíček je přesně pro to postavený.** Aktualizaci dělá AI agent; vy ji jen spustíte a zkontrolujete výsledek. Každý termín si před použitím ověřte u poskytovatele.


#### Jak aktualizovat data: tři kroky

1.  Použijte AI agenta, který umí procházet web a upravovat soubory (například Claude Code nebo jiného programátorského agenta), jedním ze dvou způsobů: **na počítači** s přístupem k této složce, **nebo na webu** s touto složkou nahranou v repozitáři (například na GitHubu).
2.  Vložte tento jeden požadavek a počkejte, až agent skončí:  
    `Aktualizuj data v této složce: řiď se souborem kit/skill-update/SKILL.md, spusť kontroly a napiš mi, co se změnilo a co se nepodařilo ověřit.`
3.  Přečtěte si zprávu agenta a pak znovu načtěte `index.html` v prohlížeči. Váš profil zůstane. Hotovo.

Zálohu, kontroly a sestavení datového souboru udělá agent sám. Ruční provedení těchto částí je popsáno níže a v `kit/README.md`.

**Možnost bez instalace:** v *Nastavení → Aktualizovat data* zkopírujte zadání, dejte ho spolu se souborem `data/calls.json` chatu s AI, který umí hledat na webu, a jeho odpověď ve formátu JSON načtěte zpátky na stejném místě. Chat obvykle ověří méně položek než agent. Aplikace odpověď před použitím zkontroluje a „Vrátit původní data“ ji zruší. Data zůstávají jen v tomto prohlížeči. Tato cesta je otestovaná v aplikaci, ale ještě ne se skutečným chatem s AI.


**Jak to funguje podrobněji:**

1.  **Co potřebujete:** AI agenta, který umí procházet web a číst a zapisovat soubory ve složce, a Python 3.8 nebo novější. Agent běží buď **na vašem počítači** s přístupem k této složce, **nebo na webu** s touto složkou v repozitáři (například soukromém na GitHubu). Příkladem je Claude Code nebo jiný programátorský agent s přístupem na web. Postup je psaný a zkoušený s ohledem na Claude Code; jiní agenti by ho měli zvládnout, ale ověřeno to nebylo. Obyčejné chatovací okno termíny ověřit neumí.
2.  **Spuštění:** otevřete tuto složku v agentovi a vložte mu jednovětý požadavek z rámečku výše (delší verze je v `prompts/data-update.md`). Agent nejdřív udělá zálohu `calls.old.json` a pak se řídí souborem `kit/skill-update/SKILL.md`: ověří termíny u poskytovatelů uvedených v `kit/sources.json`, doplní nové výzvy, které se hodí, přesune skončené do archivu, přepíše věty o stavu a zvýší verzi. Nesmí vymýšlet data; co neověří, zůstane označené „neověřeno“.
3.  **Kontrola a sestavení:** agent sám spustí `python3 kit/validate.py`, `python3 kit/build.py` a porovnání `python3 kit/diff.py calls.old.json data/calls.json` a výsledek ohlásí. Můžete je zopakovat ručně (Python 3.8 nebo novější, žádné balíčky; ve Windows může být příkaz `python`). Seznam přidaných, zmizelých a změněných výzev si přečtěte dřív, než novým datům uvěříte, a pak znovu načtěte `index.html`. Váš profil zůstane v prohlížeči.
4.  **Aby to bylo pravidelné:** `kit/weekly-task.md` je text týdenní naplánované úlohy pro nástroje, které je umí. Jinak krok 2 opakujte ručně, třeba jednou měsíčně nebo před poradou o plánování.
5.  **Sdílení:** když tým používá jednu kopii složky (například na sdíleném disku), jedna aktualizace poslouží všem. Profil každého zůstává v jeho vlastním prohlížeči.
6.  **Jiná země nebo jiní poskytovatelé:** upravte `kit/sources.json` a výchozí data. Výzvy, které chcete přidat jen pro sebe, patří na kartu „Vlastní výzvy“ a data se kvůli nim měnit nemusí.

Omezení: podle nástroje může agent spotřebovat váš limit nebo stát peníze. Skripty v `kit/` byly otestovány; postup pro agenta sám nebyl dosud spuštěn celý od začátku do konce, takže první diff čtěte pozorně. Za to, o co žádáte, odpovídáte vy.

### Testy (volitelné)

`node tests/core.test.js` (logika, bez závislostí), `node tests/i18n.test.js`, `node tests/e2e.js` (kontroly v prohlížeči; potřebuje Playwright), `python3 kit/validate.py`, `python3 tests/privacy_check.py`.

### Licence, autorství, citování

Kód: MIT (`LICENSE`). Data a texty: CC BY 4.0 (`LICENSE-DATA`). Data jsou fakta z veřejných webů poskytovatelů, shrnutá vlastními slovy s odkazem na každý zdroj; názvy a stránky poskytovatelů zůstávají jejich.

Autor: Jan Komárek, Česká zemědělská univerzita v Praze (ORCID [0000-0002-3505-6755](https://orcid.org/0000-0002-3505-6755)). Vzniklo v rámci aktivit OpenSkyLab.space (OSL). Software vznikl s pomocí AI asistenta (Claude, Anthropic); autor výsledek zkontroloval a otestoval. Citujte: Komárek, J. (2026). CallQuest: standalone overview of grant calls (verze 1.0.0). Zenodo. <https://doi.org/10.5281/zenodo.24932062>. Strojově čitelně: `CITATION.cff`.
