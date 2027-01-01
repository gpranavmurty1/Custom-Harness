# From a Change to Customers: U1 First Order

This document says how a change is checked, tried out, approved and released, and how it is taken back. It follows the team's practices, `reliability-design.md`, `security-design.md`, `scalability-design.md`, `performance-design.md`, `observability-design.md`, `logical-components.md`, `components.md`, `functional-spec.md`, `contract-summary.md`, and the answers in `infrastructure-design-questions.md` (Q numbers). The products are in `infrastructure-specification.md`.

**In short:** GitHub checks and prepares each version. The computer fetches approved versions itself, at 5:45 am. GitHub never gets access to the computer or to either Amazon account.

## The Way of a Change

```mermaid
flowchart LR
  P[Pull request] --> K[Automatic checks]
  K --> V[Approval by another developer]
  V --> M[main]
  M --> B[Build one version]
  B --> S[Staging]
  S --> T[Checks on staging]
  T --> A[Both approvers]
  A --> R[Live at 5:45 am]
  R --> O{Practice order works?}
  O -->|yes| D[Done]
  O -->|no| Z[Previous version returns]
```

**In words:** a pull request passes the checks and another developer's approval, then joins `main`. One version is built from it and goes to staging. After the checks there, both approvers agree. The computer installs it at 5:45 am. If the practice order fails, the previous version returns by itself.

## Stages and Gates

| Stage | What happens | Gate |
|---|---|---|
| 1. Pull request | All checks in the next table | Every check passes, and someone other than the author approves |
| 2. Build | One package is built from `main`, once. It gets a number, a check value and GitHub's signed proof of where it was built | The proof exists |
| 3. Staging | The computer fetches the newest package within 5 minutes, or when staging next starts. Only staging's own app changes | The practice order succeeds |
| 4. Checks on staging | A developer starts them, see "Checks on Staging" | The computer has noted a pass for exactly this package |
| 5. Approval | The product owner and the lead developer each approve this version in GitHub | Both, see "Two Approvals" |
| 6. Live | The computer installs it at 5:45 am | Proof, approvals, the staging pass and today's full backup are there. The version was never taken back |
| 7. After the release | Practice order at once. A developer opens each page | The practice order succeeds within 2 minutes |

The **same package** goes to staging and to live. Only its settings and secrets differ.

### Checks on Staging

GitHub cannot reach staging, because it holds no password. So a developer runs one command on their own computer. It uses staging's password and made-up staff sign-ins from the developer's password manager.

1. It asks staging which package runs there, and notes its check value.
2. It takes a whole order through a browser, from "Place order" to "Delivered and paid".
3. It makes 40 real changes with three pages open. At least 38 must arrive within 15 seconds.
4. It sends the result to staging. The computer keeps a note: this check value, passed or failed, when, and by whom.

**The computer refuses a normal release without a pass for exactly this package.** The approvers do not have to rely on someone's word. The developer also copies the result into the release request, so that both approvers can read it.

## Checks on Every Pull Request

| Check | Fails when | Target |
|---|---|---|
| Formatting, style and types | Anything is reported | NFR12.4 |
| Tests, with a real PostgreSQL | One fails, or fewer than 80% of the lines are run | NFR12.1 |
| The whole order, in three browser engines | It does not reach "Delivered and paid" | NFR12.3, NFR11.1 |
| Access for all eight kinds of person | A request is missing from the list, or lets the wrong person in | NFR7.1, NFR7.2 |
| Accessibility of every screen | Anything is reported | NFR10.1 |
| Page weight | More than 300 KB | NFR1.2 |
| Saving orders while programs are stopped | An order that was confirmed is missing | NFR5.1 |
| Passwords, keys, addresses and account numbers | One is found | NFR12.2, NFR8.4 |
| Outside software | A serious weakness, or a licence that forbids business use | NFR12.2, NFR8.8 |
| The code itself | A serious weakness, such as joining values into a database instruction | NFR8.6 |
| Database changes | The version before no longer works with the new database | NFR4.5 |
| Setup script and templates | They contain an error, open another port or make a storage public | NFR8.9 |

**Every day,** GitHub itself compares the outside software on `main` with published weaknesses (Dependabot alerts). Only people with access see these findings, and they arrive by email. This does not use a timed check of our own, because its results would be public, and GitHub switches such checks off after 60 quiet days. The lead developer looks once a month whether the alerts are still switched on.

Checks are free without a limit in public repositories. A pull request should have its answer within about 15 minutes.

## A Public Repository (Q1)

Everyone can read the code, the documents and the results of the checks, and can suggest changes.

| Danger | Protection |
|---|---|
| A stranger's pull request runs harmful code in our checks | Its checks start only after a developer has allowed it. They get no secrets and may only read |
| A stranger's change reaches customers | Only what has joined `main` through an approved pull request is built |
| Someone changes the checks themselves | Files for checks, setup and release also need the approval of the lead developer or the senior developer in Pune, whoever of them is not the author |
| A secret is uploaded by mistake | GitHub refuses the upload when it recognises one, and our own check looks again. A secret that was public for one second is changed at once |
| An outside building block of the checks is replaced | Each one is fixed to one exact version |
| Results show too much | Tests use made-up people only. The checks never print settings |
| Someone studies the design for weak points | The protection does not depend on secrecy. Found weaknesses are written down privately in GitHub until they are repaired |

**GitHub holds no secret that opens anything of ours.** Even a break-in at GitHub does not reach the database. It could still try to bring out a harmful version, which is what the approvals and proofs below are for.

## Two Approvals

GitHub's approval step continues after **one** of the people on its list agrees. One list with both names would therefore not be enough. So there are two steps, one after the other:

1. "Product owner agrees", with only the product owner on its list.
2. "Lead developer agrees", with only the lead developer on its list.

Only then does GitHub write a signed release note. It names the version, its check value and the kind of release.

**The computer trusts nothing else.** Before it installs a version, it checks:

- The package has GitHub's proof that it was built from `main` in our repository.
- The release note has GitHub's proof that our release steps on `main` wrote it, after the approvals.
- The check values agree.
- For a normal release, there is a staging pass for this package.
- The version is newer than the one that runs. An old note cannot be used again.
- **The version is not on the list of versions that were taken back.** See "Going Back".

**No skipping.** GitHub normally lets the owner of a repository skip an approval step with one click. This option is switched off on every step. On the step for urgent repairs, GitHub also refuses an approval by the person who started the release.

**What remains:** the product owner's GitHub account owns the repository and could change these settings. The account needs a second proof of identity. The lead developer compares the settings with a written list once a month.

## Releasing

| Point | Decision |
|---|---|
| When | 5:45 am in India. That is 11:15 am in Melbourne in summer, and 10:15 am in winter. The daily removal (5:05) and full backup (5:15) come first |
| How | The new version replaces the old one. The app is away for less than a minute |
| Before | Today's full backup must be sent. If it is late, the release waits until 6:30 am, and then until the next day |
| Database changes | Run first. If one fails, it is undone and the old version keeps running |
| Success | The practice order says "yes" with the new version's number, within 2 minutes |
| Otherwise | The previous version returns by itself, and the developers get a warning |
| Someone is there | The developer who wrote the change, or a named stand-in, watches from 5:45 to 6:15 am |

**Alternatives considered**

| Alternative | Why not |
|---|---|
| Two versions side by side, switching between them | Needs memory for two apps. 1 GB is not enough |
| A few customers first | With a handful of orders a day, it would show nothing |
| GitHub signs in to the computer | It would need a key to the live computer, stored outside |
| Every change goes live at once | The team decided on approval by both |

Unfinished work can join `main` while it is switched off by a setting. The setting is removed when the feature is released.

## Urgent Repairs During Opening Hours (Q4)

| Step | Who |
|---|---|
| 1. First try to go back to the previous version. No approval is needed | Any developer |
| 2. If that does not help, a repair as a pull request. All checks run | A developer |
| 3. Another developer approves it | Not the author |
| 4. **One** of the two approvers agrees to release it. It cannot be the person who started the release | Product owner or lead developer |
| 5. The computer installs it within 5 minutes, and the practice order follows | |
| 6. The other approver looks at it the next day, and writes down that they agree or what to change | The other approver |

- The computer accepts a release with one approval **only during opening hours**. Outside them, both are needed.
- Staging is off then, so the automatic checks take its place, and the computer does not ask for a staging pass. The repair goes to staging after closing, and the checks there are made up for.
- If the repair fails its practice order, the previous version returns and the repair goes on the list. It is not tried again.
- **This changes a team practice,** which asks for both approvers each time. It counts only after the lead developer has agreed in writing. Until then, the switch for it stays off, and both are needed.

## Going Back

| Situation | What to do | Time |
|---|---|---|
| The practice order fails right after a release | Nothing. The previous version returns by itself, and the faulty one goes on the list | 3 minutes |
| A fault is found later | A developer opens the door and runs one command. The two versions before stay on the computer, and the faulty one goes on the list | Under 10 minutes (NFR4.5) |
| A database change has to be undone | Not needed. Each version works with the database of the next one. The old form is removed one release later at the earliest | |
| Information was damaged by a fault | Restore to a chosen moment (`reliability-design.md`) | Up to 4 hours |
| A change to the computer's settings made something worse | The previous settings return with the previous version. If they do not, a developer runs the previous script by hand | 30 minutes |

**A version that was taken back never returns.** The computer keeps a list of such versions and refuses them for good, whether they went back by themselves or by hand. Only a version with a higher number can follow. Otherwise the faulty one, which is still approved and newer, would be installed again the next morning, or within 5 minutes for an urgent repair.

- The list is on the disk, so it survives a restart. A copy goes with each full backup, together with the number of the version that runs.
- A rebuilt computer installs nothing by itself. The holder chooses the version from that copy, and switches automatic releases on after the restore is finished.

Going back never loses orders. Going back **two** versions is allowed only if no database form was removed in between. The command checks this and refuses otherwise.

## Changes to the Hosting Itself

| Change | How |
|---|---|
| Staging's own settings | With the package, as soon as it reaches staging. This part has rights to staging's files and programs only |
| Shared settings: web server, limits, database, ports, timers | Staging and live share one computer, so these reach customers at once. They are applied **only together with a live release**, at 5:45 am and after both approvals. They are tried first on a computer rented for an hour, for about ₹1 |
| Amazon accounts | A holder runs the template by hand after both approvers have agreed. The template shows first what it will change |
| Security updates of the system, web server and PostgreSQL | By themselves at 4:00 am. A restart at 4:15 am if needed. The practice order then has to succeed |
| Security updates of Node.js | Part of our own package, so they come as a release. A check fails a pull request when the version in use has a published weakness, and the developers receive Node.js's security messages |
| Updates of PostgreSQL to a new main version | Planned as a release of its own, tried on staging |

**Who runs the setup script:** the installer, a small program on the computer with its own rights. It is the same one that fetches versions. Developers run the script by hand only for a new computer.

The setup script never opens a port and never makes a storage public. A check on each pull request looks for this. Each change to ports, rights or locks says in its pull request what it means for security.

## Secrets

- The checks need none. They make their own throwaway passwords.
- GitHub makes its signed proofs without a stored key.
- Live and staging secrets are placed on the computer by a holder, never by a release.
- A new version that needs a new secret says so in its release text. The computer refuses to install it while the secret is missing, and the old version keeps running.

## Before the First Pull Request With Code

A check on 31 December showed that `main` has no protection yet, and that only the product owner has access.

| What | Who |
|---|---|
| Give the three developers access to the repository | Product owner |
| Protect `main`: pull requests only, one approval by someone else, all checks, no exceptions for owners. **New changes after an approval need a new approval** | Product owner |
| Require a second proof of identity from everyone with access | Everyone, checked by the product owner |
| Set up both approval steps, without skipping, and the one for urgent repairs, switched off | Product owner, because only the owner of the repository can. The lead developer checks it |
| Switch on private weakness alerts and refusal of secrets | Product owner |
| Allow strangers' checks only after approval | Product owner |

**Backup of the repository:** each developer has a complete copy of the code. If GitHub is away, the app keeps running, and only releases wait.

## How It Is Proven

| Test | When | Expected |
|---|---|---|
| Try to join `main` without approval, and as the owner | Before the first code | Refused |
| Release with only one approval, outside opening hours | Before U1 is finished | Not installed |
| Give the computer a package or note without a proof, and an old note | Before U1 is finished | Refused, with a warning |
| Release a version that cannot save orders, on staging | Before U1 is finished | The previous one returns within 3 minutes |
| Then wait past the next release time, restart the computer, and wait again. The same for an urgent repair | Before U1 is finished | The faulty version is never installed again |
| Release a package that never ran on staging, or failed there | Before U1 is finished | Refused |
| As the owner, try to skip a release approval | Before the first release | Not possible |
| Add a change after a pull request was approved | Before the first code | A new approval is needed |
| Release, place an order, go back | Before U1 is finished | The order is still there |
| Upload a made-up key | Before the first code | Refused |
| A pull request from an account without access | Before the first code | No check starts by itself |
