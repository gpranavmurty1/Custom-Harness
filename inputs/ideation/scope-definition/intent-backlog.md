# Intent Backlog: Food Delivery App

These are the main pieces of work, in suggested build order. They follow `scope-document.md`, which draws on `intent-statement.md`, `feasibility-assessment.md` and `constraint-register.md`. They are candidates only: Units Generation decides the final pieces.

## How Items Are Prioritized

- **Must:** the first version cannot launch without it.
- **Should:** wanted for the first version, but launch does not wait for it.
- **Won't (this time):** agreed as out of scope.

The order puts the customer's journey first (scope answer S-Q6), then respects what depends on what. Size is a rough comparison between items, not a time estimate.

## Backlog

| Order | ID | Piece of work | Priority | Size | Depends on |
|---|---|---|---|---|---|
| 1 | B-01 | Browse the menu | Must | Small | None |
| 2 | B-02 | Fill and manage the cart | Must | Small | B-01 |
| 3 | B-03 | Check out as a guest with cash on delivery, with privacy notice and consent | Must | Medium | B-02 |
| 4 | B-04 | Track an order's status | Must | Small | B-03 |
| 5 | B-05 | Administrator sees new orders, passes them to the kitchen and cancels when needed | Must | Medium | B-03, B-04 |
| 6 | B-06 | Administrator assigns riders; riders see their orders and mark them picked up, delivered and paid | Must | Medium | B-05 |
| 7 | B-07 | Administrator manages the menu, prices and sold-out items | Must | Medium | B-01 |
| 8 | B-08 | Opening hours, pausing and delivery area | Must | Medium | B-03 |
| 9 | B-09 | Link from the existing website, and the food licence number if required | Must | Small | B-01 |
| 10 | B-10 | Send orders to the till automatically | Should | Large, uncertain | B-03; the till maker's agreement |

## Milestones

| Milestone | Pieces | What it proves |
|---|---|---|
| 1. A customer can order | B-01 to B-04 | A regular can go from menu to a tracked cash order |
| 2. The restaurant can fulfil it | B-05, B-06 | A real order can be cooked, delivered and paid for |
| 3. Safe to launch | B-07 to B-09 | The restaurant controls its menu, hours and delivery area |
| 4. Less manual work | B-10 | Orders reach the till without retyping |

The first version can launch after milestone 3.

## Start Now, Outside the Build Order

Building the customer's journey first means the riskiest part, the till, is built last. Asking about it costs nothing, so do it now:

- Find out the till's brand.
- Ask its maker whether other systems can send it orders, what that costs and how long approval takes.

If the answer is no, drop B-10 and keep manual entry.

## Won't Have This Time

Online payment, live map tracking, ratings and reviews, promotions and loyalty rewards, scheduled orders, customer accounts, item choices, order notes, past orders and reordering, kitchen staff access, and app store apps.
