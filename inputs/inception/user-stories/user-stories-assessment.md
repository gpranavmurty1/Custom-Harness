# User Stories Assessment

## Decision

**Execute.** User stories are worth writing for this app.

## Rationale

`requirements.md` lists what the app must do, one rule at a time. Stories show how those rules come together for a person, so the team can build, test and approve one useful piece at a time.

## Factors Considered

| Factor | Finding |
|---|---|
| Project type | A new app, with no existing code to study |
| People using it | Three kinds: customer, administrator and rider |
| Screens | Almost every requirement is something a person sees or does |
| Rules | An order passes through several people, and can be cancelled, not delivered or corrected |
| Team | Developers in different cities divide the work, so each piece needs to be clear on its own (`team-practices.md`) |

## Where Stories Add the Most

- **Handing an order from person to person.** The customer, administrator and rider each see a different part of it.
- **When things go wrong.** Nobody responds, a dish sells out, or a customer refuses to pay.
- **Two people acting at once.** The requirements review found this gap (R-03).
- **What can wait.** Priorities show what may come after launch if time runs short.

## What Stories Do Not Cover

Speed, reliability, security and cost targets apply to the whole app. They pass to NFR Requirements, the step that sets detailed quality targets.
