# Busy Times and Growth: U1 First Order

How much the app must handle, and when it needs more room. The targets come from `requirements.md` (NFR3) and `nfr-requirements-questions.md` (Q numbers). The behaviour under load is in `functional-spec.md`, `rules.md` and `contract-summary.md`.

**In short:** one restaurant, one small computer, and three times today's busiest hour. The app does not grow by itself. A person decides when to pay for more.

## Expected Use

| What | Now | Target | Source |
|---|---|---|---|
| Orders in the busiest hour | Fewer than 10 | 30 | Q16 in Requirements Analysis, NFR3 |
| Orders in the first month | 50 is the goal | No upper limit set | Success measure in Intent Capture |
| Pages open at once | Not known | 40: about 30 customers and 10 staff | Architect's estimate |

## Requirements

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR3.1 | With 30 orders placed in an hour, each followed to "Delivered", and 40 pages open, NFR1.3 and NFR2.1 are still met and no request fails | One-hour load test on staging | U1, Launch |
| NFR3.2 | When 10 different orders arrive in the same second, all 10 are saved with different numbers. When the same order arrives 10 times in the same second, one is saved (BR2.2, BR2.3) | Automatic test against the real database | U1 |
| NFR3.3 | At twice the target, 60 orders in an hour and 80 open pages, the app may be slower but loses nothing, doubles nothing, and recovers by itself | 15-minute load test | Launch |
| NFR3.4 | During NFR3.1, the computer uses at most 70% of its processor on average and 80% of its memory, with staging running too | Measured in the same test | U1, Launch |
| NFR3.5 | The database and its backups have room for 3 years at 100 orders a day, using at most half of the computer's disk | Fill a test database with that many made-up orders, then measure it and repeat the check of the order list in NFR1.3 | Launch |

Load tests use staging, which shares the live computer (Q1). Once the app is live, they run only outside opening hours.

## When to Add More Room

Any of these starts a decision. None of them changes anything by itself.

| Sign | Then |
|---|---|
| More than 20 orders in one hour, twice in a month | Repeat the load test at three times the new busiest hour |
| Memory above 80%, or disk above 70%, for an hour | The developers look for the cause first, then consider a larger computer |
| NFR1.3 or NFR2.1 missed for a week | The same |

**A larger computer probably breaks the cost limit.** The next size up is listed at about ₹1,100 a month before tax (see `tech-stack-decisions.md`). It would need the product owner's agreement to change the limit of about ₹1,000. Moving staging elsewhere, or switching it off when nobody is testing, comes first.

## Not Needed

- Several computers sharing the work. One is enough for these numbers, and NFR4.1 allows short stops.
- Automatic growth. It makes the bill hard to predict.
- More than one restaurant.
