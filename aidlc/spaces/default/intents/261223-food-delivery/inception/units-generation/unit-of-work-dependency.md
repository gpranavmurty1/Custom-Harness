# How the Units Depend on Each Other: Food Delivery App

This document shows which units need another to be finished first. It follows `components.md`, `decisions.md`, `requirements.md`, `stories.md` and the approved plan in `units-generation-questions.md`. It does not choose an order: Delivery Planning does that.

## Dependency List

This block is the source for the diagram and tables below. The kind is left out because each unit holds both screens and rules (see `unit-of-work.md`).

```yaml
units:
  - name: u1-first-order
    depends_on: []
  - name: u2-menu
    depends_on: [u1-first-order]
  - name: u3-hours-and-area
    depends_on: [u1-first-order]
  - name: u4-cart-and-checkout
    depends_on: [u1-first-order, u2-menu, u3-hours-and-area]
  - name: u5-order-tracking
    depends_on: [u1-first-order]
  - name: u6-order-handling
    depends_on: [u1-first-order, u3-hours-and-area]
  - name: u7-delivery-changes
    depends_on: [u1-first-order]
  - name: u8-staff-and-totals
    depends_on: [u1-first-order, u7-delivery-changes]
```

## Diagram

An arrow means "is needed by".

```mermaid
graph LR
  U1[U1 First order] --> U2[U2 Menu]
  U1 --> U3[U3 Hours and area]
  U1 --> U5[U5 Order tracking]
  U1 --> U7[U7 Delivery changes]
  U1 --> U4[U4 Cart and checkout]
  U2 --> U4
  U3 --> U4
  U1 --> U6[U6 Order handling]
  U3 --> U6
  U1 --> U8[U8 Staff and totals]
  U7 --> U8
```

The same in words:

```text
U1 needs nothing
U2, U3, U5 and U7 need U1
U4 needs U1, U2 and U3
U6 needs U1 and U3
U8 needs U1 and U7
```

No unit depends on itself through others.

## Why Each Is Needed

| Unit | Needs | Because |
|---|---|---|
| All others | U1 | It has the order steps, the history, sign-in and the shared check on who may do what |
| U4 | U2 | The cart must notice dishes that sold out, left the menu or changed price |
| U4 | U3 | Checkout needs opening hours, PIN codes, the minimum order and the business day |
| U6 | U3 | The automatic stop must work alongside the administrator's pause, and the order list and search use the business day |
| U8 | U7 | Totals must be right after a delivery is corrected, on the same day or an earlier one |

## The First Unit Runs on Its Own

U1 is the walking skeleton. It can run before any other unit exists, because it has a few fixed dishes, a plain order form, fixed staff and every step of a normal order. Its end-to-end check is one order:

1. A customer orders with made-up details.
2. The administrator signs in, presses "Kitchen told" and assigns a rider.
3. The rider signs in, and presses "I have picked it up", then "Delivered and paid".
4. The customer's page shows "Delivered" without being reloaded.

The check passes only if it runs against the real program and its real database.

## What Can Be Built in Parallel

| After this is finished | These can be built at the same time |
|---|---|
| U1 | U2, U3, U5, U7 |
| U1 and U3 | U6, alongside any of U2, U4, U5, U7 and U8 that is ready |
| U1, U2 and U3 | U4, alongside any of U5, U6, U7 and U8 that is ready |
| U1 and U7 | U8, alongside any of U2 to U6 that is ready |

Several different orders respect these rules. No order is recommended here.

## Where the Units Meet

All of these are requests inside one program (Q4). There are no messages between separate programs.

| Meeting point | Provided by | Used by |
|---|---|---|
| Moving an order to its next step, naming the step expected | U1 | U5, U6, U7, U8 |
| Adding a line to an order's history | U1 | U6, U7, U8 |
| Checking that a sign-in is valid and what the person may do | U1 | Every unit with staff screens |
| Holding and releasing a rider | U1 | U7, U8 |
| Pages that refresh by themselves | U1 | U3, U5, U6, U7, U8 |
| The checks made before an order is saved. Each unit can add one | U1 | U2, U3, U4, U6 |
| Whether customers can order, and every reason why not | U3 | U4, U6 |
| Which business day a moment belongs to | U3 | U4, U6 |
| A dish's current price and availability | U2 | U4 |
| A delivery's result and the business day its cash counts on | U7 | U8 |

**The business day in U5, U7 and U8.** U1 includes the simple 5 am rule, because its viewing key needs it. U5, U7 and U8 use that. U3 takes over the rule as part of RestaurantSettings without changing how it is asked.

**Units built in parallel do not see each other's work.** Each unit's tests must pass with only the units it needs. For example, U5 tests a cancelled order by using U1's order rules, not U7's button.

**Shared screens.** Welcome, Order status, Order details and My deliveries are changed by more than one unit (see `unit-of-work.md`). Small, frequent pull requests keep clashes small.
