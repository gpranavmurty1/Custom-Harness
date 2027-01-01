# Bolt Plan: Food Delivery App

A Bolt is one short round of building that ends in something that runs and can be checked. This plan puts the eight Bolts in order, says when each one counts as finished, and says what each one will prove.

It follows the answers in `delivery-planning-questions.md` (Q numbers). It is built on `unit-of-work.md`, `unit-of-work-dependency.md`, `unit-of-work-story-map.md`, `contract-summary.md`, `requirements.md`, `stories.md`, `mockups.md`, `components.md` and `team-practices.md`.

- Why the order is this way, and the risks: `risk-and-sequencing-rationale.md`
- Who does what: `team-allocation.md`
- What must arrive from outside the team: `external-dependency-map.md`

## The Order

One Bolt is one unit of work (Q3). U1 is built alone, then up to three Bolts are built at the same time (Q4).

| Bolt | Unit | Size | Can start when these are approved | Planned dates in 2027 |
|---|---|---|---|---|
| 1 | U1 First order. **Walking skeleton** | L | U1's design | 18 to 29 January |
| 2 | U3 Hours and delivery area | M | U1 | 1 to 5 February |
| 3 | U2 Menu | M | U1 | 1 to 5 February |
| 4 | U7 Delivery changes | L | U1 | 1 to 12 February |
| 5 | U6 Order handling | L | U1, U3 | 8 to 19 February |
| 6 | U4 Cart and checkout | M | U1, U2, U3 | 8 to 12 February |
| 7 | U8 Staff and totals | M | U1, U7 | 15 to 19 February |
| 8 | U5 Order tracking | M | U1 | 15 to 19 February |

A walking skeleton is the smallest version of the app that runs the whole way through.

**The dates are a best case.** They assume that a medium unit takes one developer 1 week and a large one 2 weeks, including its tests and reviews. For every unit except U1, that also includes its design. They leave no waiting time between a Bolt and the next one that needs it. The lead developer has not confirmed the sizes.

## The Calendar

```mermaid
gantt
  title From planning to launch
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  section Prepare
  Approvals and U1 design :a1, 2026-12-28, 2027-01-16
  section Build
  U1 First order :b1, 2027-01-18, 2027-01-30
  U3 Hours and area :b2, 2027-02-01, 2027-02-06
  U2 Menu :b3, 2027-02-01, 2027-02-06
  U7 Delivery changes :b4, 2027-02-01, 2027-02-13
  U6 Order handling :b5, 2027-02-08, 2027-02-20
  U4 Cart and checkout :b6, 2027-02-08, 2027-02-13
  U8 Staff and totals :b7, 2027-02-15, 2027-02-20
  U5 Order tracking :b8, 2027-02-15, 2027-02-20
  Kept free :b9, 2027-02-22, 2027-02-27
  section Finish
  Test the whole app and prepare to go live :c1, 2027-03-01, 2027-03-13
  Kept free, then launch approval :c2, 2027-03-15, 2027-03-20
  Launch :milestone, c3, 2027-03-23, 0d
```

The same in words:

| When | What happens | What must be true at the end |
|---|---|---|
| 28 December to 15 January | Approvals, U1's design, and the fixes listed below | U1's design and build plan are approved by both approvers |
| 18 to 29 January | Bolt 1 | One order runs from start to finish |
| 1 to 19 February | Bolts 2 to 8 | Every Bolt is finished and approved |
| 19 February | Decision day for the first cut | See "If Time Runs Short" |
| 22 to 26 February | Kept free for delays | No Bolt is still open |
| 1 to 12 March | The whole app is tested, the live app is set up, and the restaurant's details are entered | The launch checks pass |
| 15 to 19 March | Kept free, then the approval to launch | Both approvers agree in writing |
| 23 March | Launch | Customers can order |

## Before Bolt 1 Starts

| What | Who | By |
|---|---|---|
| Written approval of every finished step, or requests for changes | Lead developer | 8 January, suggested |
| Confirm or correct the 1 and 2 week sizes | Lead developer | 8 January, suggested |
| R-01 in the contracts review: agree how saving an order gets dish names and prices once U2 replaces the fixed dishes | Developers | U1's design |
| R-02: list every field in the answers that web pages receive, and which unit adds it | Developers | U1's design for the shared ones, and each unit's design for the rest |
| R-03: let Delivery decide whether an order is or was a rider's, and say what a rider is told afterwards | Developers | U1's design |
| R-04 to R-06 and R-09: history lines, repeated requests, old open pages, and the missing places in the change list | Developers | U1's design |
| R-07 and R-08: how long a "Find my order" key works, and whether a new order restarts a silenced sound | Product owner | Before U5 and U6 are designed |
| Privacy and tax answers | Product owner | 15 January (Q5) |

## Finished Means, for Every Bolt

1. The unit's stories pass their checks, including the added checks (MC, DC, UC and CC).
2. All tests pass, and tests run at least 80% of the code.
3. The screens meet WCAG 2.1 level AA and work on the listed phones and browsers.
4. Every change reached `main` through a pull request approved by someone other than its author.
5. The demo below has been shown to the product owner, who has approved the Bolt. The lead developer has approved it too, where the cross-approval rule asks for that.
6. Everything built before still works.

Each Bolt adds its own points to this list.

## The Bolts

### Bolt 1: U1 First Order (Walking Skeleton)

- **Parts it connects:** all seven blocks in `components.md`, the database, both websites, staff sign-in, and pages that refresh by themselves.
- **Also finished when:** the order steps, the order history and the shared check on who may do what work for every later unit. Repeating a request never makes a second order. An order that the customer was told is placed survives an interruption (NFR5).
- **What it will prove:** the parts fit together, and staff changes reach an open customer page within 15 seconds.
- **Demo:** on a phone, a customer orders with made-up details. The administrator presses "Kitchen told" and assigns a rider. The rider picks it up and presses "Delivered and paid". The customer's page changes to "Delivered" without being reloaded.
- **The check that proves it:** an automatic test that runs this same order against the real program and its real database.

Bolts 2 to 8 do not start until this has been shown working and has been approved. Approving U1's design is not enough.

### Bolt 2: U3 Hours and Delivery Area

- **Also finished when:** "can customers order?" can give several reasons at once, which U6 needs.
- **What it will prove:** the restaurant never receives an order it cannot fulfil because of its hours, a pause, the PIN code or the minimum order.
- **Demo:** the administrator pauses ordering, and the welcome page says so. An order for a PIN code that is not served is refused with a clear message.

### Bolt 3: U2 Menu

- **Also finished when:** a sold-out dish cannot be ordered, and customer pages with photos load within 3 seconds.
- **What it will prove:** the administrator can run the menu without a developer.
- **Demo:** the administrator adds a dish with a photo, changes a price and marks a dish as sold out. A phone shows all three.

### Bolt 4: U7 Delivery Changes

- **Also finished when:** the tests cover two people acting at once, and corrections on the same day and an earlier day.
- **What it will prove:** cash is recorded correctly even when a delivery goes wrong or a mistake is corrected.
- **Demo:** the administrator changes a rider after pickup, and cancels an order while the rider presses "Delivered and paid". The rider is told what happened. An order from yesterday is corrected, and it stays on yesterday.

### Bolt 5: U6 Order Handling

- **Also finished when:** the sound, the banner, and the 5 and 10 minute limits have been tested on a real computer, including with the sound blocked and the connection lost.
- **What it will prove:** a new order cannot be missed without someone noticing.
- **Demo:** an order arrives and nobody responds. The banner stays and the sound repeats. After 10 minutes, new orders stop. The administrator marks the order as seen and starts taking orders again.

U5 builds the message that asks the customer to call after 5 minutes, so that part is shown in Bolt 8.

### Bolt 6: U4 Cart and Checkout

- **Also finished when:** every reason for refusing an order shows a clear message, and nothing the customer typed is lost.
- **What it will prove:** a regular customer can order on a phone without help.
- **Demo:** someone outside the team orders two dishes on their own phone, using made-up details.
- **Needs before real customers use it:** the approved privacy notice.

### Bolt 7: U8 Staff and Totals

- **Order inside the Bolt:** adding and removing staff, passwords and test marks first. The Reports screen and the rider's cash total come last, because they are the first cut (Q7).
- **What it will prove:** the restaurant can manage its staff, and the cash riders hand over matches the app.
- **Demo:** the administrator adds a rider, who signs in. Two deliveries of ₹340 and ₹275 show as ₹615. Correcting one of them changes the total.

### Bolt 8: U5 Order Tracking

- **What it will prove:** customers can always find out what happened to their order.
- **Demo:** a customer closes the page, comes back from the welcome page, and then finds the order on a different phone. A cancelled order says so. An order that nobody has seen for 5 minutes asks the customer to call.

## After the Bolts: The Whole App

From 1 to 12 March, the finished app is tested as a whole. These checks matter most because of the worries in Q6:

| Check | Passes when |
|---|---|
| **No missed orders** | 30 test orders in an hour are all seen, and each one is on the administrator's list |
| **Cash adds up** | After a practice day with cancelled, failed and corrected deliveries, each rider's cash matches a count done by hand |
| **Speed and freshness** | Customer pages load within 3 seconds, and staff changes show within 15 seconds, at least 95% of the time |
| **Real people** | The administrator and a rider run a practice day without help from the team |

## If Time Runs Short

**On 19 February, the product owner and the lead developer decide whether to use the first cut (Q7).** Use it if Bolt 7 is unlikely to be finished by 26 February.

| Left out at launch | What the restaurant does meanwhile | Built |
|---|---|---|
| Each rider's cash total for the administrator (US5.9, Could Have) | Adds up the delivered orders by hand | After launch |
| The rider's own total (US4.5, Could Have) | The rider adds up their orders | After launch |
| Counting successful orders between two dates (US5.10, **Must Have**) | A developer takes the number from the saved orders | Within 30 days of launch |

- **Nothing is lost.** Every order's result, amount, rider and day is saved from Bolt 1 and Bolt 4, so the totals are right when the screen is added later.
- **US5.10 is a Must Have,** because it measures the goal of 50 orders in the first month. It is on the Reports screen that Q7 cuts, so the product owner needs to agree to the replacement above.
- **These stay, whatever happens:** adding and removing staff, resetting passwords and marking test orders.

If the cut is not enough, the launch date is the next thing to discuss. Approvals, tests and security checks are never cut.

## How AI-DLC Follows This Plan

- AI-DLC takes the order that is allowed from the dependency list in `unit-of-work-dependency.md`. Within that, the developers choose which unit to take next, using this plan.
- After Bolt 1 is approved, AI-DLC asks whether to stop for approval after every Bolt or to carry on by itself. Your cross-approval rule means stopping after every Bolt.
- AI-DLC runs one command to check each finished Bolt. There is no code yet, so there is nothing to run. It asks you to approve that command when Bolt 1 is ready to check.
