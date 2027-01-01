# What We Need from Outside the Team: Food Delivery App

This document lists what other people must provide, who asks for it, and which Bolt waits for it. A Bolt is one short round of building that ends in something that runs and can be checked. The Bolts are in `bolt-plan.md`.

It uses the dates in `delivery-planning-questions.md` (Q5), and the open questions in `requirements.md`, `stories.md` and `contract-summary.md`. The units come from `unit-of-work.md`, `unit-of-work-dependency.md` and `unit-of-work-story-map.md`. The screens are in `mockups.md`, the blocks are in `components.md`, and the way of working is in `team-practices.md`.

**The app does not connect to any other company's system.** The till connection was dropped. Riders' phones open a maps app from a link, which needs no agreement.

## Needed by 15 January

The product owner asks for these. They affect how customers' details are stored, which U1's design decides.

| What | From | Affects | If it is late |
|---|---|---|---|
| What the privacy notice must say. It should mention that the maps app receives the address when a rider opens it | Privacy adviser | U4, and U1's design | Building carries on with a draft text and made-up details. No real customer can order without the approved notice |
| How to handle a customer who asks for their details to be deleted early | Privacy adviser | U6, U7 and U1's design | Keep 90 days, and handle requests by hand. This is risky at launch |
| Whether tax or accounting rules need details kept for longer than 90 days | Accountant | U6, U7 | Keep 90 days as a setting that can be changed |
| Whether the food licence number must be shown | Privacy adviser or the restaurant | U3 | Build a place for it that can stay empty |

**No adviser or accountant has been named yet.** With the holidays, 15 January leaves about two and a half weeks, so the first step is to find them this week.

## Needed by 19 February

The product owner collects these from the restaurant. Building uses made-up examples until then.

| What | Used in | If it is late |
|---|---|---|
| PIN codes that are served | U3 | Customers cannot order, so launch waits |
| Opening hours for each day | U3 | Launch waits |
| Minimum order | U3 | Launch with none |
| The restaurant's name and phone number, as customers should see them | U1, U3 | Launch waits |
| Food licence number, if it is needed | U3 | Launch waits, if the law requires it |
| Every dish with its name, price and group | U2 | Launch waits |
| A good photo of each dish | U2 | Launch with plain panels for the missing photos |
| Names of the first administrator and riders | U8 | Launch waits |

## Needed Before Launch

| What | From | Needed by | If it is late |
|---|---|---|---|
| The accounts and payment for hosting, within about ₹1,000 a month | Lead developer suggests, and the product owner approves | Before staging is set up, during U1 | No staging, so nobody can try the app |
| A web address for the app | Lead developer and the restaurant | 1 March | Use the hosting service's free address for a while |
| Someone who can add a link to the restaurant's website (FR1.5) | The restaurant | 12 March | Share the app's address directly |
| Riders agree to use their own phones for work | The restaurant | 1 March | The restaurant provides phones |
| The administrator and one rider take part in the practice day | The restaurant | 1 to 12 March | Launch without real users having tried it, which is a risk |

## Approvals Between the Two Approvers

These come from inside the team, but they work like an outside dependency, because work stops without them.

| Approval | By | Holds up |
|---|---|---|
| The 13 finished steps, and this plan | Lead developer, 8 January suggested | U1 |
| U1's design and build plan | Both approvers, 15 January | U1 |
| Each finished Bolt | Product owner, and the lead developer where the rule asks for it | Every Bolt that needs it |
| Going live | Both approvers, 19 March | Launch |

## First Steps This Week

1. The product owner asks the lead developer to review the finished steps and the sizes.
2. The product owner finds a privacy adviser and an accountant, and sends them the questions above.
3. The product owner sends the restaurant the list of details.
