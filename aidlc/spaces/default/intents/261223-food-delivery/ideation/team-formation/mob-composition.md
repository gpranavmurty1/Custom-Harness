# Ways of Working: Food Delivery App

This guide explains how work is split up, who owns it and how it is reviewed. It covers the ten pieces of work in `intent-backlog.md` and the first version in `scope-document.md`. It uses the confirmed answers in `team-formation-questions.md` and the risks in `feasibility-assessment.md`.

**There are no mobs.** Developers do not have to pair or work in groups. Each piece of work has one owner, who decides how to do it. Quality is protected by reviewing every change. (AI-DLC requires this file to be named `mob-composition.md`, so only the name keeps the word.)

## Units and Bolts

| Term | Question it answers | Meaning |
|---|---|---|
| **Unit of work** | What are we building? | One piece of the app that can be built and tested as a piece |
| **Bolt** | What are we finishing next? | A short round of building that completes one or more related units, with an agreed finish line |
| **Pull request (PR)** | Is this change good enough? | One small change, sent for review before it joins the main copy of the code |
| **Milestone** | What have we proved? | Several bolts that together show something works from start to finish |

In one sentence: **an owner finishes a bolt through small, reviewed PRs, and then the bolt passes its gate.**

### An Example

The real units are decided in Units Generation, and the real bolts in Delivery Planning.

| Example bolt | Units in it | Owner | Finish line |
|---|---|---|---|
| 1 | Browse the menu; fill the cart | Whoever takes it | A customer can fill a cart on a phone |
| 2 | Check out; track the order | Whoever takes it | A customer can place a cash order and see its status |

### Rules for Every Bolt

1. **One developer owns it.** Others may help, but the owner answers for it.
2. **The finish line is written first**, before building starts.
3. **It is small.** Aim for about one week. This is a suggestion to agree in Delivery Planning.
4. **It ends at a gate.** Nobody starts work that depends on it until it is approved. The gates are set out in `team-assessment.md`.
5. **Waiting is not wasted.** While a bolt waits, its owner may start another if that bolt's plan is approved and it does not depend on the waiting one.

## Who Owns What

**The developers divide the units among themselves once the units have been created.** All of them are experienced enough to take any unit, so this plan does not assign work to anyone or split it by city.

The owner of each unit is written down when the work is divided, so that everyone knows who to ask and who can review it.

## Pull Request Review

**Every change to the app goes through a PR. Nobody approves their own, and nothing joins the main copy without approval.** The details below are suggestions for the team to agree.

### Who Reviews

| Who made the change | Who must approve the PR |
|---|---|
| Lead developer | Either senior developer |
| Senior developer | The lead developer or the other senior developer |
| Anyone, if it changes what users see | The senior designer as well |
| Anyone, if it affects customer data, staff sign-in or the till | The lead developer as well. If the lead developer made it, both senior developers |

The product owner does not review code. They approve the finished result at the bolt gate.

### How a PR Moves

| Step | Who | What happens |
|---|---|---|
| 1. Open | Owner | Keeps it small and about one thing. Says what changed, why and how it was tested, and adds pictures if screens changed |
| 2. Automatic checks | Computer | Tests and style checks run. A failing PR is not reviewed |
| 3. Review | Reviewer | Approves, or asks for changes, in writing on the PR |
| 4. Fix | Owner | Answers every comment. New changes after approval need a new approval |
| 5. Merge | Owner | Merges once every required approval is there |

### What Reviewers Look For

- Does it do what the unit asked for, and nothing extra?
- What happens when something goes wrong, such as a lost connection or a sold-out item?
- Are there tests that would fail if it broke?
- Is customer data protected, and are there no passwords or keys in the code?
- Will the next person understand it?

Reviewers mark each comment **must fix** or **suggestion**. Only a "must fix" blocks the PR.

### Keeping Reviews Fast

| Practice | Suggestion |
|---|---|
| Size | Something a reviewer can read in under 30 minutes |
| Reply time | Within one working day |
| Order of work | Review waiting PRs before starting something new |
| Time difference | Ask a reviewer in the same city first. The Pune developer has none, so they send PRs before the shared hours end |
| Stuck PR | After one working day without a reply, ask another allowed reviewer. If nobody replies, raise it on the daily call. It still does not merge |

### Making It Automatic

This repository's GitHub kit can block a PR until the right people approve. It is not switched on, and it does not yet match these rules:

| Needed | Today |
|---|---|
| Each team member's GitHub username | One username fills every role, so nothing is checked |
| The lead developer approves the product owner's documents | Most documents accept approval from anyone else on the team |
| Extra approval for customer data, staff sign-in and the till | Not included |
| Tests that run on every PR | Not included; planned for the CI Pipeline step |

Until it is updated and switched on, the team has to follow the rules by hand. Whether the team's GitHub plan can enforce them also needs checking.

## Responsibilities

R = does the work, A = approves it, C = is asked, I = is told.

| Work | BA and product owner | Lead developer | Senior developers | Senior designer |
|---|---|---|---|---|
| Requirements and priorities | R | A | C | C |
| Screen designs | A | C | C | R |
| Technical design | A | R | C | I |
| Each PR | I | R and A, never for their own | R and A, never for their own | A when screens change |
| Each finished bolt | A | R | R | C |
| Going live | A | R | R | I |
| Running the app after launch | I | A | R | I |
| Questions to the restaurant and till maker | R | I | C | I |

The answers did not say who approves the designer's work or running the app after launch. The table shows a suggestion for both. The development team decides what is built (T-Q2); the lead developer speaks for the team by approving the requirements and priorities.

## Working Remotely at Speed

| Practice | Suggestion |
|---|---|
| Daily team call | 30 minutes at 10:00 in India. That is 15:30 in Melbourne until 3 April 2027, then 14:30. Waiting gates and PRs come first |
| Handover | A short written note at the end of each day: done, next, blocked |
| One place for decisions | The documents and PRs in this repository, not private messages |
| Disagreements | The product owner and lead developer settle them on the next call. Work stays at the gate until they do |

## Getting Started Checklist

- [ ] The lead developer reviews and approves the intent, feasibility, scope and team documents
- [ ] Everyone reads the scope document, the intent backlog and this guide
- [ ] Everyone has access to this repository and shares their GitHub username
- [ ] The PR rules are switched on in GitHub
- [ ] Working hours, leave and public holidays are shared
- [ ] Stand-ins for both approvers are named, because work stops at a gate if either is away
- [ ] An exact launch date is set
- [ ] The product owner asks the restaurant about its till

## Open Points

- Whether the product owner is happy to approve finished bolts and not every PR by the lead developer
- Who breaks a tie between the product owner and the lead developer
- Who stands in for each approver
- Who approves the designer's work
- The exact launch date
