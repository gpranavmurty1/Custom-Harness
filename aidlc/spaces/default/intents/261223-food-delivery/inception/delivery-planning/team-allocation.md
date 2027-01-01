# Team Allocation: Food Delivery App

This document shows how the team's time fits the plan. A Bolt is one short round of building that ends in something that runs and can be checked. The Bolts are described in `bolt-plan.md`, and each one covers one unit from `unit-of-work.md`.

**The developers choose who builds what** (D-21), so nobody is named here. There are no mobs: nobody has to pair or work in a group. Each Bolt has one owner. The rules come from `mob-composition.md`, `team-assessment.md` and `team-practices.md`. Other sources are `requirements.md`, `stories.md`, `mockups.md`, `components.md`, `unit-of-work-dependency.md`, `unit-of-work-story-map.md` and `contract-summary.md`.

## Three Lines of Work

After Bolt 1, the work splits into three lines, one for each developer. Each line follows the dependencies, so its owner never waits for another line, with one exception: U4 needs both U2 and U3.

| Line | 18 to 29 January | 1 to 5 February | 8 to 12 February | 15 to 19 February |
|---|---|---|---|---|
| A | U1 First order | U3 Hours and area | U6 Order handling | U6 continues |
| B | Helps with U1, as below | U2 Menu | U4 Cart and checkout | U5 Order tracking |
| C | Helps with U1, as below | U7 Delivery changes | U7 continues | U8 Staff and totals |

The owner of U1 does not have to take line A. The lines are a suggestion, and the developers may split the Bolts in another way.

## Bolts and Owners

| Bolt | Unit | Line | Owner | Must review, as well as the usual reviewer |
|---|---|---|---|---|
| 1 | U1 First order | A | To be chosen | Lead developer, for sign-in and customers' details. Designer, for screens |
| 2 | U3 Hours and area | A | To be chosen | Designer. The owners of U4 and U6, who use its answers |
| 3 | U2 Menu | B | To be chosen | Designer. The owner of U4, who uses its prices |
| 4 | U7 Delivery changes | C | To be chosen | Lead developer, for customers' details. Designer. The owner of U8, who uses its results |
| 5 | U6 Order handling | A | To be chosen | Lead developer, for removing customers' details. Designer |
| 6 | U4 Cart and checkout | B | To be chosen | Lead developer, for customers' details. Designer |
| 7 | U8 Staff and totals | C | To be chosen | Lead developer, for sign-in. Designer |
| 8 | U5 Order tracking | B | To be chosen | Lead developer, for customers' details. Designer |

If the lead developer owns one of these Bolts, both senior developers review the changes that affect customers' details or sign-in. A contract changes only when everyone affected agrees on the pull request.

**The owners need to be chosen before U1's design starts.** AI-DLC asks who builds the units at that point.

## What Everyone Else Does During Bolt 1

U1 has one owner, but the other people are not idle:

| Who | What they do from 18 to 29 January |
|---|---|
| The other two developers | Review U1's changes quickly, set up the automatic checks and staging, and help with parts of U1 that the owner hands over |
| Senior designer | Checks U1's screens, and brings the drawings up to date with the decisions made since Refined Mockups |
| Product owner | Collects the restaurant's details and photos, and tries out U1 |

**Setting up the automatic checks early is a suggestion for the lead developer.** AI-DLC's own steps for them come after the units are built. The team's practices need them from the first pull request.

## Is There Enough Time?

| Measure | Weeks of one developer | Basis |
|---|---|---|
| All eight units | 11 | Three large units at 2 weeks, five medium units at 1 week |
| Available from 18 January to 26 February | 18 | Three developers for 6 weeks |
| Left for reviews, fixes and delays | 7 | The difference |

**There is some room, but not everywhere.** Only one unit can be built in the first 2 weeks, so part of that spare time cannot be used for later units. The tight part is 1 to 19 February: nine weeks of work for three developers in three weeks, with no gap. The week from 22 February is the only cushion before testing starts.

## Approvals

The product owner is in Gurgaon, and the lead developer is in Melbourne. They share about 2.5 working hours a day until 3 April 2027.

| Suggestion | Why |
|---|---|
| Answer a finished Bolt within one working day | Each day of waiting on U1 or U3 delays other Bolts by a day |
| Show each Bolt's demo at 10:00 in India, which is 15:30 in Melbourne | Both approvers are at work |
| Aim to finish a Bolt by Thursday | Leaves Friday for the approval, so the next Bolt starts on Monday |
| Name a stand-in for each approver before 18 January | Nobody plans to be away (Q8), but illness would stop all work |

## Days When People Are Off

Nobody has planned time away (Q8). These public holidays fall inside the plan, and the team should check them:

| Date | Holiday | Who | Effect |
|---|---|---|---|
| 1 January | New Year's Day | Melbourne, and possibly India | During preparation |
| 26 January | Republic Day in India, Australia Day in Melbourne | Everyone | One day less for U1 |
| 8 March | Labour Day | Melbourne | One day less for testing the whole app |
| Around 22 March | Holi | India | **The day before launch.** See `risk-and-sequencing-rationale.md` |

## Still Needed from the Team

- Who owns each Bolt
- Whether the 1 and 2 week sizes are right
- Stand-ins for both approvers, and who settles a disagreement
- Who approves the designer's work
- How much time is kept for fixes after launch
