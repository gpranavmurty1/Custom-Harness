# Which Unit Builds Each Story: Food Delivery App

Every one of the 39 stories in `stories.md` belongs to at least one unit in `unit-of-work.md`. The added checks come from `mockups.md` (MC), `components.md` (DC) and the end of this document (UC). The requirements behind each story are in `requirements.md`.

## Story Map

| Story | Units | Directory | Who builds what |
|---|---|---|---|
| US1.1 | U3 | u3-hours-and-area | All of it |
| US1.2 | U2 | u2-menu | All of it. U1 has only a plain, fixed menu |
| US1.3 | U3 | u3-hours-and-area | All of it |
| US1.4 | U4 | u4-cart-and-checkout | All of it |
| US1.5 | U4 | u4-cart-and-checkout | All of it, using U2 and U3 |
| US1.6 | U4 | u4-cart-and-checkout | All of it, using U3's PIN codes |
| US1.7 | U4 | u4-cart-and-checkout | All of it |
| US1.8 | U1; U4 | u1-first-order; u4-cart-and-checkout | U1: one order, never lost. U4: every reason for refusal, with details kept |
| US2.1 | U1 | u1-first-order | All of it, with MC8 |
| US2.2 | U5 | u5-order-tracking | All of it |
| US2.3 | U5 | u5-order-tracking | All of it, with MC5 |
| US2.4 | U5 | u5-order-tracking | All of it |
| US2.5 | U5 | u5-order-tracking | All of it |
| US2.6 | U5; U6 | u5-order-tracking; u6-order-handling | U5: such an order can no longer be found. U6: removing the details, and what the restaurant sees |
| US3.1 | U6 | u6-order-handling | All of it, with MC9, MC11 and DC2 |
| US3.2 | U6 | u6-order-handling | All of it, using U3's pause |
| US3.3 | U6 | u6-order-handling | All of it, with MC7, DC1 and DC4 |
| US3.4 | U1; U7 | u1-first-order; u7-delivery-changes | U1: the first rider. U7: changing the rider, MC1, MC2 and MC3 |
| US3.5 | U7 | u7-delivery-changes | All of it |
| US3.6 | U7; U8 | u7-delivery-changes; u8-staff-and-totals | U7: the correction, MC4, UC1 and UC3. U8: the totals, UC2 |
| US3.7 | U7 | u7-delivery-changes | All of it, with MC12 |
| US3.8 | U6 | u6-order-handling | All of it, with DC3 |
| US3.9 | U6 | u6-order-handling | All of it |
| US3.10 | U8 | u8-staff-and-totals | All of it |
| US4.1 | U1 | u1-first-order | All of it |
| US4.2 | U1 | u1-first-order | All of it |
| US4.3 | U1 | u1-first-order | All of it |
| US4.4 | U7 | u7-delivery-changes | All of it, with the third reason |
| US4.5 | U8 | u8-staff-and-totals | All of it |
| US5.1 | U2 | u2-menu | All of it, with MC10 |
| US5.2 | U2 | u2-menu | All of it |
| US5.3 | U3 | u3-hours-and-area | All of it |
| US5.4 | U3; U6 | u3-hours-and-area; u6-order-handling | U3: pausing and restarting. U6: DC5, when an unseen order also stopped ordering |
| US5.5 | U3 | u3-hours-and-area | All of it |
| US5.6 | U1 | u1-first-order | All of it, with MC6 and UC4 |
| US5.7 | U8 | u8-staff-and-totals | All of it |
| US5.8 | U8 | u8-staff-and-totals | All of it |
| US5.9 | U8 | u8-staff-and-totals | All of it |
| US5.10 | U8 | u8-staff-and-totals | All of it |

## Stories in Each Unit

The stories are listed in a workable order inside each unit. The developer may change it.

| Unit | Stories, in order | Count |
|---|---|---|
| U1 | US5.6, US1.8, US2.1, US3.4, US4.1, US4.2, US4.3 | 7 |
| U2 | US5.1, US1.2, US5.2 | 3 |
| U3 | US5.3, US1.1, US5.4, US5.5, US1.3 | 5 |
| U4 | US1.4, US1.5, US1.6, US1.7, US1.8 | 5 |
| U5 | US2.2, US2.3, US2.4, US2.5, US2.6 | 5 |
| U6 | US3.1, US3.2, US3.3, US3.8, US3.9, US2.6, US5.4 | 7 |
| U7 | US3.4, US3.7, US3.5, US4.4, US3.6 | 5 |
| U8 | US5.7, US5.8, US4.5, US5.9, US5.10, US3.10, US3.6 | 7 |

Five stories are shared by two units, so the counts add up to 44 for 39 stories.

## Stories Shared by Two Units

A shared story is finished only when both units are.

| Story | First part | Rest |
|---|---|---|
| US1.8 | U1 | U4 |
| US2.6 | U5 or U6, in either order | The other |
| US3.4 | U1 | U7 |
| US3.6 | U7 | U8 |
| US5.4 | U3 | U6 |

## Added Checks

These come from the answers to this step's questions and from findings in the design review.

| Check | Given, when, then | Unit | Source |
|---|---|---|---|
| UC1 | Given an order was marked as delivered on an earlier business day, when the administrator corrects it to not delivered, then the result changes, and it does not return to the rider's list or the customer's page | U7 | Q5, design R-02 |
| UC2 | Given that correction, when the administrator opens the cash totals, then the amount has left the original day's total, and today's total is unchanged | U8 | Q5, design R-02 |
| UC3 | Given the customer's details were removed after 90 days, when the administrator opens the order, then its result can no longer be corrected | U7 | Q5 |
| UC4 | Given someone was removed or their password was reset, when 1 minute has passed, then every request they make is refused, on every screen and in every block | U1 | Design R-01 |
| UC5 | Given the administrator changes the rider, when they open the history, then it shows both riders, who made the change and when | U7 | Design R-03 |
| UC6 | Given two administrators change the rider at once, when the second saves, then nothing changes, and they see the current rider | U7 | Design R-04 |
| UC7 | Given my order finished on an earlier business day, when I open its link on the phone that ordered, then I am asked for the order number and mobile number | U5 | Design R-06 |

UC7 is built on U1's viewing key, and checked in U5, which has the "Find my order" screen.

## Coverage

- All 39 stories have a unit, and every unit has stories.
- All 12 mockup checks (MC1 to MC12) and all 5 design checks (DC1 to DC5) have a unit.
- Every screen has a unit. The list is in `unit-of-work.md`.
- Reached through: every story has at least one unit that builds its screen.
