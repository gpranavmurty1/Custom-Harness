# Watching the App: U1 First Order

This document says which product measures what, and who hears about it. It carries out `observability-design.md`, with `reliability-design.md`, `scalability-design.md`, `performance-design.md`, `security-design.md`, `logical-components.md`, `components.md`, `functional-spec.md` and `contract-summary.md`. The products are chosen in `infrastructure-specification.md`.

**In short:** three watchers look after each other. The app watches itself, a small program in Singapore watches the app, and Amazon watches that program.

## Who Watches What

| Watcher | Where | Looks at | If it stops |
|---|---|---|---|
| The app's watcher | On the computer, every minute | Faults, backups being sent, memory, disk, daily jobs | The practice order answers "no" |
| The service manager (systemd) | On the computer | Crashes and repeated starts | The computer is down, and the minute check notices |
| The minute check | Singapore, account 2 | Practice order, and the daily backup report | Amazon's alarm: no **finished** run in 10 minutes, see below |
| The daily backup check | Mumbai, account 2, 6:30 am | Full backup, and copies kept too long | The minute check misses its report at 7:30 am |
| The door program | Account 1, every 15 minutes | Processor savings, and an open door | Amazon's alarm |
| Amazon's alarms | Both accounts | Both programs above, cost | Noticed at the monthly practice |

**How the minute check is watched.** Running is not enough. A check that starts, but crashes or cannot reach PagerDuty, helps nobody. So it reports "finished" to Amazon only when it has asked for the practice order, read the backup report, and sent everything it had to send. Once an hour it also sends PagerDuty a message without effect, to see that its access still works. If "finished" is missing for 10 minutes, for whatever reason, Amazon's alarm goes off. **Silence counts as an alarm.**

Amazon's alarm reaches PagerDuty with an access of its own, and always goes to the developers by email too. If PagerDuty itself is down, only the email arrives. This is accepted, because a second service for calls would cost more than the limit allows.

**What the minute check remembers** is kept in a small Amazon store in Singapore (Parameter Store): failures in a row, open alerts, the opening hours, and the daily check's last report. It is free.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Practice order | Minute check | "Yes" within 10 seconds | Customers can order |
| Real faults | App | 2 in 10 minutes. A repeat with the same key counts once | Something is broken although the check says "yes" |
| Requests over 1 second | App | 3% in 15 minutes, with at least 20 requests | Pages feel slow |
| Time between two received answers | Pages | 3% in a day over 12 seconds, with at least 500 refreshes | Changes arrive late |
| Orders only refused | App | 5 tries from 2 devices in 30 minutes, none accepted | A fault can look like a refusal |
| Age of the newest sent change | Backup sender | 3 minutes to warn, 5 to alert | What could be lost |
| Age of the newest full backup | Daily check | 7:30 am without a report, 48 hours to alert | Without it nothing can be restored |
| Changes waiting | Backup sender | 1 GB | The space is limited to 5 GB |
| Copies kept too long | Daily check | 12 hours overdue | The promise of 99 days |
| Starts of the app | Service manager | 5 in 10 minutes | It keeps crashing |
| Memory, with staging off | App's watcher | 75% for 1 hour | The limit is 80% |
| Processor | App's watcher | 60% for 1 hour | The limit is 70% |
| Processor savings | Door program, from Lightsail's figures | Below 40% | At zero, the app becomes slow |
| Disk | App's watcher | 60% for 1 hour | The limit is 70% |
| Emergency memory | App's watcher | Used for 10 minutes | Memory is too small |
| Wrong passwords | App | Every blocked username. Blocked devices more than 10 in an hour | Someone may be guessing |
| Certificate | App's watcher | 21 days left | Without it nobody can open the app |
| Traffic | App's watcher | 50% of the month's 1 TB | Above it, each GB costs money |
| Cost | Amazon Budgets, in both accounts | See "Cost Warning" | NFR13.2 |

## Alerts

An alert rings phones through PagerDuty. A warning is an email to the developers.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Ordering does not work | 3 failed checks in a row | Alert in opening hours, otherwise a warning until 1 hour before opening | All three developers at once, product owner after 15 minutes |
| Real orders or staff actions fail | 2 faults in 10 minutes | The same | The same |
| The app keeps crashing | Fifth start in 10 minutes | The same | The same |
| Changes are not being sent | Newest is over 5 minutes old | The same | The same |
| Too many changes are waiting | 1 GB, and again when 5 GB is reached | Alert at any hour | The same |
| No full backup | Newest is over 48 hours old | Alert at any hour | The same |
| The minute check does not work | No finished run in 10 minutes | Alert at any hour | The same, sent by Amazon, and by email |
| Every other row of the table above | At its threshold | Warning | Email to the developers |

- **Speed.** The third failed check ends at most 3 minutes and 10 seconds after a fault begins. The minute check then tells PagerDuty at once. This leaves over 1 minute to ring the phones within the 5 minutes of NFR6.2.
- **On each phone,** the PagerDuty app rings through silent mode, and a call follows at once. The one who takes it presses a button, and the others see it.
- **When it is over,** the program that sent the alert closes it, and sends "It works again" by email.
- **If the app cannot reach PagerDuty,** it answers "no" to the minute check, which rings instead.
- **Opening hours** are set by hand in two places, the app and the minute check, until U3 delivers them. Before launch the restaurant has no opening hours in the app, so the developers set them for the length of each test. At other times alerts arrive as warnings.
- **Words:** what failed, since when, the version, and a link to the repair steps in the repository. Never anything about a customer.
- **The same warning** is not sent again for 6 hours, except for a blocked username.

### PagerDuty Must Pass This Test First

| Needed | Known from its pages | To try |
|---|---|---|
| Four people, all three developers at once | Up to 5 people, one plan of who is called next | Yes |
| Rings in India and Australia | Both are on its list. 100 calls and messages a month | Yes, with all four phones |
| Shows who has taken an alert, and goes on after 15 minutes | Part of every plan | Yes |
| Business use | Offered to small teams | Read the terms |

**If it fails:** Better Stack's paid plan costs about $34 a month, and would break the limit. The product owner then decides what to give up. The first choice would be ringing by the app on the phone only, without calls.

**Practice alert:** the minute check sends one on the first Monday of each month at 10:00 am in India, which is the afternoon in Melbourne. Everyone presses the button. The product owner's turn is tested by letting it wait 15 minutes once every 3 months.

## Cost Warning (NFR13.2)

Amazon counts in dollars, before tax. ₹950 with tax is $8.71 at ₹92.4 to the dollar.

| Account | Normal | Warns when heading above |
|---|---|---|
| 1. The app | $7.00 | $7.50 |
| 2. Safety | $0.75 to $0.90 | $1.20 |

The warning goes to the product owner and the developers. The lead developer works the dollar figures out again every 3 months, and whenever the dollar passes ₹100. A practice computer or a second computer during a restore causes one warning, which is expected.

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Ordering works: minutes of opening time without a failed check or a real fault | 99.5% | 30 days |
| Fast answers: requests answered within 1 second | 95% | 7 days |
| Fresh pages: gaps of at most 12 seconds between two received answers, on visible pages | 95% | 7 days |
| Faults: requests that end in a fault | Below 1% | 7 days |
| Newest sent change | At most 5 minutes old | Always |
| Newest full backup | At most 25 hours old | Always |

A warning also goes out when half of the month's allowed failure time is used, about 54 minutes at 12 opening hours a day. The lead developer sends the product owner these numbers each month.

## Logs & Tracing

| Record | Where | Kept | Who can see it |
|---|---|---|---|
| One line for each request and fault | On the computer, at most 1 GB | 30 days | Developers, through the door |
| Database and web server records, without values, headers or visitors' addresses | On the computer | 30 days | Developers |
| Sign-in records of staff | On the computer, and copied each hour to the locked records | 180 days | Developers. In the copy: holders |
| Visits to the computer | The same | 180 days | The same |
| Who opened the door | Amazon's own record of account 1 | 90 days | Holders |
| Who read a backup | A record that is set up for this (CloudTrail, for reads of the backup storage), written to the locked records | 180 days | Holders |
| Records of the small programs | Amazon, without customers' details | 30 days | Holders |

- **If the 1 GB is full,** the oldest error records are deleted first. Sign-in and visit records are never deleted early.
- **Copies are locked before they leave,** with the same public key as the backups. They contain internet addresses.
- **Tracing:** one program needs no tracing tool. The request number joins all lines of a request (`observability-design.md`).
- **Door records** last 90 days at Amazon. The visit itself is recorded on the computer and copied, so each visit is known for 180 days.

**Dashboard.** One page on the computer, open to developers through the door. It shows the six measures above, waiting warnings, the version, today's orders by number only, and the last full backup that the sender got confirmed. It is not reachable from the internet.

## How It Is Proven

All tests of `observability-design.md` still count. These are added:

| Test | Expected |
|---|---|
| Stop the minute check | An alert from Amazon within 15 minutes |
| Let it run, but crash each time. Then give it a wrong PagerDuty access | The same, within 15 minutes for the crash and 75 for the access |
| Stop the daily check | A warning at 7:30 am |
| Make the app crash at each start | An alert at the fifth start |
| Stop the cleaning program, in a test storage with a lock of 1 day | A warning after the next daily check |
| Let it clean, and list **all versions** in the test storage | Nothing of the overdue copy is left |
| Set the cost warning below the normal bill once | The email arrives |
| Send the same failing order twice with one key | Counts as one fault |
