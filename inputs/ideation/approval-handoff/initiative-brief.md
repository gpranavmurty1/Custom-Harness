# Initiative Brief: Food Delivery App

A summary of the Ideation phase for the people who approve it. Details are in `intent-statement.md`, `stakeholder-map.md`, `feasibility-assessment.md`, `constraint-register.md`, `scope-document.md`, `intent-backlog.md`, `team-assessment.md` and `wireframes.md`. Decisions are listed in `decision-log.md`. H-Q numbers refer to `approval-handoff-questions.md`.

## Decision Requested

**Go, with conditions** (H-Q6). The product owner has chosen this. The lead developer has not yet approved any Ideation step in writing, and that approval is the first condition.

## Problem and Goal

Regulars of one restaurant cannot easily order online, and customers without cards or online payment are left out. The app lets them browse the menu, order from a phone, pay in cash on delivery and follow their order.

**Success:** 50 orders placed through the app in the first month of launch.

## Who It Is For

| Who | What they get |
|---|---|
| Existing regulars | Online ordering with cash on delivery, and order tracking |
| Administrator | Control of orders, menu, opening hours and delivery area |
| Delivery riders | Their own list of orders to pick up, deliver and collect cash for |
| The restaurant | A way to grow or cut costs. Its owner has agreed to the goal and the scope (H-Q1) |

## Market Validation

There is none. Market research was skipped at the product owner's request, so nothing here compares the app with existing delivery services or ready-made ordering systems. The case rests on the restaurant's own regulars. Whether 50 orders is realistic has not been checked against today's order numbers.

## What the First Version Includes

| Included | Left out |
|---|---|
| Menu, cart, guest checkout with cash on delivery | Online or card payment |
| Order status: placed, rider assigned, on its way, delivered or cancelled | Live map tracking |
| Administrator screens for orders, menu, hours and delivery area | Customer accounts, past orders and reordering |
| Rider screens | Item choices and order notes |
| A link from the existing website, and a privacy notice | Ratings, promotions and scheduled orders |
| Sending orders to the till, only if time and the till's maker allow | App store apps and kitchen staff access |

The work is ten pieces in four milestones. The app can launch after milestone 3, without the till connection.

## Feasibility and Main Risks

**Feasible with conditions.** The features are common ones, for one restaurant and a small number of orders.

| Risk | Response | Owner |
|---|---|---|
| The till cannot be connected, or its maker is slow | Launch with orders entered by hand; ask the maker now (H-Q5) | Product owner |
| A new order goes unnoticed, so the food is not cooked | A repeating sound on every administrator screen, and orders stand out until the kitchen is told | Requirements Analysis |
| Orders arrive that the restaurant cannot fulfil | Checks for opening hours, sold-out dishes and delivery area, plus pausing and cancelling | Requirements Analysis |
| A customer is absent or refuses to pay | Rules still to be agreed | Product owner |
| Approvals wait between Gurgaon and Melbourne, which share about 2.5 working hours a day | Small approvals, answered within one working day. This target is still to be agreed | Both approvers |
| The lead developer asks for changes to steps already finished | Get their review before more work is built on those steps | Product owner |
| Dish photos are not ready | Start early, because launch needs them (H-Q4) | Product owner |
| Customers' personal details are exposed | Collect only what is needed, limit who sees it, and prepare for India's privacy duties, reported to apply from 13 May 2027 | Development team |

## Concept Visuals

There are 14 rough screens: six for customers, five for the administrator, two for riders and one for staff sign-in. They are described in `wireframes.md` and drawn in Figma, which is linked there. They show layout only. The senior designer creates the final look later.

## Team, Time and Money

| Item | Commitment |
|---|---|
| Team | Product owner (also the business analyst), lead developer, two senior developers and a senior designer |
| Time | 40 hours a week each until launch, committed (H-Q2) |
| Launch | By 23 March 2027, about 13 weeks after this brief (H-Q3) |
| Running cost | Up to about ₹1,000 a month, committed (H-Q2) |
| Ways of working | Developers divide the work themselves, with no mobs or pairing. Every change needs approval from someone other than its author |

The launch date is a target and not yet a forecast. The work has not been estimated, and Delivery Planning will compare the two. If time runs short, the till connection gives way first.

## Conditions for Going Ahead

| # | Condition | Needed by | Owner |
|---|---|---|---|
| 1 | The lead developer approves all Ideation steps in writing | Before the next step starts | Lead developer |
| 2 | The till's brand is known, and its maker has been asked about connecting, cost and time | Before Requirements Analysis is finished | Product owner |
| 3 | Who adds and removes riders and staff is decided. This is not in the scope or backlog today | In Requirements Analysis | Product owner |
| 4 | A hosting account is chosen that fits the running cost | Before infrastructure is designed | Development team |
| 5 | Every dish has a photo, and it is known whether the food licence number must be shown | Before launch | Product owner |

## Recommendation

**Go, with the five conditions above.** The scope is small, the goal is measurable, and the riskiest part, the till, cannot block the launch. The weakest points are the missing lead developer approval and a launch date set before the work is estimated.
