# Speed and Screen Quality: U1 First Order

How fast U1 must be, and what its screens must meet. The targets come from `requirements.md` (NFR numbers) and the answers in `nfr-requirements-questions.md` (Q numbers). The behaviour they apply to is in `functional-spec.md` and `rules.md` (BR numbers), and the 10-second limit is from `contract-summary.md`.

**In "Proven in":** "U1" means before U1 is finished. "Launch" means the whole app is checked again in Performance Validation.

## Speed

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR1.1 | The welcome, menu and order form, and order status pages show their main content within 3 seconds, for at least 95% of visits | At least 40 visits to each page on a mid-range Android phone, with a simulated 4G connection and nothing saved from earlier visits | U1, Launch |
| NFR1.2 | The first visit to any customer page downloads at most 300 KB, after compression. U2 sets its own limit for photos | Automatic check on every pull request | U1 |
| NFR1.3 | The app answers at least 95% of requests within 1 second, measured at the hosting computer, during the load in NFR3.1. This includes placing an order and signing in | Load test | U1, Launch |
| NFR1.4 | The app never works on a request for longer than 8 seconds. After that it stops, saves nothing and answers with a fault. Pages wait 10 seconds (BR4.12), so the answer normally arrives first | Test with a database that is made slow on purpose | U1 |

The app is hosted in Mumbai (Q1), close to the customers, which helps NFR1.1.

NFR1.4 does not replace "Try again". An answer can still be lost on the way, so BR2.9 and BR3.3 always apply.

## Fresh Information

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR2.1 | A saved change shows on every open page that may show it within 15 seconds, for at least 95% of changes | Timed test: at least 40 changes, with a customer, an administrator and a rider page open | U1, Launch |
| NFR2.2 | A page that has not refreshed for 30 seconds says that it may be out of date (BR4.4). The message goes at the first refresh that works | Test that cuts the connection | U1 |
| NFR2.3 | After a lost connection returns, an open page is up to date within 15 seconds, without being reloaded | Test that cuts and restores the connection | U1 |

**How the 15 seconds are shared out**, as a guide for NFR Design:

| Part | At most |
|---|---|
| Until the page asks, or is told, that something changed | 10 seconds |
| The request and its answer, over a phone connection | 3 seconds |
| Showing it | 1 second |
| Spare | 1 second |

## Screens

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR10.1 | Every U1 screen meets WCAG 2.1 level AA, in every state listed in `frontend-components.md` | Automatic check with no failures on every pull request, and one manual check by keyboard and screen reader before U1 is finished | U1 |
| NFR10.2 | Customer and rider pages work at 320 pixels wide, and with text at 200%, without scrolling sideways | Automatic and manual check | U1 |
| NFR11.1 | The whole-order journey works on the current and previous main versions of Chrome on Android, Safari on iPhone, and Chrome and Edge on a computer | Automatic test in each browser type, and one run on a real Android phone and a real iPhone | U1, Launch |

## What Could Miss These Targets

| Risk | What to do |
|---|---|
| The one small computer runs the live app, staging and the database | NFR3.4 and NFR4.6 limit how much each may use |
| Pages that keep asking for changes add work: 40 open pages asking every 10 seconds make 4 requests a second | This is included in the load test (NFR3.1) |
| A weak phone connection | 95%, not 100%, is the target. Pages say when they are out of date |
