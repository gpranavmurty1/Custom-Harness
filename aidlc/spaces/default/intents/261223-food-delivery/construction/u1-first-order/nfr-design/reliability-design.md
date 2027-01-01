# Reliability: How U1 Meets Its Targets

This design follows `reliability-requirements.md` (NFR4, NFR5), `functional-spec.md`, `contract-summary.md`, `tech-stack-decisions.md` and the answers in `nfr-design-questions.md` (Q numbers). Rules (BR numbers) are in `rules.md`.

**In short:** an order counts only once it is on the disk, the app restarts by itself, and everything needed to rebuild it is kept somewhere else.

## Saving an Order Safely (NFR5.1)

Everything that belongs to one change is saved in one database transaction. That means it is saved completely, or not at all.

1. **Take a lock on the checkout key.** A second request with the same key waits here, before anything is checked.
2. Look for the key. If an order has it, give that order again and stop (BR2.3).
3. Run all checks (BR2.6). If any refuses, stop and save nothing.
4. Take the next order number.
5. Save the order, its dishes, the customer's details and the first line of history.
6. Save finally. The database waits until the disk confirms it, and then lets go of the lock.
7. Only now give the order number.

Because of step 1, a second request can never be refused while the first one is being saved. As a last safety net, the database also refuses a second order with the same key. If that ever happens, the app drops the try and starts again at step 1, where it finds the saved order. It never passes this on as a refusal.

**Staff actions** follow the order of W8 in `functional-spec.md`:

1. Check the page's version, the sign-in and the role (checks 1 to 3).
2. Take a lock on the order. A second request about the same order waits here.
3. For a rider, check that the order is theirs (check 4). If it **was** theirs, look for the receipt before refusing, with `findReceipt`.
4. **Look for the receipt of this request key** (check 5). If there is one, and it asks for the same thing, give the first answer again and stop (BR3.3).
5. Only then compare the expected step (BR3.2), and run the other checks.
6. Save the new step, the history line, the rider's part and the receipt together.

A rider who presses "Try again" after a delivery that was saved therefore sees "Delivered", not "someone else acted first".

- The settings that make the database wait for the disk are never switched off for speed. The app checks them when it starts, and refuses to start if they are off.
- Things are always locked in the same order: the checkout key or the order, then the delivery, then the rider, and the order number counter last. This prevents two changes from waiting for each other for ever.

## When to Try Again

| Situation | Who tries again | How |
|---|---|---|
| Two changes got in each other's way, and the database dropped one | The app | Once, after a short random wait, within the 8 seconds |
| The connection to the database was lost **before** the final save began | The app | Once |
| The connection was lost **during** the final save | Nobody automatically | The app cannot know the result, so it answers with a fault. The person presses "Try again", and the same key finds the truth |
| A page got no answer to an order or staff action | The person | "Try again", with the same key. Pages never repeat an action by themselves |
| A page could not refresh | The page | At the next normal time |
| A backup could not be sent | The backup program | Keeps trying. Changes wait on the disk |

A pattern that stops asking a failing service for a while ("circuit breaker") is not used. The only thing the app depends on is its own database, and the limits in `performance-design.md` already make it give up quickly.

## Starting and Stopping (NFR4.4)

| Event | Design |
|---|---|
| The app crashes | The operating system starts it again within 5 seconds. After 5 crashes in 10 minutes it waits a minute between tries, and the alert has already gone out |
| The computer restarts | Database, app and web server start by themselves, in this order. Staging starts only in its own hours |
| The app starts | It checks its secrets, the disk settings and the database's version. If something is wrong, it says so in the records and stops, rather than running badly |
| The app is asked to stop | It takes no new requests, and gives running ones 10 seconds to finish |

## Releasing a New Version (NFR4.5)

1. The version runs on staging, where the whole-order test passes.
2. Both approvers agree, as in the team's rules.
3. Outside opening hours, the new version replaces the old one. The app is away for less than a minute.
4. The practice order must succeed at once (`observability-design.md`). If it does not, the old version comes back by itself.
5. A developer opens each page once.

**Going back** means starting the previous version, which stays on the computer. It takes less than 10 minutes and loses no orders, because of one rule: **a change to the database must also work with the version before.** Something is first added, and the old form is removed only in a later release.

## Repairs During Opening Hours (NFR4.2)

| Step | Within |
|---|---|
| Someone takes the alert | 15 minutes |
| Restart, or go back to the previous version | 30 minutes |
| If neither helps, decide: repair, or move to a new computer | 45 minutes |

Staging is off during opening hours (Q3). An urgent repair is therefore checked by the automatic tests, which use a real database of their own. It goes to staging after closing.

**Open point for both approvers.** Going live needs the product owner **and** the lead developer. In the evening in India, it is night in Melbourne. Someone has to decide before launch who may approve an urgent repair then. Until that is settled, going back to the previous version is the only step that needs no new approval.

## Backups (NFR5.2 to NFR5.4, Q2)

| What | Design |
|---|---|
| Every change | The database's own list of changes is sent away at least once a minute |
| Full backup | Every day at 5:15 am, after the daily removal of details |
| Where | A separate account in India, see `security-design.md` |
| Kept for | 8 days, so that any moment of the last 7 days can be restored |
| If sending changes fails | The app goes on taking orders. A warning goes out after 3 minutes, and an alert after 5 minutes in opening hours. Changes wait on the disk |
| If 1 GB of changes is waiting | An alert at any hour of the day |
| If 5 GB is waiting | **Orders come first.** The app keeps taking them, and the waiting changes are thrown away. As soon as the backup place answers again, a new full backup is made at once. Until then, a lost computer means losing everything since the last change that was sent. The alert says so |
| Lost at most | About 1 minute of changes normally. Never more than 5 without an alert |

**How long until 5 GB is full?** The database normally writes changes in files of 16 MB. One a minute would fill 5 GB in about 5 hours. The files are nearly empty at night, and are compressed before they wait or are sent, so days are more likely. Infrastructure Design has to measure this. It must be at least 24 hours.

### If Full Backups Fail

Changes alone cannot be restored. They need a full backup to start from, and full backups are deleted after 8 days. A full backup that fails quietly every morning would therefore leave nothing to restore after 8 days.

| Safeguard | Detail |
|---|---|
| Checked from the other side | Every day at 6:30 am, an automatic check that does **not** run on our computer looks at the backup place. It may only see names, sizes and dates, never contents. It looks for a full backup from today that was finished, and that is not much smaller than yesterday's |
| Silence counts as failure | The check reports success to the alert service. If no report arrives by 7:30 am, the developers are **warned**. This also covers a broken check |
| It becomes an alert | If the newest finished full backup is more than 48 hours old, all developers are alerted, at any hour. At least 5 days are then left |
| The last good one does not disappear | If it is more than 4 days old, a holder of the recovery set makes the backup place keep it, and the changes after it, until a newer one is complete. This can take the removal of details past 99 days, so the product owner is told |

**Alternatives considered**

| Alternative | Why not |
|---|---|
| A second database that follows the first | Loses less and is back faster, but needs a second computer and breaks the cost limit. It also copies mistakes at once |
| A daily copy only | Could lose a whole evening of orders |
| Copies of the whole computer by the hosting company | Easy, but taken once a day, and often in the same account. May be added, not used instead |

## Bringing the App Back (NFR4.3, NFR5.6)

For a destroyed or broken-into computer. Either holder of the recovery set can do this alone, with their own sign-ins for the hosting company, the web address and the repository (`security-design.md`).

| Step | Time |
|---|---|
| 1. Rent a new computer, and set it up with the prepared script from the repository | 60 minutes |
| 2. Put the secrets from the recovery set in place, and compare their check values | 15 minutes |
| 3. Restore the last full backup and all later changes. Restore to a chosen moment if a mistake has to be undone | 45 minutes |
| 4. Start the app, closed to visitors. Open one restored order and check that the name and address **can be read** (finding R-02) | 10 minutes |
| 5. Move the order numbers forward by 1,000, and end all sign-ins | 5 minutes |
| 6. Run the removal of details again for every order that finished more than 90 days ago | 5 minutes |
| 7. Tell the administrator the time from which orders may be missing | 10 minutes |
| 8. Place one order, move it to "Delivered", and mark it as a test | 10 minutes |
| 9. Point the web address to the new computer, and open for customers | 20 minutes |
| **Together** | **3 hours** |

One hour of the 4 is spare. The web address is set up so that phones learn about a change within 5 minutes.

**Closed to visitors** means that the web server shows a plain page: "We cannot take orders here right now. Please call us", with the restaurant's number. This page does not need the app or the database. It also appears whenever the app itself does not answer.

**Practice (NFR5.5).** Before launch, and then every 3 months, one holder follows these steps on a computer rented for a few hours. The two holders take turns. They use only the written steps and what is in their own recovery set. That includes renting the computer, and pointing a practice web address to it. They write down the time, the last order found, and whether a restored order's details could be read. Before launch, the backup holds made-up details. After launch it holds real ones, so the practice computer gets the same protection as the live one, sends nothing to anyone, and is deleted the same day.

The cost of a few hours of rent is a few rupees.

## What Fails, and What Still Works

| What fails | Customers | Staff | Notices it |
|---|---|---|---|
| App | See the plain page. Open pages keep their last state | Cannot work in the app. Use the phone and paper | Outside check |
| Database | As above | As above | Outside check |
| Placing orders only | "Not sure" with "Try again". Order status still works | Work on existing orders | Practice order, and the count of real failures |
| Staff actions only | Can order | Cannot move orders. The administrator pauses by phone with the developers | Count of real failures |
| Whole computer | No page. The restaurant's phone number is on its website and menu | Phone and paper | Outside check |
| Backup place, or sending changes | Nothing changes | Nothing changes | Backup age |
| Daily full backup only | Nothing changes | Nothing changes | The daily check from the other side |
| Daily removal or tidy-up | Nothing changes | Nothing changes | Watcher |
| Alert service | Nothing changes | Nothing changes | A monthly practice alert. Until then nobody notices, which is accepted |
| Rider's connection | Status stays as it was | "Try again" is safe | Nobody. This is normal |

**Paper list.** The administrator keeps a short printed sheet: write down orders and cash while the app is away, and enter nothing twice when it is back. The product owner writes it before launch.

## How It Is Proven

| Test | When | Target |
|---|---|---|
| Stop the app and the database without warning 100 times while orders are placed | Before U1 is finished. A shorter run of 10 on every pull request | NFR5.1 |
| Send the same order twice, while its dish sells out between the two | Every pull request | Both get the same order number |
| Send the same staff action twice at once, and again after it was saved | Every pull request | One change, and the same answer each time |
| Break only the full backup on staging, while changes are still sent | Before launch | A warning the same morning, and an alert after 48 hours |
| Fill the space for waiting changes | Before launch | Orders are still taken, an alert goes out, and a new full backup follows |
| Restart app and computer | Before U1 is finished | NFR4.4 |
| Release, place an order, go back | Before U1 is finished | NFR4.5 |
| Overload staging while measuring the live app | Before launch | NFR4.6 |
| Full restore on a new computer | Before launch, then every 3 months | NFR4.3, NFR5.2 to NFR5.6 |
| Cause a fault on staging and repair it | Before launch | NFR4.2 |

Tests that stop the whole computer run before launch, or outside opening hours after it (finding R-09).
