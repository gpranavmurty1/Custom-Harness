# Architecture Decisions: Food Delivery App

The main design choices, why they were made, and what was turned down. The building blocks are described in `components.md`. The choices follow `requirements.md`, `stories.md`, `team-practices.md` and the answers in `domain-design-questions.md` (Q numbers).

**Status of all seven:** proposed on 24 December 2026. They become accepted when the product owner approves this step and the lead developer approves it in writing.

| Number | Decision | Hard to reverse? |
|---|---|---|
| ADR-001 | Divide the app by job into five blocks and two websites | Somewhat |
| ADR-002 | Only Ordering changes an order's step | Yes |
| ADR-003 | Keep customers' details on each order, with no customer record | Somewhat |
| ADR-004 | Save changes that involve several blocks together | Yes |
| ADR-005 | Mark a rider as held while they have an unfinished order | No |
| ADR-006 | Work out totals from the orders, and keep a history of every step | Somewhat |
| ADR-007 | Every block checks the person's role itself | Somewhat |

## ADR-001: Divide the App by Job

**Context.** Three developers in different places divide the work among themselves, without pairing. The app serves one restaurant with fewer than 10 orders in its busiest hour. It must be simple to run, yet clear enough for people to work side by side.

**Decision.** We divide the app into Menu, RestaurantSettings, Ordering, Delivery and Staff, plus a customer website and a staff website (Q7).

**Consequences.**

- Good: each block has one purpose and owns its own information. Developers can work on different blocks at once.
- Good: this does not decide the hosting. The blocks can still run as one program.
- Bad: giving an order to a rider involves three blocks that must agree (see ADR-004).
- Security: passwords stay in one small block, and customers' details in one other.

**Alternatives Rejected.**

- **Join Delivery to Ordering.** This needs less agreement between blocks, but Ordering is already the largest, and it would mix cash and riders' access into it.
- **More, smaller blocks**, such as cart, reports and blocked numbers. Each would be simple, but there would be more connections than this small app needs.

## ADR-002: Only Ordering Changes an Order's Step

**Context.** Administrators and riders can act on one order at the same moment. The rule is that the first action saved counts, and the second person is told (US3.7). Orders must never be lost or doubled (NFR5, FR3.6).

**Decision.** Ordering is the only block that changes an order's step. Every request names the step it expects. If the order has moved on, nothing changes, and the caller gets the current step. Each checkout has a key, and the same key always returns the same order.

**Consequences.**

- Good: there is one true answer about any order. Clashes and repeated presses are handled in one place.
- Good: the rules can be tested without any screens.
- Bad: if Ordering fails, no order can move. NFR Requirements must cover its reliability.
- Security: one place to check that nobody skips a step, such as delivering an order that was never picked up.

**Alternatives Rejected.**

- **Let Delivery change the delivery steps itself.** Two blocks could then disagree about the same order.
- **Lock an order while someone has it open.** A forgotten open page would block everyone else.

## ADR-003: Keep Customers' Details on Each Order

**Context.** Customers order as guests. Their details must be removed 90 days after an order finishes (NFR9). India's data protection rules apply (C-10 in `requirements.md`).

**Decision.** A customer's name, mobile number and address are kept with each order, separately from its dishes and total. There is no record of a customer as a person (Q5). A blocked number is kept on its own until it is unblocked.

**Consequences.**

- Good: erasing details means deleting one record for each order. The rest of the order stays.
- Good: the app holds less personal information.
- Bad: regulars type their details each time. A later version with accounts would need a customer record.
- Bad: warning about a risky number means searching the last 90 days of orders. That is quick at this size.
- Compliance: a request to delete details early can be met by deleting the same record. How such requests are made is still open.

**Alternatives Rejected.**

- **A customer record found by mobile number.** Useful for loyalty offers or saved addresses, but both are out of scope. It would keep more personal data, and phone numbers are not checked, so it could join two different people.
- **Keep the details inside the order itself.** Simpler, but removing some parts of a record is easier to get wrong than deleting a whole one.

## ADR-004: Save Changes That Involve Several Blocks Together

**Context.** Assigning, delivering, undoing and cancelling change Ordering, Delivery and sometimes Staff. If only part of a change were saved, an order could be delivered with no cash recorded, or belong to nobody.

**Decision.** Such a change is saved completely or not at all. Delivery leads it, and every cancellation goes through Delivery. The blocks ask each other directly and wait for the answer. Units Generation should keep Ordering, Delivery and Staff together, so that one saved change can cover all three.

**Consequences.**

- Good: no half-finished changes, and no repair work.
- Good: the simplest approach to build and run on about ₹1,000 a month.
- Bad: these three blocks cannot easily be hosted separately later.
- Bad: a cancellation before any rider is assigned still passes through Delivery, which may look odd to a new developer.
- Security: the history is saved with the change, so no change can happen without a record.

**Alternatives Rejected.**

- **Send messages between blocks and let each catch up.** This suits large systems. Here it would bring short periods when screens disagree, plus extra parts to run and pay for.
- **Let the staff website call each block in turn.** A lost connection halfway would leave a half-finished change.

## ADR-005: Mark a Rider as Held

**Context.** A rider with active deliveries cannot be removed (FR10.3). Staff has to know this, but Delivery already asks Staff whether a rider can take an order. If each asked the other, they would depend on each other in a circle.

**Decision.** When Delivery gives an order to a rider, it asks Staff to hold that rider for that order. Staff refuses if the rider has been removed. The hold ends when the order is finished, cancelled or given to someone else. Staff refuses to remove a rider with a hold.

**Consequences.**

- Good: no circle, and a removed rider can never be given an order.
- Good: undoing a delivery for a removed rider is refused naturally, so the app asks for another rider (MC4 in `mockups.md`).
- Bad: the hold repeats something Delivery also knows. ADR-004 keeps the two in step, and a test should confirm it.
- Security: a person's access can always be ended once their orders are given to someone else.

**Alternatives Rejected.**

- **Staff asks Delivery before removing someone.** This creates the circle.
- **The staff website checks first.** An order could be assigned between the check and the removal.

## ADR-006: Work Out Totals, and Keep a History

**Context.** The restaurant needs cash totals for each rider and a count of successful orders. Orders can be corrected at any time (Q1), and the product owner wants to see who did what and when (Q4).

**Decision.** Totals and counts are worked out from the orders whenever they are needed, and are not stored. Every change to an order adds a line to its history, with the person and the time. Lines are never changed or deleted. Staff who leave stay named there.

**Consequences.**

- Good: a total can never disagree with the orders behind it.
- Good: questions about cash and mistakes can be settled.
- Bad: correcting an old order changes an earlier day's total. The history shows why.
- Bad: staff names are personal information too, and they are kept for as long as the order. The restaurant should tell its staff.
- Compliance: the history must not contain customers' details, because it is kept after 90 days. The typed cancellation reason is kept on the order and erased with the details.

**Alternatives Rejected.**

- **Store a running total for each rider.** Faster for very large numbers, but every correction would have to fix it as well.
- **Keep only the time of each step.** Simpler, but it could not settle who recorded a payment.

## ADR-007: Every Block Checks the Person's Role

**Context.** Customers' names, numbers and addresses may be seen only by administrators, the assigned rider and the customer (NFR7). Hiding a button does not stop someone who opens a web address directly (AC4.1.3, AC5.6.2).

**Decision.** Staff confirms who is signed in and their role. The staff website passes this along with each request, in a form that cannot be altered. The block that receives it checks that this person may do it. Each sign-in has one role (Q6).

**Consequences.**

- Good: a mistake in a screen does not expose customers' details.
- Good: one role for each sign-in keeps the checks simple.
- Bad: each block repeats a small check, and each needs a test.
- Bad: someone who is both an administrator and a rider needs two sign-ins.
- Security: removing a person must reach every block within 1 minute, so no block may remember a sign-in for longer than that.

**Alternatives Rejected.**

- **Check only in the staff website.** One missed check would expose everything behind it.
- **Let one sign-in have both roles.** The screens would need a way to switch, and it would be less clear in which role someone acted.
