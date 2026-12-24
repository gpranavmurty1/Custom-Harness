# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

- **Integration branch**: main
- **Changes reach main**: by pull request
- A branch is a separate copy of the code where someone can work safely. `main` is the shared copy that everyone's work joins. A pull request is a request to join a change to `main`, so that someone else can review it first.
- We work in small, short-lived branches that join `main` often.
- Every pull request needs approval from someone other than its author.
- Another developer approves each pull request written by the lead developer.
- The product owner approves each finished piece of the lead developer's work, not each pull request.
- Developers divide the work among themselves and do not work in pairs.

## Walking Skeleton

- We build a walking skeleton first. This is a minimal version of the app that runs the whole way through. It proves the pieces connect before the real features go in.

## Testing Posture

- **Methodology**: test-after
- **Methodology evidence**: The product owner chose this in the Practices Discovery interview (Q4): developers write automated tests straight after building each part.
- **Ordering**: We build each part, then write and run its automated tests straight away.
- An automated test is a small program that checks the app does what it should. Coverage is the share of the code that these tests run.
- Before a change can join `main`, all tests must pass and coverage must be at least 80%.
- Automatic security checks run on every pull request. They look for leaked passwords and for outside software with known weaknesses. A serious finding blocks the pull request.

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

- Each approved change goes automatically to staging, a private copy of the app used for checking.
- Going live means releasing a version to customers. It needs approval from both the product owner and the lead developer.

## Code Style

- Tools format the code and check its style automatically. A failed check blocks the pull request.
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
