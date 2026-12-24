# Team Assessment: Food Delivery App

Built from the confirmed answers in `team-formation-questions.md` (T-Q numbers), `scope-document.md`, `intent-backlog.md` and `feasibility-assessment.md`.

## Overall View

**The team is large enough for this work.** Five people offer about 200 hours a week, and the first version is ten pieces of work for one restaurant. People's time is unlikely to be the limit. These are more likely to slow things down:

1. **Waiting for the other approver.** The product owner is in Gurgaon and the lead developer is in Melbourne, and each must approve the other's work before the next step starts (T-Q13).
2. **Waiting for the till's maker**, which no amount of team time can shorten.

## The Team

| Role | Location | Hours a week | Source |
|---|---|---|---|
| Business analyst (BA), who is also the product owner | Gurgaon, India | 40 | T-Q1, T-Q9, T-Q10, T-Q12 |
| Lead developer | Melbourne, Australia | 40 | T-Q1, T-Q10 |
| Senior developer 1 | Melbourne, Australia | 40 | T-Q1, T-Q10 |
| Senior developer 2 | Pune, India | 40 | T-Q1, T-Q10 |
| Senior designer | Melbourne, Australia | 40 | T-Q1, T-Q10 |

Everyone works remotely from the others (T-Q12). No other work competing for their time was mentioned, so this assumes the 40 hours are fully available.

## Capacity

| Measure | Amount | Basis |
|---|---|---|
| Whole team | 200 hours a week | 5 people at 40 hours |
| Developers only | 120 hours a week | 3 people at 40 hours |
| Upper limit before launch | About 2,600 hours | 200 hours for 13 weeks, as "about 3 months" |

The upper limit is not a plan. Holidays, meetings, approvals and fixes all reduce it, and no work estimate exists yet to compare it with. Delivery Planning will do that comparison.

## Shared Working Hours

These assume a 9:00 to 17:00 day in each city, which has not been confirmed.

| Period | Time difference | Overlap in India | Overlap in Melbourne | Shared time |
|---|---|---|---|---|
| Until 3 April 2027 | 5.5 hours | 9:00 to 11:30 | 14:30 to 17:00 | 2.5 hours a day |
| From 4 April 2027 | 4.5 hours | 9:00 to 12:30 | 13:30 to 17:00 | 3.5 hours a day |

Approvals and joint discussions need to fit in this window. Work sent for approval after it closes will usually wait until the next working day.

## Who Decides and Who Approves

**These are hard requirements. The deadline does not override them.**

| Rule | Source |
|---|---|
| The development team decides what is built | T-Q2 |
| The product owner approves whatever the lead developer produces | T-Q13 |
| The lead developer approves whatever the product owner produces | T-Q13 |
| **Without that approval, the work does not move to the next step** | T-Q13, confirmed as a hard requirement at review |
| Only the product owner and the lead developer receive regular progress updates | T-Q6 |

### How a Review Gate Works

A review gate is the stop at the end of a step. These working rules put the requirements above into practice:

1. The person who produced the work sends it to the other approver, with a link and the decision needed.
2. The approver answers **Approve** or **Request changes**, in writing.
3. No reply means no approval. Neither does a partial or conditional yes.
4. If changes are requested, the work is corrected and goes through the same gate again.
5. The next step starts only after the approval is written in the record below.

### The Gates

| Gate | When | What must be true to pass |
|---|---|---|
| Step gate | At the end of every planning and design step | The other approver has approved the documents |
| Build plan gate | Before code is written for a unit | The plan for that unit is approved |
| Pull request gate | Before any change joins the main copy of the code | Automatic checks pass and the required reviewers have approved |
| Bolt gate | When a bolt is finished | Its agreed finish line is met, its tests pass, and the product owner has approved it |
| Milestone gate | At the end of each of the 4 milestones | The milestone works from start to finish, and both approvers agree |
| Launch gate | Before customers can use the app | Milestones 1 to 3 have passed, and both approvers agree |

Units, bolts, milestones and pull requests are explained in the ways of working guide (`mob-composition.md`).

### Approval Record

| Step | Produced by | Product owner | Lead developer | Gate |
|---|---|---|---|---|
| Intent Capture | Product owner | Approved | **Waiting** | Not passed under this rule |
| Feasibility | Product owner | Approved | **Waiting** | Not passed under this rule |
| Scope Definition | Product owner | Approved | **Waiting** | Not passed under this rule |
| Team Formation | Product owner | Approved to continue, by exception | **Waiting** | Not passed under this rule |
| Rough Mockups | Product owner | Approved | **Waiting** | Not passed under this rule |
| Approval & Handoff | Product owner | Approved | **Waiting** | Not passed under this rule |
| Practices Discovery | Product owner | Approved | **Waiting** | Not passed under this rule |
| Requirements Analysis | Product owner | Approved, with ten review findings accepted as open (R-01 to R-10) | **Waiting** | Not passed under this rule |

**Verbal approval, reported 23 December 2026:** the product owner says the lead developer has approved all six steps verbally. The rule asks for approval in writing, so the gates stay open until the lead developer confirms it in writing.

The first three steps were finished before this rule was set. Under the rule, Rough Mockups does not start until the lead developer has approved all four.

**Exception, 23 December 2026:** the product owner chose to start Rough Mockups without the lead developer's approval. This applies once, to Rough Mockups only. The lead developer still needs to approve all four steps, and may ask for changes that affect the mockups.

**Second exception, 23 December 2026:** the product owner approved Rough Mockups and chose to start Approval & Handoff without the lead developer's approval. This applies once, to Approval & Handoff only. The lead developer still needs to approve all five steps, and may ask for changes.

**Third exception, 23 December 2026:** the product owner chose to start Practices Discovery on the strength of the verbal approval. This applies once, to Practices Discovery only. Written approval is still owed for all six steps. Reverse Engineering was skipped, because this is a new project with no existing app to study.

**Fourth exception, 24 December 2026:** the product owner chose to start Requirements Analysis without the lead developer's written approval. The pull request had no review or comment from them at that point. This applies once, to Requirements Analysis only. Written approval is still owed for all seven finished steps, and the lead developer may ask for changes to any of them.

## After Launch

The same team keeps the app running (T-Q5). The ceiling of about ₹1,000 a month is taken to cover services such as hosting, not the team's time. That is an assumption to confirm.

## Working to the Deadline

The launch is wanted within about 3 months (`feasibility-assessment.md`). No exact date has been set, and a sharp deadline needs one. The gates stay in place, so speed has to come from shorter waits and smaller pieces:

- **Small approvals:** send work in pieces that can be reviewed in under 30 minutes.
- **A reply target:** answer within one working day. This is a suggestion to agree.
- **Work that is already approved:** while one piece waits at a gate, the team works on another piece that has passed its own.
- **An agreed first cut:** the till connection gives way first if time runs short (`scope-document.md`).

## Capacity Agreement

To be confirmed by the product owner and the lead developer:

- Each person is available for 40 hours a week until launch.
- Planned leave and public holidays in both countries are shared before Delivery Planning.
- Some time is kept after launch for fixes. The amount is not yet agreed.
