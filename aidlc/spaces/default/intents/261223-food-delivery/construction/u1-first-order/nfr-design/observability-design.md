# Noticing Problems: How U1 Meets Its Targets

This design follows `observability-requirements.md` (NFR6), `reliability-requirements.md` (NFR4.1), `functional-spec.md`, `contract-summary.md` and the answers in `nfr-design-questions.md` (Q numbers). Rules (BR numbers) are in `rules.md`.

**In short:** every minute, someone outside asks the app to practise placing an order. If that fails three times, or two real orders or staff actions fail, the developers' phones ring.

## The Practice Order (Finding R-01)

An outside service opens one address of the app every minute. The app then does the following, with a time limit of 8 seconds:

1. Reads the menu, and takes a made-up customer and one dish.
2. Goes through the **same program steps** as a real order: the key look-up, every check that any unit has added, the next number, locking the details, and saving all parts.
3. Reads the order back and unlocks the details.
4. **Undoes everything** instead of finally saving it. The number goes back too.
5. Finally saves one small line, "last practice order at", so that a full or broken disk is noticed as well.
6. Answers "yes" or "no", with the version of the app and nothing else.

| Question | Answer |
|---|---|
| Can anyone see a practice order? | No. It never exists outside its own unfinished change, so no page, sound or count can see it |
| What if the restaurant is closed, or the dish is sold out? | A check that says "no" is working. The practice order notes it and carries on to the save. Only a check that **breaks** counts as a fault |
| Can it slow down real orders? | It holds the number counter for a few milliseconds each minute |
| Can strangers call the address? | Yes, but it runs at most once in 30 seconds. In between, everyone gets the last answer |
| What must later units do? | Nothing, as long as they add their checks through contract C5. If a unit saves something new when an order is placed, it must be inside the same change |

**What it does not notice**

| Fault | What notices it instead |
|---|---|
| Something wrong only in the page on the phone, such as a button that does nothing | The whole-order test in real browsers, before every release. After a release a developer opens each page. A customer can still find one first |
| The final save of a real order | Step 5 uses the same disk and database, and real failures are counted |
| Staff actions | Real failures are counted, see below |
| Every order is wrongly refused before it reaches the order steps, for example because every page counts as too old | A warning when at least 5 tries from at least 2 devices are refused within 30 minutes and no order is accepted |

**Alternatives considered:** a real test order each minute would prove slightly more, but would fill the order list, the history and the numbers. Asking only whether the database answers is what the review rejected.

## Counting Real Failures

The app counts every order and staff action that ends in a **fault**. A refusal, such as "sold out" or "someone else acted first", is not a fault.

**Two faults within 10 minutes during opening hours raise an alert at once.** A customer who presses "Try again" and fails again is enough. One fault alone is a warning.

If the app cannot send an alert, it answers "no" to the outside check until the alert has been sent. The outside service then rings the phones itself. This also happens when only sending is broken.

## Alerts (NFR6.2 to NFR6.4)

| Alert | When, during opening hours |
|---|---|
| Ordering does not work | The outside check gets "no", or no answer within 10 seconds, 3 times in a row |
| Real orders or staff actions fail | 2 faults in 10 minutes |
| Backups have stopped | The newest saved change was sent more than 5 minutes ago |
| Full backups have stopped. **At any hour** | The newest finished one is more than 48 hours old |
| Too many changes are waiting to be sent. **At any hour** | 1 GB |
| The app's own watcher has stopped | It has not run for 5 minutes. The outside check then gets "no" |

- **Speed:** three failed checks take at most 4 minutes from the start of the fault, including the wait for an answer. This leaves 1 minute to reach the phones.
- **Who:** all three developers at once, by a sound that also works at night. The one who takes it presses a button, and the others see that.
- **After 15 minutes without anyone:** the product owner is alerted too.
- **Words in an alert:** what failed, since when, the app's version, and a link to the repair steps. Never an order number or anything about a customer.
- **When it is over,** the same people get a short message.
- **Outside opening hours,** an alert becomes a warning, unless it lasts until 1 hour before opening. Until U3 adds the hours, the developers set them by hand in the service. Before that, the app counts as always open.

**The service still has to be chosen (finding R-08).** Infrastructure Design must find one that checks every minute, rings phones in India and Australia, knows who has taken an alert, passes it on after 15 minutes, allows business use, and costs nothing or fits the ₹1,000. If no free one does all this, the product owner decides what to give up or pay.

**A practice alert every month** shows that the service and all phones still work.

## Warnings (NFR6.5, Finding R-07)

A watcher inside the app looks every minute. Warnings come **before** a target is missed. They go to the developers' shared message channel, and nobody is woken.

| Warn when | The target or limit |
|---|---|
| The newest sent change is more than 3 minutes old | 5 minutes |
| No report of a good full backup by 7:30 am (see `reliability-design.md`) | One every day |
| A daily job failed or did not run: removal, rewriting, tidy-up | Every day |
| Orders are only being refused, as described above | Some are accepted |
| One order or staff action ends in a fault, or more than 0.5% of requests in an hour and at least 5 | Below 1% |
| More than 3% of requests take over 1 second, for 15 minutes, with at least 20 requests | 5% |
| More than 3% of refresh gaps in a day are longer than 14 seconds, with at least 500 refreshes | 5% |
| Half of the month's allowed failure time is used, about 54 minutes at 12 opening hours a day | 0.5% of opening time |
| Memory above 75% for 1 hour, **while staging is off** | 80% |
| Processor above 60% for 1 hour | 70% |
| Disk above 60% for 1 hour | 70%, and half for the database |
| Emergency memory used for more than 10 minutes | Not used at all |
| The username of a staff member reaches its limit of wrong passwords. **Every time** | That person cannot sign in on a new device |
| Devices reach their limit more than 10 times in an hour, all together | Someone may be guessing |
| The certificate ends within 21 days | It normally renews 30 days before |
| The month's cost is heading above ₹950 (Q4) | ₹1,000 |

The same warning is not sent again for 6 hours, except for a blocked username. The cost warning comes from the hosting company, and the fixed costs outside it are added when it is set up.

## Records (NFR6.6 to NFR6.9)

**One line for each request, and one for each fault.** Each line has fixed fields:

| Field | Example |
|---|---|
| Time, and how long it took | 19:42:07, 84 ms |
| Request number | A random number, made by the app for each request |
| Which kind of request | "place order", not the address that was typed |
| Result | done, refused or fault, with the refusal or fault code |
| App version | 1.4.0 |
| Order number and staff number, if any | 1042, staff 3 |

- **The request number** links all lines of one request, including those about the database. When a person sees a fault, the page shows its first 8 characters: "Something went wrong on our side. Reference 7F3A 91C2."
- **Only listed fields can be written.** The part that writes records accepts these fields and drops everything else. It does not try to recognise and hide personal details, because such attempts miss some.
- **Error texts from the database are not copied,** because they can contain the values that were being saved. The app writes the fault's code and place in the program instead.
- **The database's own records** are set to leave out values and instructions. The web server writes no internet addresses and no headers.
- **Test (NFR6.7):** a complete order, a refused one and a broken one use recognisable details. The test then searches the records of the app, database and web server, and the last alert.
- Records stay on the computer for 30 days and are then deleted. Sign-in and visit records are separate, see `security-design.md`.

Following one request through several programs needs no extra tool, because there is one program. The request number is enough.

## What Is Measured

| Measure | How | Target | Period |
|---|---|---|---|
| Ordering works | Minutes of opening time without a failure, divided by all minutes. A minute fails if the outside check fails in it, **or** a real order ends in a fault in it | 99.5% | 30 days |
| Fast answers | Requests answered within 1 second | 95% | 7 days |
| Fresh pages | With each refresh, the page says how many seconds passed since its last good answer. Time while it was hidden does not count | 95% at most 14 seconds | 7 days |
| Faults | Requests that end in a fault | Below 1% | 7 days |
| Backup age | Now, minus the last change that is safely away. The age of the newest finished full backup is shown beside it | At most 5 minutes, and at most 25 hours | Always |

- The first line corrects a gap that the review found: time in which real orders fail now counts, even when the outside check says "yes".
- **Why "Fresh pages" measures gaps:** a change can never wait longer than the gap between two good answers. A gap of 14 seconds leaves 1 second to show it. The app does not have to follow each page, and closed pages simply stop reporting. The timed test in `performance-design.md` measures real changes.
- Restarts and releases during opening hours count as failures. Paused and closed times do not count.
- At the end of each month, the lead developer sends the product owner these five numbers.

**One page for developers** shows the five measures, the warnings, the version, and today's orders placed, finished and still open. It needs a developer's access to the computer. It is not on the internet, and never shows a customer's details.

## How It Is Proven

| Test | Expected |
|---|---|
| Break only the step that saves an order, on staging | An alert within 5 minutes (NFR6.1, NFR6.2) |
| Break one check that a later unit might add | The same |
| Set the restaurant to refuse all orders, as if closed | No alert |
| Break only "Kitchen told", and press it twice | An alert at once |
| The same, while the app cannot send alerts | An alert within 5 minutes, from the outside check |
| Try 20 wrong passwords for one staff username, from 4 addresses | A warning |
| Make 60 practice orders, then a real one | The real order has the next number, and nobody saw the others |
| Stop the app, then the database, on staging | An alert within 5 minutes for each |
| Fill staging's part of the disk | An alert, and no order is confirmed without being saved |
| Leave an alert untaken | The product owner is reached after 15 minutes |
| Cause each warning once | Each arrives once |

During these tests staging is stopped, never the whole computer, unless it is before launch or outside opening hours (finding R-09).
