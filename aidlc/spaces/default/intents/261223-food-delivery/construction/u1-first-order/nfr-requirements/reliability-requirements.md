# Reliability: U1 First Order

How often the app must work, how quickly it comes back, and what may never be lost. The targets come from `requirements.md` (NFR4, NFR5) and `nfr-requirements-questions.md` (Q numbers). The behaviour is in `functional-spec.md` and `rules.md` (BR numbers), and the promise about saved orders is in `contract-summary.md`.

## Staying Available

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR4.1 | Customers can order for at least 99.5% of opening hours, over any 30 days. Closed and paused times do not count | The outside check in NFR6.1, reported each month | After launch |
| NFR4.2 | A fault that does not destroy the computer is repaired within 1 hour of the alert, during opening hours | Practised once on staging before launch, then measured for every real fault | Launch |
| NFR4.3 | After the computer is lost completely, the app runs on a new one within 4 hours of the alert, by following written steps | Timed practice before launch (NFR5.5) | Launch |
| NFR4.4 | After a crash or a restart of the computer, the app starts by itself and takes orders again within 2 minutes | Stop the program, then restart the computer, on staging | U1 |
| NFR4.5 | A new version is released outside opening hours, unless it repairs a fault. Going back to the version before takes at most 10 minutes and loses no orders | Release and go back on staging, with an order placed in between | U1 |
| NFR4.6 | Nothing on staging can stop or slow the live app. Staging has fixed limits on processor, memory and disk, and is switched off first if the computer runs short | Overload staging while measuring NFR1.3 on the live copy | Launch |

**What 99.5% allows.** With 12 opening hours a day (an assumption until U3 has the real hours), it is about 1 hour 50 minutes in 30 days. One loss of the computer, repaired in 4 hours, would miss the target for that month. This was accepted in the confirmed summary.

**While the app is down,** the restaurant takes orders by phone, as it does today. Customers' pages say that they are out of date and offer the call button (BR4.3, BR4.4).

## Never Losing an Order

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR5.1 | An order number is given only after the complete order is stored on disk, so that a crash or power cut right afterwards cannot remove it (BR2.1). The same applies to every staff change | Stop the program and the database without warning, at least 100 times, while orders are being placed. Every confirmed order is there, complete, and none is half-saved or doubled | U1 |
| NFR5.2 | If the computer or its disk is lost, at most the last 5 minutes of saved changes are lost (Q2) | Compare a restored copy with the original, during the practice in NFR5.5 | Launch |
| NFR5.3 | Backups are kept for 7 days (Q4). The app can be restored to any moment in those days, except the last 5 minutes | Restore to a chosen time | Launch |
| NFR5.4 | Backups are encrypted, stored in India, and kept in a separate place that losing the computer, or its password, does not affect. The key that opens them is kept away from the computer too, where both the lead developer and one other developer can reach it | Review of the setup, and NFR5.5 using only what is stored elsewhere | Launch |
| NFR5.5 | The team practises a complete restore before launch and then every 3 months, and writes down how long it took and what was lost | A record of each practice | Launch, then every 3 months |
| NFR5.6 | After any restore, the steps in "After a Restore" are finished before customers can order | Part of NFR5.5 | Launch |

**One honest limit.** NFR5 says that a confirmed order is never lost. That holds for crashes, restarts and power cuts. If the whole computer or its disk is destroyed, up to 5 minutes of confirmed orders can be lost. The product owner accepted this in Q2.

### After a Restore

A restored app has forgotten the last few minutes, which can cause new mistakes. The written steps include:

1. **Move the order numbers forward by 1,000.** Numbers given in the lost minutes must not be given again (BR2.2).
2. **End all staff sign-ins.** Someone removed, or whose password was changed, in the lost minutes must not get back in (BR1.7). Check with the administrator whether any staff change has to be repeated.
3. **Remove customers' details again** for every order that finished more than 90 days ago, because an older copy may bring them back (NFR9.1).
4. **Tell the administrator the time from which orders may be missing.** The administrator asks the kitchen and riders about orders and cash since then, and answers customers who call.
5. Place and finish one test order, then open for customers.

## When Something Around the App Fails

| What fails | What the app does |
|---|---|
| The database does not answer | Refuses to save, never pretends, and answers with a fault within 8 seconds (NFR1.4). It recovers by itself once the database is back |
| The disk is full | Raises a warning at 70% (NFR6.5), long before it can happen |
| The place where backups go cannot be reached | Keeps taking orders, keeps the changes waiting, and warns the developers after 5 minutes. Until it is repaired, NFR5.2 is not met |
| A customer's or rider's connection | Nothing looks saved, and "Try again" is safe (BR2.3, BR3.3) |
| Ordering, the block that moves orders | No order can move (`decisions.md`, ADR-002), so it is covered by the outside check (NFR6.1) |
