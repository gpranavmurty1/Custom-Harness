# Why This Order, and What Could Go Wrong: Food Delivery App

This document explains the order of the Bolts in `bolt-plan.md`. A Bolt is one short round of building that ends in something that runs and can be checked. Here, each Bolt builds one unit.

Sources: `delivery-planning-questions.md` (Q numbers), `requirements.md`, `stories.md`, `mockups.md`, `components.md`, `unit-of-work.md`, `unit-of-work-dependency.md`, `unit-of-work-story-map.md`, `contract-summary.md` and `team-practices.md`.

## The Approach

The order combines three ideas (Q1):

1. **Walking skeleton first** (Alistair Cockburn's term). Build the smallest version that runs the whole way through, to prove that the parts connect.
2. **Unblock others next.** Start the units that other units wait for, and the longest chains.
3. **Risk before convenience.** Where there is still a choice, build what protects orders and cash before what is nice to have.

You chose not to use a formal score such as WSJF, which divides value, urgency and risk by size (Q2). What each unit needs already settles most of the order. The reasons are written below instead.

## The Reason for Each Place

| Bolt | Unit | Why here |
|---|---|---|
| 1 | U1 First order | Every other unit needs it, and it tests the biggest unknown: whether all the parts work together |
| 2 | U3 Hours and area | U4 and U6 both wait for it, so a delay here costs the most |
| 3 | U2 Menu | U4 waits for it |
| 4 | U7 Delivery changes | It is large, U8 waits for it, and it holds the hardest cash rules. Starting it early gives the most time to get them right |
| 5 | U6 Order handling | It is large, and protects against missed orders. It starts as soon as U3 allows |
| 6 | U4 Cart and checkout | It completes ordering for customers. It starts as soon as U2 and U3 allow |
| 7 | U8 Staff and totals | It needs U7. It also holds the first cut (Q7), so it belongs near the end |
| 8 | U5 Order tracking | Nothing waits for it, and U1 already shows customers the normal steps |

**Every Bolt starts after the units it needs,** so the order respects `unit-of-work-dependency.md` with no exceptions.

**This changes an earlier choice.** In Scope Definition you chose to build the customer's journey first (D-10). In this order, customers can fill a cart and check out by 12 February, but U7 starts before U5. You chose this in Q1, because it saves about a week.

## Other Orders Considered

| Order | Why not |
|---|---|
| Everything customers see first: U2, U3 and U5, then U4 | U8 cannot start until U7 is finished, which adds about a week |
| The riskiest first: U7 and U3, then U6 | Close to the chosen order, but U2 would start later and delay U4 |
| One Bolt at a time | About 9 weeks after U1, so the whole app would not be ready by 23 March |
| Two or three units in one Bolt | Fewer approvals, but problems show up later |

## The Path That Decides the Date

These chains have no spare time between 18 January and 19 February:

```text
U1 (2 weeks) --> U3 (1 week) --> U6 (2 weeks)
U1 (2 weeks) --> U7 (2 weeks) --> U8 (1 week)
U1 (2 weeks) --> U2 and U3 (1 week) --> U4 (1 week) --> U5 (1 week)
```

The first two are fixed by what each unit needs. In the third, U5 follows U4 only because the same developer is expected to build both. A day lost on U1 delays everything by a day.

## Your Two Worries

### Missing the Launch Date

| What the plan does | When |
|---|---|
| Builds the biggest unknown first | U1, from 18 January |
| Starts the long chains together | 1 February |
| Keeps two weeks free | 22 to 26 February, and 15 to 19 March |
| Sets one day to decide on the first cut | 19 February |

### Missed Orders, or Cash That Does Not Add Up

| What the plan does | When |
|---|---|
| Saves every change with the person and time, and never loses a confirmed order | U1 |
| Tests two people acting at once, and corrections on earlier days | U7, from 1 February |
| Tests the repeating sound, the 5 and 10 minute limits, and a lost connection | U6, from 8 February |
| Runs a practice day, and compares the cash with a count done by hand | 1 to 12 March |

**This worry conflicts with the first cut.** If the Reports screen and cash totals are left out, the restaurant loses the easiest way to notice a cash mistake just as it starts using the app. The order results would still be saved. If this worry matters more than the date, the launch date should give way instead.

## Risks

| ID | Risk | Likely? | Harm | What we do | Who |
|---|---|---|---|---|---|
| P-01 | The lead developer asks for changes to finished steps after building has started. They have approved none of the 13 in writing | High | High | Get their review by 8 January. U1 does not start without it, unless the product owner makes an exception | Product owner |
| P-02 | The sizes are wrong. No developer has estimated the work | High | High | The lead developer confirms them before U1. Compare U1's real time with the plan on 29 January, and adjust the rest | Lead developer |
| P-03 | Approvals take longer than a day, and Bolts wait | High | Medium | Answer within one working day, and show demos in shared hours | Both approvers |
| P-04 | Units built in parallel do not fit together, because three contract findings are open (R-01 to R-03) | Medium | High | Fix them in U1's design. Small, frequent pull requests | Developers |
| P-05 | Three Bolts change the same screens, such as Order details | Medium | Medium | Whoever joins `main` second fits their part to what is there | Developers |
| P-06 | The privacy or tax answers are late, or change the 90 days | Medium | High | Ask now. The 90 days is one setting, and the notice is one text, so both are easy to change | Product owner |
| P-07 | The launch is on the day after Holi, when people in India may be away | Medium | Medium | Get the launch approval by 19 March, or move the launch by a day or two. Not decided | Both approvers |
| P-08 | Staging and the live app cost more than ₹1,000 a month together | Medium | Medium | Compare costs while U1 is designed, before choosing a service | Lead developer |
| P-09 | An approver is ill, and work stops at the gate | Low | High | Name stand-ins before 18 January | Both approvers |
| P-10 | Nobody on the team is a tester | Medium | Medium | The reviewer also tries out each change, and the restaurant's staff join the practice day | Lead developer |

## Security and Privacy

- U1 builds sign-in, the check on who may do what, and encryption, so no later unit has to add them afterwards.
- Building and testing use made-up customer details only, until the privacy notice is approved.
- Every change to sign-in or customers' details needs the lead developer's review as well.
- Security checks are never part of a cut to save time.

## When to Change This Plan

| If this happens | Then |
|---|---|
| U1 is not approved by 5 February | Both approvers choose between the first cut and a later launch, without waiting for 19 February |
| U3 or U7 is more than 3 days late | The developers move the free person to help, and review the dates |
| The lead developer's sizes are more than a quarter larger | Redo the calendar before U1 starts |
| Any Bolt is still open on 26 February | Move the launch date. Do not shorten the testing |
