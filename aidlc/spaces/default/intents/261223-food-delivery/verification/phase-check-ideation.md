# Phase Check: Ideation to Inception

A check that the Ideation documents agree with each other before detailed planning starts. Checked on 23 December 2026.

## Result

**The documents are consistent, with one gap in scope and one missing approval.** Neither has to be fixed inside Ideation, but both are conditions of the go decision in `initiative-brief.md`.

## Intent to Scope to Backlog

| Intent | Scope | Backlog | Result |
|---|---|---|---|
| Browse the menu | Customer: browse | B-01 | Match |
| Add to and manage a cart | Customer: cart | B-02 | Match |
| Check out with cash on delivery | Customer: guest checkout; privacy notice | B-03 | Match |
| Track the order | Customer: status, including cancelled | B-04 | Match |
| Administrator manages orders | Administrator: see, pass on, assign, cancel | B-05, B-06 | Match |
| Administrator manages menu and prices | Administrator: menu, prices, sold out | B-07 | Match |
| Riders mark orders as picked up, delivered and paid | Rider: assigned orders | B-06 | Match |
| Orders accepted automatically | Safeguards: hours, pausing, delivery area | B-08 | Match |
| Not in the intent; added in Feasibility | Link from the existing website; licence number | B-09 | Match, origin F-Q10 and C-12 |
| Not in the intent; added in Feasibility | Send orders to the till | B-10 | Match, origin F-Q9 |

## Scope to Feasibility

| Scope area | Feasibility view | Result |
|---|---|---|
| Menu, cart and checkout | Likely feasible | Backed |
| Order status | Likely feasible | Backed |
| Administrator and rider access | Likely feasible | Backed |
| Phone-friendly website and link | Likely feasible | Backed; the restaurant's ability to edit its site is unchecked |
| Hours, pausing and delivery area | Recommended in the assessment, not rated on its own | Backed as a recommendation |
| Till connection | Unknown | Backed by the manual fallback |
| Privacy and food licence | First scan only | Backed; needs checking |

## Differences Found

| Difference | Handling |
|---|---|
| `constraint-register.md` calls the till connection firm (C-02), while `scope-document.md` lets launch go ahead without it | The later scope decision stands (D-13) |
| `stakeholder-map.md` and C-08 say the decision-makers and builders are not chosen | Settled later in `team-assessment.md` |
| Adding and removing riders and staff is needed by the screens, but is not in the scope or backlog | **Gap.** Condition 3 of the go decision |
| The lead developer has not approved any Ideation step | **Open.** Condition 1 of the go decision |

## Mockups to Backlog

Every backlog item that needs a screen has one in `wireframes.md`. B-10 needs no screen.
