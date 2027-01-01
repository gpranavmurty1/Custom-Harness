# Noticing Problems: U1 First Order

How the team finds out that something is wrong, and what the app writes down. The targets come from `requirements.md` (NFR6) and `nfr-requirements-questions.md` (Q numbers). The steps they watch are in `functional-spec.md` and `contract-summary.md`, and the limits on personal details are in `rules.md` (BR5.2).

## Alerts

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR6.1 | A check that runs **outside** the hosting computer asks every minute whether ordering works. The app answers "yes" only if it can read the menu and can write to and read from its database. The check never makes an order | Stop the program, then the database, then the whole staging computer. Each time the check notices | U1 on staging |
| NFR6.2 | If the check fails 3 times in a row during opening hours, all developers are alerted at once, within 5 minutes of the fault starting (Q3) | Switch off staging and time the alert on each developer's phone | U1 on staging, Launch |
| NFR6.3 | The developer who takes the alert marks it as taken, and the others can see that. If nobody has within 15 minutes, the product owner is alerted too | Leave a practice alert untaken | Launch |
| NFR6.4 | An alert says what failed, since when, and where the repair steps are. It holds no personal details, because it passes through an outside service | Read a practice alert | U1 on staging |

**Opening hours.** U1 does not know them yet. Until U3 adds them, the check treats the app as always open. After that, a fault outside opening hours is a warning, not an alert, unless it lasts until 1 hour before opening.

**A gap to plan for.** The restaurant's evening is after midnight in Melbourne, so in practice the developer in Pune will often be the only one awake. The person who stands in when they are away has to be named before launch.

## Warnings

A warning goes to all developers and can wait until their next working hours, except where the table says otherwise.

| ID | Requirement |
|---|---|
| NFR6.5 | The app raises a warning, within 10 minutes, for each line of the table below |

| Warn when | Why |
|---|---|
| The newest backup is more than 5 minutes old. **Treated as an alert during opening hours** | NFR5.2 is no longer met |
| More than 5 faults in 10 minutes, or more than 2% of requests in an hour end in a fault | Something is wrong, even if ordering still works |
| More than 5% of requests take longer than 1 second, for 15 minutes | NFR1.3 |
| Memory is above 80%, or disk above 70%, for 1 hour | NFR3.4, NFR3.5 |
| A device or username reaches the limit on wrong passwords more than 10 times in an hour | Someone may be guessing passwords |
| The certificate that encrypts connections ends within 14 days | Browsers would refuse to open the app |
| The month's cost is heading above ₹800 | NFR13.2 |

NFR6.5 is checked by causing each warning once on staging, and proven at launch. The backup, fault and password warnings are built with U1. The others come with the setup of staging and the live app.

## Records

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR6.6 | Each fault is recorded with the time, the page or action, the app's version, a short code, and a number that links all records of one request. Order numbers and staff numbers may be included | Cause a fault and find its record | U1 |
| NFR6.7 | Records never contain anything on the list in BR5.2, such as names, addresses, passwords and keys. This includes records written by the database, the web server and any outside service | An automatic test uses recognisable made-up details in a complete order and a failed one, then searches every record for them | U1 |
| NFR6.8 | Records are deleted after 30 days, in every place where they are kept | Look for older records | Launch |
| NFR6.9 | When a fault message is shown to a person, it includes a short reference that leads to the record, and nothing technical | Cause a fault and use the reference | U1 |

These records are for repairing the app. The history of each order (BR3.8) is separate. It is part of the business information and is not deleted after 30 days.

## What the Team Measures

| Measure | Target | Period | Source |
|---|---|---|---|
| Share of opening time in which ordering works | 99.5% | 30 days | Outside check |
| Share of requests answered within 1 second | 95% | 7 days | App |
| Share of changes that reach open pages within 15 seconds | 95% | 7 days | A regular timed check, because pages cannot all be watched |
| Share of requests that end in a fault | Below 1% | 7 days | App |
| Age of the newest backup | At most 5 minutes | Always | App |
| Orders placed, finished and still open | No target | Day | App |

One simple page for the developers shows these numbers. It never shows customers' details. A separate system for following one request through several programs is not needed, because the app is one program.
