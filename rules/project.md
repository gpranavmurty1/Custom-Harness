# Project-Level Rules

> Project-specific specialisation and corrections. Loaded after `org.md` and
> `team.md` as strict-additive guidance.
> Populated by practices-discovery and the self-learning loop.
>
> Use sparingly: most teams don't need a project layer. Reach for it
> only when this specific project needs stable, durable guidance beyond the
> team practice (for example, package-specific release checks or an additional
> regression suite for a legacy component).

## Way of Working

<!-- Project-specific specialisation. Example: -->
<!-- This monorepo requires package-scoped branch names and a package owner -->
<!-- review in addition to the team's normal merge policy. -->
<!-- A project that merges into another branch than team.md names says so on its own line, read before team.md's: -->
<!-- - **Integration branch**: develop -->

## Walking Skeleton

<!-- Project-specific specialisation. Example: -->
<!-- The walking skeleton must exercise the legacy service adapter as well -->
<!-- as the new service boundary. -->

## Testing Posture

<!-- Project-specific specialisation. -->

## Guard Policy

<!-- Project-specific. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

<!-- Project-specific specialisation. -->

## Code Style

<!-- Project-specific specialisation. -->

## Tech Stack

<!-- Technology choices locked for this project. -->

## Decided

<!-- Decisions made in earlier stages that should not be re-asked. -->
<!-- Format: DECIDED: [decision] (Stage [slug], [date]) -->

## Scope Overrides

<!-- Custom scope rules for this project. -->

## Forbidden

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: - NEVER [behavior] (affirmed [date]) -->
<!-- Example: - NEVER throw exceptions across service layer boundaries (affirmed 2026-05-17) -->

## Mandated

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: - ALWAYS [behavior] (affirmed [date]) -->
<!-- Example: - ALWAYS use Result<T,E> for fallible operations in service layer (affirmed 2026-05-17) -->

- ALWAYS keep the food delivery app's code in its own folder in this repository. (affirmed 2026-12-23)

- ALWAYS keep the app's running cost at or below about ₹1,000 a month. (affirmed 2026-12-23)

## Corrections

<!-- Project-specific corrections from human feedback. -->
<!-- Format: NEVER/ALWAYS [behavior] (learned [date]) -->
- ALWAYS treat cross-approval as a hard gate: the product owner approves what the lead developer produces, and the lead developer approves what the product owner produces, in writing. NEVER move to the next step without that approval, whatever the deadline; no reply is not approval. (learned 2026-12-23) <!-- cid:261223-food-delivery:team-formation:473f2c4a5793ba3f33d4e43605f2a8cffe083b00f47604e15be648c5ee3b09bf -->
- ALWAYS use pull request review as the quality check: every change needs approval from someone other than its author before it merges. (learned 2026-12-23) <!-- cid:261223-food-delivery:team-formation:3962678a02e0196be942cfbcc334269d188c6a521efcbaebaa1f4e3b68be3805 -->
- ALWAYS check the project's Figma file for changes before any step that uses the screens, and show the product owner what changed. NEVER update the mockup documents from Figma until both the product owner and the lead developer have approved the changes. (learned 2026-12-23) <!-- cid:261223-food-delivery:rough-mockups:0ba8b8a727fe365476c42b53d81fd5eaceca156a8809d341d798fc41c7084a7f -->
