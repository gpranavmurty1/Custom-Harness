# Tools and Hosting: U1 First Order

What the app is built with and where it runs. It follows `requirements.md` (NFR12, NFR13), `functional-spec.md`, `rules.md`, `contract-summary.md` and `nfr-requirements-questions.md` (Q numbers). All later units use the same tools.

**Status: suggested.** The product owner chose the hosting (Q1) and confirmed the summary. The lead developer still has to agree to everything on this page before U1 is coded. No one on the development team has commented yet.

## At a Glance

| Part | Suggestion | Settled in |
|---|---|---|
| Language | TypeScript, for the pages and the program | Here |
| Program | Node.js, the newest version with long-term support | Here |
| Web pages | React | Here |
| Database | PostgreSQL | Here |
| Hosting | One small rented computer in Mumbai | Here. The provider is chosen in Infrastructure Design |
| Backups | Continuous encrypted copies to separate storage in India | Here. The tool is chosen in Infrastructure Design |
| Small parts: the web framework, database library and test tools | Not chosen | The build plan of Code Generation, by the developers |

## Decisions

### TD-1. One Language: TypeScript

- **Why:** the pages and the program share the exact shapes of requests and answers in `contract-summary.md`. If one side changes, the other fails its check before release. Four developers can work on any part.
- **Good:** one set of tools for tests, style and security checks (NFR12). Free.
- **Bad:** its checks do not cover data that arrives from outside while the app runs, so NFR8.6 is still needed.
- **Also considered:** Python or Java for the program, with TypeScript for the pages. Both work well, but need two sets of tools and a second description of every request. If the team knows one of them much better, that is a good reason to change this.

### TD-2. PostgreSQL

- **Why:** the design depends on saving several blocks' changes together or not at all (BR3.9), on unique values under load (BR2.2, BR2.3), and on restoring to a chosen moment (NFR5.3). PostgreSQL does all three and is free.
- **Good:** well known, and offered by most hosting providers if the app moves later.
- **Bad:** the team has to run and update it on the rented computer.
- **Also considered:** SQLite, a database in one file. It is lighter and suits a small computer, but saves only one change at a time and needs an extra tool for continuous copies. MySQL would also work, with no clear advantage here.

### TD-3. React for the Pages

- **Why:** pages have to refresh in place without losing what someone is typing (BR4.6), and later units add parts to existing pages (contract C6).
- **Good:** widely known, with ready-made accessible parts that can follow Material 3, the chosen look.
- **Bad:** more to download than plain pages, so NFR1.2 sets a limit.
- **Also considered:** plain pages made by the program, with a little code for refreshing. Lighter, but the administrator's order screen gets complicated in U6 and U7.

### TD-4. One Rented Computer in Mumbai (Q1)

- **Why:** it is the only option checked that fits the live app and staging within ₹1,000 a month and keeps details in India.
- **Good:** a fixed price, close to customers, and easy to move elsewhere.
- **Bad:** the team does its own updates (NFR8.8), backups (NFR5.2) and repairs (NFR4.2). One fault stops both copies.
- **Also considered:** see "What It Costs".

Someone on the team has to own this work each month. The plan does not include hours for it yet.

## What It Costs

Published list prices on 30 December 2026, at about ₹92.4 to the dollar. The sources are the price pages of Amazon Lightsail, Render, Neon and Fly.io.

| Option | A month, before tax | With 18% tax | Within ₹1,000? |
|---|---|---|---|
| **One computer with 1 GB of memory**, at $7 | ₹650 | ₹765 | Yes |
| One computer with 2 GB of memory, at $12 | ₹1,110 | ₹1,310 | No |
| Managed program at $7 and database at $6, in Singapore | ₹1,200 | ₹1,420 | No |

**Around the computer**

| Item | Estimate a month, with tax |
|---|---|
| The computer, with 1 GB | ₹765 |
| Backup storage, for a few GB | ₹20 to ₹50 |
| The web address, paid yearly | ₹70 to ₹100 |
| The outside check and alerts | ₹0, on a free plan |
| **Together** | **About ₹855 to ₹915** |

**What is not certain**

- The $7 price is the general list price. It has not been confirmed for Mumbai.
- The 18% tax, the backup storage and the web address are estimates.
- **1 GB of memory is tight** for the live app, staging and the database together. NFR3.4 tests it during U1. If it is not enough, the first step is to switch staging off when nobody uses it. The next size up breaks the limit.
- The dollar rate changes. At ₹100 to the dollar, the total is about ₹915 to ₹975.

## Cost Requirements

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR13.1 | The live app and staging together cost at most ₹1,000 a month, with tax, backups, alerts and the web address | A written estimate before anything is bought, then each monthly bill | Before staging is set up, then monthly |
| NFR13.2 | The team is warned when a month is heading above ₹800 | Set the warning low once, to see it arrive | Launch |
| NFR13.3 | Nothing that charges by use can run without an upper limit | Review of every paid service before it is used | Launch |

**The warning may arrive every month.** The estimate above is already over ₹800. The provider's own bill, without the web address, should be close to it. The level was confirmed in the summary, so it stays. The product owner may want to raise it to ₹900 once the first bill is known.

## Quality of Changes

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR12.1 | All tests pass, and tests run at least 80% of the lines of code, before a change joins `main` | Automatic check on every pull request | U1 |
| NFR12.2 | No serious security finding is open before a change joins `main`. The checks look for leaked passwords and for outside software with known weaknesses | Automatic check on every pull request | U1 |
| NFR12.3 | One automatic test takes an order from "Place order" to "Delivered and paid", against the real program and a real PostgreSQL database | Runs on every pull request | U1 |
| NFR12.4 | Formatting, style and type checks pass before a change joins `main` | Automatic check on every pull request | U1 |

Only outside software with a licence that allows free business use is added. The pull request says why each new piece is needed.
