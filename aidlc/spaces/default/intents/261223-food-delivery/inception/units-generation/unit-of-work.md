# Units of Work: Food Delivery App

A unit of work is a piece of the app that one developer can build, test and hand over. This document describes the eight units, following the answers in `units-generation-questions.md` (Q numbers). It is based on `components.md`, `decisions.md`, `requirements.md`, `stories.md`, `mockups.md` and `interaction-spec.md`.

- Which unit needs which: `unit-of-work-dependency.md`
- Which unit builds each story: `unit-of-work-story-map.md`

## The Units

| Unit ID | Directory | What people can do when it is finished | Size |
|---|---|---|---|
| U1 | u1-first-order | One order goes from the customer to "Delivered and paid", with real staff sign-in | L |
| U2 | u2-menu | The administrator runs the real menu, and customers browse it | M |
| U3 | u3-hours-and-area | The restaurant decides when, where and from what amount it takes orders | M |
| U4 | u4-cart-and-checkout | Customers fill a cart and order with every check in place | M |
| U5 | u5-order-tracking | Customers follow and find their orders, whatever happens to them | M |
| U6 | u6-order-handling | No new order is missed, and the administrator works from one clear list | L |
| U7 | u7-delivery-changes | Staff change riders, cancel, record failed deliveries and correct mistakes | L |
| U8 | u8-staff-and-totals | The administrator manages staff and sees cash totals and order counts | M |

**Size** compares the units with each other: S, M, L or XL. It is not a time estimate.

**Kind.** Each unit holds its own screens, rules and stored information (Q1), so none of the kinds `service`, `spec`, `ui`, `packaging` or `library` fits. The kind is left out on purpose, so that every design document applies to every unit.

**Release.** All eight are parts of one program with one database (Q4). Each joins the same program as it is finished. None is released alone. This is what ADR-004 needs: Ordering, Delivery and Staff can save one change together, or not at all.

**Where the code goes.** Everything lives in the app's own folder in this repository. The folder's name and layout are chosen when U1 is designed.

## U1: First Order

**Directory:** `u1-first-order`

**Purpose.** The walking skeleton: the smallest version that runs the whole way through. It proves that the pieces connect before real features go in. It uses made-up customer details only.

**Builds:**

- **Customer:** a plain menu of a few fixed dishes, a plain form to order them, and the order status page (C5) for a normal order, with the cash to have ready and a call button (MC8)
- **Administrator:** a plain order list and order page, with "Kitchen told" and "Assign rider"
- **Rider:** My deliveries (R1) and Delivery details (R2), with "I have picked it up" and "Delivered and paid" and its confirmation
- **Staff sign-in (S1)**, signing out, roles, and limits on wrong tries (MC6)
- **Order rules:** every step an order can be at and every allowed move, including cancelled and not delivered, even though later units add those buttons. Each change names the step it expects
- **Order history:** every change is saved with the person and the time
- **Shared parts used by every later unit:** saving a change across several blocks, open pages that refresh by themselves, the check that a person may do something, and the shared look of screens

**Blocks touched:** all seven, each in its simplest form.

**Does not build:** changing the menu or settings, the real cart and checkout, cancelling, alerts, staff management or totals.

**Notes and limits:**

- **Closes design finding R-01.** One shared check asks Staff whether a sign-in is still valid. Every request from staff goes through it, in every block. No block may trust a sign-in for longer than 1 minute
- **Settles design finding R-06.** Customer details are encrypted when sent and when stored. The viewing key opens an order only until the business day in which it finished ends
- The first staff are created by the development team, by following written steps
- Staff records can already be marked as removed, and riders held by an order, so that U7 does not have to wait for U8
- "Kitchen told" marks the order as seen (DC2). U6 adds the banner and the sound
- An order cannot be lost once the customer is told that it is placed (NFR5)

## U2: Menu

**Directory:** `u2-menu`

**Purpose.** Replaces U1's fixed dishes with a menu that the administrator controls.

**Builds:**

- **Administrator:** Menu (A3), and Add or edit a dish (A5), with photos up to 5 MB, "Sold out", "Back on" and taking a dish off the menu
- **Customer:** Menu (C2), two dishes across, with groups, photos, "Sold out" and plain panels where there is no photo
- **Rule:** no new order can include a dish that is sold out or off the menu

**Blocks touched:** Menu, CustomerWebsite, StaffWebsite, and Ordering for the rule.

**Notes and limits:**

- A new price shows the next time a page loads (MC10)
- Leaving a changed form asks for confirmation
- Customer pages must still load within 3 seconds with photos (NFR1)
- The product owner provides the photos. Building does not wait for them

## U3: Hours and Delivery Area

**Directory:** `u3-hours-and-area`

**Purpose.** Lets the restaurant decide when, where and on what terms it takes orders.

**Builds:**

- **Administrator:** Hours and delivery area (A4), and the ordering status with "Pause" and "Start taking orders" on every administrator screen
- **Customer:** Welcome (C1), with open, closed and paused, the restaurant's name and phone number, and the food licence number if it is needed
- **Rule:** one answer to "can customers order right now, and if not, why not?". Orders are refused when the restaurant is closed or paused, the PIN code is not served or the total is below the minimum
- **Rule:** the business day, from 5 am to 5 am

**Blocks touched:** RestaurantSettings, CustomerWebsite, StaffWebsite, and Ordering for the rules.

**Notes and limits:**

- The answer to "can customers order?" can have several reasons at once, so that U6 can add its own
- The welcome page leaves a place for the orders that U5 adds
- Settles mockups finding R-01: the paused view and the button to restart

## U4: Cart and Checkout

**Directory:** `u4-cart-and-checkout`

**Purpose.** Replaces U1's plain order form with the real cart and checkout.

**Builds:**

- **Customer:** Cart (C3), including below the minimum and empty, and Checkout (C4), with the consent box and privacy notice
- Messages next to each field, and for every reason that an order can be refused
- The cart kept on the phone until the business day ends

**Blocks touched:** CustomerWebsite, and Ordering for consent and the checks before an order is saved.

**Notes and limits:**

- Everything typed is kept when an order is refused, and when the privacy notice is opened
- Pressing "Place order" twice makes one order. U1 built this rule, and U4 must keep it
- Settles mockups finding R-05: the quantity buttons, and how the privacy notice opens
- **Needs the product owner's privacy notice wording before real customers use it**

## U5: Order Tracking

**Directory:** `u5-order-tracking`

**Purpose.** Completes what customers see after ordering.

**Builds:**

- **Customer:** Order status (C5) for cancelled, not delivered, and "please call" when nobody has responded within 5 minutes
- Orders from this phone on the welcome page (C1), including a cancelled or not delivered order until 5 am (MC5)
- Find my order (C6), with limits on wrong tries

**Blocks touched:** CustomerWebsite, and Ordering for finding orders.

**Notes and limits:**

- The cancelled and not delivered steps already exist in U1's rules, so U5 can be tested before U7 adds the buttons
- An order whose customer details have been removed can never be found by mobile number
- One message covers a wrong order number and a wrong mobile number

## U6: Order Handling

**Directory:** `u6-order-handling`

**Purpose.** Makes sure that no new order is missed, and gives the administrator one clear place to work.

**Builds:**

- **Administrator:** the new order banner and sound on every screen, with "I have seen it" and warnings for blocked sound and a lost connection
- Orders (A1), in groups by what needs doing, with a search by order number or date (DC1)
- Order details (A2): the history (DC4), the till mark (MC7), the warning about a risky number, and "Block this number"
- Blocked numbers (A8)
- **Rule:** new orders stop when an order has not been seen for 10 minutes
- **Rule:** orders from a blocked number are refused
- **Rule:** customers' details are removed 90 days after an order finishes

**Blocks touched:** Ordering, StaffWebsite.

**Notes and limits:**

- The automatic stop is a reason of its own, separate from the administrator's pause in U3. Both must be clear before orders restart (DC5)
- "Problem on our side" never leads to a warning (DC3)
- An order whose details were removed still opens, and shows "Details removed"
- The refusal message never says that a number is blocked. U4's checkout shows whatever message Ordering gives
- **Mockups finding R-09 must be settled first:** whether to add "Quiet for 1 minute" to the repeating sound. The architect recommends it, because of the accessibility standard (NFR10)
- **Mockups finding R-08:** use 1,024 pixels in both documents as the width where rows become cards

## U7: Delivery Changes

**Directory:** `u7-delivery-changes`

**Purpose.** Covers everything that does not go to plan with a delivery.

**Builds:**

- **Administrator:** on Order details (A2), "Change rider" before and after pickup, "Cancel order", "Delivered and paid", "Not delivered" and "Not delivered yet", with their pop-ups
- **Rider:** Not delivered (R3), with three reasons, and the messages when an order was cancelled, given to someone else or closed by the administrator
- **Rule:** when two people act at once, the first saved change counts, and the second person is told what changed
- **Rule:** correcting an order from an earlier business day (Q5)

**Blocks touched:** Delivery, Ordering, Staff for holding and releasing riders, StaffWebsite.

**Notes and limits:**

- **Settles design finding R-02 (Q5).** On the same business day, "Not delivered yet" puts the order back on its way. For an earlier day, only the result changes, the cash counts on the original day, and nothing returns to the rider's list or the customer's page. This is possible until the customer's details are removed
- **Settles design finding R-03.** Every change of rider goes into the order's history, with both riders' names
- **Settles design finding R-04.** Changing the rider names the rider being replaced. If that has changed, nothing is saved and the current rider is shown (MC12)
- **Settles design finding R-05.** "Problem on our side" is offered to riders and administrators alike
- Settles mockups finding R-07: the wording of the administrator's pop-ups and the rider's messages, without the word "charged"

## U8: Staff and Totals

**Directory:** `u8-staff-and-totals`

**Purpose.** Lets the administrator run the team and check the money.

**Builds:**

- **Administrator:** Staff (A6), to add and remove people and set new passwords
- **Administrator:** Reports (A7), with each rider's cash total and deliveries for a business day, and the number of successful orders between two dates
- **Administrator:** the test mark on Order details (A2)
- **Rider:** today's cash total on My deliveries (R1)
- Written steps for resetting the only administrator's password

**Blocks touched:** Staff, Delivery, Ordering, StaffWebsite.

**Notes and limits:**

- Totals are worked out from the orders each time and never stored (ADR-006)
- Test orders are left out of every total and count
- Correcting an old order changes the total for its original day (Q5)
- The last administrator, or a rider with an unfinished order, cannot be removed

## Who Builds Each Screen

| Screen | Unit | Added to by |
|---|---|---|
| C1 Welcome | U3 | U5 (orders from this phone) |
| C2 Menu | U2 | U3 (closed and paused) |
| C3 Cart, C4 Checkout | U4 | None |
| C5 Order status | U1 | U5 (cancelled, not delivered, please call) |
| C6 Find my order | U5 | None |
| A1 Orders | U6 | None. Replaces U1's plain list |
| A2 Order details | U6 | U7 (rider, cancel, results), U8 (test mark). Replaces U1's plain page |
| A3 Menu, A5 Add or edit a dish | U2 | None |
| A4 Hours and delivery area | U3 | None |
| A6 Staff, A7 Reports | U8 | None |
| A8 Blocked numbers | U6 | None |
| New order banner and sound | U6 | None |
| Ordering status, "Pause" and "Start taking orders" | U3 | U6 (stopped by an unseen order) |
| R1 My deliveries | U1 | U7 (cancelled or given away), U8 (cash total) |
| R2 Delivery details | U1 | U7 ("Not delivered") |
| R3 Not delivered | U7 | None |
| S1 Staff sign-in, "Sign out" | U1 | None |
| Confirmation pop-ups | The unit that has the button | None |

U6, U7 and U8 all add to Order details (A2). If U7 is built before U6, its buttons go on U1's plain page, and U6 keeps them when it replaces the page. Whoever joins `main` second fits their part to what is there.

"Sign out" was missing from the refined mockups document (mockups finding R-06). U1 builds it.

## Finished Means

Each unit is finished when:

1. Its stories pass their checks, including the added checks in `unit-of-work-story-map.md`.
2. Its tests pass, and at least 80% of its code is run by tests (NFR12).
3. Its screens meet WCAG 2.1 level AA (NFR10) and work on the listed phones and browsers (NFR11).
4. Its changes reached `main` through approved pull requests.
5. The product owner has approved it, and so has the lead developer where the cross-approval rule asks for it.

## Not Part of Any Unit

| Item | Where it is handled |
|---|---|
| Setting up staging and the live app, alerts and backups (NFR4, NFR6) | Later steps on infrastructure and operation |
| Load and speed tests on the whole app (NFR1, NFR2, NFR3) | Performance Validation. Each unit still checks its own pages |
| The link from the restaurant's existing website (FR1.5) | A launch task |
| Real dish photos, PIN codes, hours, minimum order, licence number and phone number | The product owner, before launch |
