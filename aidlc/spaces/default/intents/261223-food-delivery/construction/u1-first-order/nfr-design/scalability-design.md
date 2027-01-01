# Busy Times: How U1 Meets Its Targets

This design follows `scalability-requirements.md` (NFR3), `reliability-requirements.md` (NFR4.6), `tech-stack-decisions.md`, `functional-spec.md`, `contract-summary.md` and the answers in `nfr-design-questions.md` (Q numbers).

**In short:** one computer is enough. The scarce thing is memory, so each part gets a fixed share, and staging is off while customers order.

## Expected Work

| Work | In the target hour (NFR3.1) |
|---|---|
| 40 open pages asking every 8 seconds | 5 requests a second |
| 30 orders, each with about 6 changes until delivery | 180 changes in an hour, or 1 every 20 seconds |
| Practice order (see `observability-design.md`) | 1 a minute |

This is light work. The app is one program with one database, and does not need a queue, a second copy or a memory store.

## Sharing the Memory

The computer has 1 GB, of which about 950 MB can be used. **These are estimates.** They are measured in the load test.

| Part | Estimate | Fixed upper limit |
|---|---|---|
| Operating system | 160 MB | None |
| Live database | 160 MB | 250 MB |
| Live app, including 2 password checks at once | 240 MB | 350 MB |
| Web server | 30 MB | 60 MB |
| Sending backups | 30 MB | 80 MB |
| **Live parts together** | **620 MB, about 65%** | |
| Staging app and database | 240 MB | 260 MB |
| **With staging** | **860 MB, about 90%** | |

The limit in NFR3.4 is 80%. So staging and a busy live app do not fit together.

- If a live part passes its own limit, it is restarted by itself.
- **The limits together are more than the computer has.** They stop one part from growing without end, but do not protect the live app alone. What protects it outside opening hours is the order in which the computer stops things when memory runs out: staging first, the live database last.
- 512 MB of the disk serves as emergency memory. It prevents a sudden stop, but is slow. Using it for more than 10 minutes gives a warning.
- Staging also gets at most a quarter of the processor's time, when the live app wants it, and 5 GB of the disk.

## When Staging Runs (Q3)

| Period | Staging |
|---|---|
| Before real customers use the app | Always |
| Afterwards, outside opening hours | On, from 30 minutes after closing until 30 minutes before opening |
| Afterwards, during opening hours | Off, by a timer. The program and database of staging are stopped, not only hidden |

Until U3 adds the opening hours, the developers set these times by hand. A change that is approved while staging is off goes there at the next start.

**With this,** NFR4.6 is met during opening hours because staging is not running. Outside them it is met by the fixed limits, and by stopping staging first. The 80% in NFR3.4 now counts for the live parts with staging off.

## Many Orders at the Same Moment (NFR3.2)

- The database makes each checkout key unique. If the same order arrives 10 times at once, they are handled one after the other, before any check runs. The first is saved. The others find it and give the same answer (see `reliability-design.md`).
- The next order number comes from one counter in the database. Saving an order takes the counter for a few milliseconds, so orders at the same moment are saved one after the other.
- Changes to one order are also made one after the other. Changes to different orders do not wait for each other, except that new orders share the number counter.

**Why not the database's own number generator?** It is faster, but each practice order would use up a number, about 1,400 a day. With the counter, a number that is not used goes back. At 30 orders an hour, the short wait does not matter. It would start to matter at several orders a second.

## Above the Target (NFR3.3)

| Situation | What happens |
|---|---|
| More requests than the 10 database connections can serve | They wait up to 2 seconds, then get a fault. Pages keep what they show and ask again |
| More than 200 requests waiting in the app | New ones are refused at once with "wait", so that the ones inside can finish |
| Refreshes and orders compete | 3 of the 10 connections are kept for placing orders and staff actions. Refreshes can never use them |
| The rush ends | Nothing has to be repaired by hand. Pages catch up at their next request |

## Room for 3 Years (NFR3.5)

| | Estimate |
|---|---|
| Orders in 3 years, at 100 a day | About 110,000 |
| Space for one order with its history and indexes | About 5 KB |
| Together | About 550 MB |
| Half of the computer's disk | 20 GB |

Copies of dish photos come with U2 and are not counted. Old orders do not have to be moved elsewhere.

A daily tidy-up at 5:05 am deletes staff request receipts older than 7 days (`entities.md`), sign-ins that ended more than 7 days ago, ended KnownDevice records, and old counts of wrong tries. If the app was off at that time, it runs at the next start.

## How the Load Test Works (Finding R-06)

| Point | Decision |
|---|---|
| Many devices from one place | Each simulated page has its own device mark, as real phones do. 40 pages make about 300 requests a minute from one internet address, below the limit of 1,200. No limit is switched off for the test |
| Which part is tested | Staging, with the **live** limits from the table above for the length of the test. The normal, smaller limits of staging would prove nothing |
| What else runs | Before launch: the live app too, without visitors. Its memory is subtracted, and both the measured and the corrected numbers are reported. The corrected one has to meet NFR3.4 |
| After launch | Outside opening hours only |
| The test itself | Runs on another computer |
| Length | 1 hour for NFR3.1, and 15 minutes at double load for NFR3.3 |

## Growing Later

| Step | When | Effect |
|---|---|---|
| 1. A larger computer | A sign in `scalability-requirements.md` appears | About 1 hour of work, outside opening hours. Breaks the cost limit, so the product owner decides |
| 2. The database on its own computer | The larger one is not enough | The app only needs a new address for it |
| 3. Several copies of the app | Far beyond one restaurant | The limits on requests, which are kept in memory, would have to move to the database first |

**The app never grows by itself.** This keeps the bill predictable (NFR13.3).
