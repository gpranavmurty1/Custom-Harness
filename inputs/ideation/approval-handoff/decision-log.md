# Decision Log: Food Delivery App

The decisions made during Ideation, all on 23 December 2026 by the product owner. Sources: I-Q (`intent-statement.md`), F-Q (`feasibility-assessment.md` and `constraint-register.md`), S-Q (`scope-document.md` and `intent-backlog.md`), T-Q (`team-assessment.md`), M-Q (`wireframes.md`) and H-Q (`approval-handoff-questions.md`). The people involved are in `stakeholder-map.md`.

**None of these has the lead developer's written approval yet.**

## Product and Scope

| ID | Decision | Source |
|---|---|---|
| D-01 | The app serves one restaurant with one menu, and its existing regulars | I-Q1, I-Q3 |
| D-02 | Success is 50 app orders in the first month of launch | I-Q9 |
| D-03 | Orders are accepted automatically, and customers see no kitchen steps | I-Q10 |
| D-04 | Payment is in cash on delivery only | Description, I-Q7 |
| D-05 | Live map tracking, ratings, promotions and scheduled orders are left out | I-Q7 |
| D-06 | Customers order as guests, with no account | S-Q2 |
| D-07 | Item choices, order notes, past orders and reordering are left out | S-Q3 |
| D-08 | The administrator assigns riders | S-Q4 |
| D-09 | The restaurant can set opening hours, pause ordering, mark dishes as sold out, limit the delivery area and cancel orders | S-Q5 |
| D-10 | The customer's journey is built first | S-Q6 |

## Technology, Rules and Cost

| ID | Decision | Source |
|---|---|---|
| D-11 | Customers use a phone-friendly website, not an app store app | F-Q1 |
| D-12 | The existing website links to the app, and the two stay separate | F-Q10 |
| D-13 | Launch does not wait for the till connection. Orders are entered by hand until it works, and it is the first cut if time runs short | S-Q1, S-Q7. Relaxes F-Q9 |
| D-14 | Running cost stays at or below about ₹1,000 a month | F-Q11, H-Q2 |
| D-15 | The app's code lives in this repository | F-Q8 |
| D-16 | Market research is skipped | Product owner's request |

## Team and Ways of Working

| ID | Decision | Source |
|---|---|---|
| D-17 | The team is a product owner, a lead developer, two senior developers and a senior designer, at 40 hours a week each | T-Q1, T-Q10, H-Q2 |
| D-18 | The development team decides what is built | T-Q2 |
| D-19 | The product owner and the lead developer approve each other's work in writing before the next step starts | T-Q13, saved as a project rule |
| D-20 | Every change needs approval from someone other than its author | Saved as a project rule |
| D-21 | No mobs or pairing. The developers divide the units among themselves | Team Formation review |
| D-22 | Figma is checked for changes before any step that uses the screens, and both approvers agree before the documents are updated | Saved as a project rule |

## Screens

| ID | Decision | Source |
|---|---|---|
| D-23 | A welcome page comes first, and the menu uses large photos | M-Q1, M-Q2 |
| D-24 | There is no existing branding, so the designer creates a simple look | M-Q3 |
| D-25 | The same phone remembers the order. On another phone, the customer enters the order number and phone number | M-Q4 |
| D-26 | Customers see four steps: Order placed, Rider assigned, On its way and Delivered, or Cancelled | M-Q5 |
| D-27 | The administrator works on a computer, with a repeating sound for new orders until they are seen | M-Q6, M-Q7 |
| D-28 | The first version is in English only | M-Q8 |
| D-29 | The rough mockups are also drawn in Figma | Rough Mockups review |

## Handoff

| ID | Decision | Source |
|---|---|---|
| D-30 | The launch target is 23 March 2027 | H-Q3 |
| D-31 | The product owner arranges the dish photos | H-Q4 |
| D-32 | The product owner finds out the till's brand and asks its maker about connecting | H-Q5 |
| D-33 | Go to the next phase, with five conditions | H-Q6 |

## Exceptions to the Cross-Approval Rule

| Exception | Covers | Still owed |
|---|---|---|
| 1 | Starting Rough Mockups without the lead developer's approval | Approval of the four steps before it |
| 2 | Starting Approval & Handoff without the lead developer's approval | Approval of the five steps before it |

Each exception applied once. The rule applies again to the next step.

## Open Points Carried Forward

| Open point | Settle in |
|---|---|
| Which orders count toward the target of 50 | Requirements Analysis |
| What happens when a customer is absent or refuses to pay | Requirements Analysis |
| Whether customers may ask to cancel, other than by phone | Requirements Analysis |
| How a rider learns about a new delivery, and whether riders use their own phones | Requirements Analysis |
| Who adds and removes riders and staff | Requirements Analysis |
| How staff sign in | Requirements Analysis |
| How riders hand over cash | Requirements Analysis |
| Delivery charge, minimum order and how the delivery area is described | Requirements Analysis |
| Whether the customer's waiting message stays until "On its way", because a rider can be assigned before the food is ready | Requirements Analysis |
| How a customer gets from the order status back to the menu, and what they see with two active orders | Requirements Analysis |
| How several new orders at once are shown, and what one press of "I have seen it" covers | Requirements Analysis |
| Stand-ins when an approver is away, who breaks a tie, and who approves the designer's work | Before the next step, by both approvers |
