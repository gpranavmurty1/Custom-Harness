# Evidence: Practices Discovery

This file shows what `team-practices.md` and `discovered-rules.md` rest on. The product owner answered all eight questions and confirmed the summary with "Looks correct". The lead developer has not confirmed these practices yet.

Q1 to Q8 are in `practices-discovery-questions.md`. T-Q, F-Q and H-Q numbers refer to the team, feasibility and handoff questions. D numbers refer to the decision log.

## Decisions

| Question | Decision |
|---|---|
| Q1. How work reaches `main`, the shared copy of the code | Small, short-lived branches join often, each through a pull request (a request to join a change, so it can be reviewed first) |
| Q2. Who approves the lead developer's pull requests | Another developer. The product owner approves each finished piece of work, not each pull request |
| Q3. A thin end-to-end version first | Yes |
| Q4. When automated tests are written | Straight after building each part |
| Q5. What must pass before a change joins `main` | All tests, with at least 80% of the code run by them |
| Q6. How new versions reach customers | Approved changes go automatically to staging, a private copy used for checking. Going live needs both the product owner and the lead developer |
| Q7. How code style is kept consistent | Tools format and check the code. A failed check blocks the pull request |
| Q8. Automatic security checks | They run on every pull request. A serious finding blocks it |

## How Q2 Fits the Saved Approval Rule

The saved rule says the product owner approves what the lead developer produces, in writing. Q2 settles how that works for code:

- The product owner approves the lead developer's **finished pieces of work**, in writing.
- Another developer approves **each pull request** the lead developer writes.

Both saved rules still hold. The product owner still approves the lead developer's work, and every change is still approved by someone other than its author.

## Agreed in Earlier Steps

| Fact | Source |
|---|---|
| Every change needs approval from someone other than its author | Saved project rule, D-20 |
| The product owner and lead developer approve each other's work in writing | T-Q13, saved project rule, D-19 |
| Developers divide the work among themselves and do not pair | D-21 |
| The app's code lives in this repository, in its own folder | F-Q8, D-15, and the confirmed summary |
| Running cost is at most about ₹1,000 a month | F-Q11, H-Q2, D-14, and the confirmed summary |

The last two are saved as firm rules in `discovered-rules.md`. Nobody stated a "never" rule, so that list is empty.

## What Was Inspected

The release engineer worked alone on this step, so there are no other reviewers' notes.

| Source | What it showed |
|---|---|
| `team-assessment.md` and `mob-composition.md` | The team, its approval gates and its ways of working |
| `constraint-register.md` | The cost limit and other firm limits |
| `initiative-brief.md` and `decision-log.md` | Decisions made so far |
| `memory/org.md` | AI-DLC's defaults, used as suggested answers |
| `memory/team.md` | Empty. The team had no saved practices before |
| `memory/project.md` | Three saved rules: written cross-approval, pull request review, and Figma checks |
| Git history, the record of saved changes | Food delivery documents are on the `food-delivery-ideation` branch and have not joined `main` |

This is a new project with no app code to study. The code already in this repository is workflow tooling, so it was not used as evidence. No technology has been chosen.

## Left Out Because the Team Did Not Decide It

The first draft included some extra suggestions. They were removed from `team-practices.md`:

- a limit in days on how long a branch lasts
- joining each branch to `main` as one combined entry, called a squash merge
- an example of what the thin first version contains
- a check after each release, and written steps for going back to the previous version
- naming style in the code

AI-DLC's own defaults still cover squash merging, steps for going back, checks after a release, and naming style. They are defaults, not team decisions.

## Unresolved

- **The lead developer's confirmation.** These practices mostly affect developers, but only the product owner has answered. The lead developer should confirm them in writing.
- **Written approval of the earlier steps.** It is still owed for all six Ideation steps. The product owner reported that the lead developer approved them verbally. Practices Discovery started under a one-time exception, which does not cover the next step.
- **The cost of staging.** A second copy of the app may add to the running cost. Both copies have to fit within about ₹1,000 a month. No hosting has been chosen, so this is not yet known.
- **Urgent fixes.** Both approvers must agree before going live, and no stand-in is named for either. An urgent fix may have to wait if one of them is away.
- **What counts as a serious security finding.** Q8 does not define it. The team needs to agree this before the checks are set up.
- **Automatic checks do not run yet.** The test, style and security checks are planned for the CI Pipeline stage, which sets up checks that run on every pull request. Until then, nothing blocks a change automatically.
- **GitHub does not enforce the approval rules yet.** For now, people have to follow them by agreement.
- **The project documents are not on `main` yet.** They need to join it before the team works from it.
