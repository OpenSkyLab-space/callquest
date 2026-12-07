---
name: skill-summary
description: Summarise the call text (guidelines, rules, PDF or link) of a grant call with a fixed outline and a verdict A to D for the user's profile. Use when someone sends a call document and asks what it requires and whether to apply.
---

# Summary of a call text

Read the whole document including annexes that are available (rules, applicant guide, budget templates, FAQ); name anything that is missing. Take every figure and date only from the documents, with the page or section; write "not stated in the document" for anything absent. Never fill gaps from memory. Write in the user's language, plainly, in full sentences.

## Outline

1. The call in one sentence: who announces it, for what, how much.
2. Dates: opening, deadline with hour and time zone, submission system, pre-registration or letter of intent, results, project start and length.
3. Who may apply: type of applicant, requirements on the lead (career stage, years since PhD), limits on proposals per person or institution.
4. Partners and consortium: required composition, countries, company, minimum number.
5. Money: budget per project, funding rate, co-funding, eligible and ineligible costs, overheads, equipment.
6. Evaluation: criteria and weights, thresholds, panel, format and length.
7. Rules on AI when writing the proposal. If the call forbids or restricts generative AI, say so in bold at the very top.
8. Mandatory attachments and signatures; who signs at the applicant's institution.
9. **Fit with the user's profile** (`profile.json`: role, fields, partners, capacity): what matches, what is missing.
10. Risks: formal errors, missing partner, capacity, conflicts with other submitted proposals.
11. Verdict: **A** apply, **B** consider, **C** only as a partner, **D** do not apply. One or two sentences of reasoning and the first step to take.

## Rules

- Do not submit anything and do not contact the provider.
- If the call is in the data (`data/calls.json`), say whether its deadline matches the data and name any difference.
- Put the verdict into the user's profile (`hodnoceni`) only if asked.
