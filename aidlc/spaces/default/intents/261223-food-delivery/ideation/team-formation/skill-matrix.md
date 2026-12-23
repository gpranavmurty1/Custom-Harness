# Skill Matrix: Food Delivery App

Compares what the work in `scope-document.md` and `intent-backlog.md` needs with what the team said it can do in `team-formation-questions.md` (T-Q numbers). Risks come from `feasibility-assessment.md`.

## How to Read This

- **Covered:** the team said it has this skill, or it is the normal work of a named role.
- **To check:** likely, but nobody has confirmed it.
- **Gap:** nobody on the team is named for it.

Individual skills were not asked about, so this is by role. The team should correct it.

## Skills Needed and Available

| Skill | Needed for | Who | Status | Basis |
|---|---|---|---|---|
| Deciding priorities and writing requirements | All pieces | BA and product owner | Covered | Role |
| Building the app | B-01 to B-10 | Three developers | Covered | T-Q4, T-Q11 |
| Putting a public website live and keeping it running | Launch and after | Three developers | Covered | T-Q11 |
| Designing screens for phones | B-01 to B-08 | Senior designer | To check | Role; phone experience not stated |
| Connecting to other systems | B-10, the till | Developers | To check | Enterprise experience suggests it (T-Q4) |
| Keeping running costs very low | About ₹1,000 a month | Developers | To check | Enterprise budgets are usually larger |
| Protecting customer data | B-03, B-05, B-06 | Developers | To check | Not asked |
| Testing, including on real phones | All pieces | No named tester | Gap | Not in the team list |
| Indian privacy and food licence rules | B-03, B-09 | Nobody named | Gap | `feasibility-assessment.md` |
| Knowledge of the restaurant's till and daily work | B-05, B-06, B-10 | BA and product owner asks the restaurant | Gap until answered | T-Q7 |

## Single Points of Failure

| Person | Why it matters | Suggested cover |
|---|---|---|
| BA and product owner | The only approver of the lead developer's work, and the only contact with the restaurant | Name a stand-in for absences |
| Lead developer | The only approver of the product owner's work | Name a stand-in, such as a senior developer |
| Senior designer | The only designer | Have designs ready ahead of the build |

## Closing the Gaps

| Gap | Suggested action | Owner | Needed by |
|---|---|---|---|
| No named tester | The developer who reviews a change also tries it out; the designer checks it on real phones | Lead developer | Before building starts |
| Privacy and food licence rules | Get a short review from an adviser in India | BA and product owner | Before launch, ideally during Requirements Analysis |
| The restaurant's till | Get the brand and the maker's answer on connections, fees and timing | BA and product owner | Now |
| The restaurant's daily work | Walk through one order from call to delivery with the restaurant | BA and product owner | Requirements Analysis |
| Low running cost | Compare costs before choosing any service | Lead developer | Before infrastructure is designed |

No outside help is needed to build the app, based on the answers so far. The legal review is the only likely outside cost.
