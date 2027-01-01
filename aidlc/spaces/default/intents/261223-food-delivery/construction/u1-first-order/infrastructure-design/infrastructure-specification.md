# Where U1 Runs: First Order

This document chooses the real products and settings for the parts in `logical-components.md`. It follows `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md`, `components.md`, `functional-spec.md`, `contract-summary.md`, `tech-stack-decisions.md` and the answers in `infrastructure-design-questions.md` (Q numbers). Watching the app is in `monitoring-design.md`. Bringing out new versions is in `cicd-pipeline.md`.

**In short:** the app runs on one Amazon Lightsail computer in Mumbai. Backups, alerts and the web address are in a second Amazon account that shares nothing with the first. The expected cost is ₹845 to ₹860 a month with tax.

**Nothing has been bought or created.** The lead developer still has to agree to this page.

## Overview

```mermaid
flowchart TB
  V[Customers and staff]
  subgraph A[Account 1: the app]
    L[Lightsail computer in Mumbai]
    F[Door program]
  end
  subgraph B[Account 2: safety]
    S[(Backup storage in Mumbai)]
    R[(Security records in Mumbai)]
    C[Cleaning program and daily check in Mumbai]
    M[Minute check in Singapore]
    N[Web address settings]
    E[Warning emails]
  end
  G[GitHub, public repository]
  P[PagerDuty]
  D[Developers and product owner]
  V --> L
  N -.->|tells phones where the app is| V
  L -->|adds only| S
  L -->|adds only| R
  C --> S
  C --> R
  M -->|every minute| L
  M --> P
  L --> P
  L --> E
  P --> D
  E --> D
  L -->|fetches approved versions| G
  D -->|opens the door for 2 hours| F
  F --> L
```

**In words:** visitors reach the computer in the first account. It adds copies to storage in the second account, and can do nothing else there. A small program in Singapore asks for a practice order every minute, and tells PagerDuty when something is wrong. The computer fetches approved versions from GitHub by itself. Developers open a door for their own internet address before they can reach the computer.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute | One Amazon Lightsail computer, Linux, 1 GB of memory, 2 shared processors, 40 GB disk, in Mumbai | The only checked choice that fits ₹1,000 and keeps details in India. The price is fixed |
| How programs run | Directly under the operating system's own service manager (systemd), without containers | Containers would need memory that 1 GB does not have. systemd already gives each part its limits and restarts it |
| Operating system | Ubuntu, a version with long-term support. Caddy and PostgreSQL come from their makers' own sources, which are added to the nightly updates. Node.js is part of our package | Ubuntu alone would update only its own programs. See `cicd-pipeline.md` for Node.js |
| Networking, inward | Ports 80 and 443 are open to everyone, and nothing else. The port for developers (22) is closed, except through the door program | NFR8.9, NFR7.6 |
| Networking, inside | The app reaches the database only on the same computer. Staging has its own database, and no access to the live one | NFR8.9, NFR9.3 |
| Networking, outward | The computer may call GitHub, the backup storage, PagerDuty, the warning emails and the update servers | It starts every connection itself. Nobody outside gets a sign-in to it |
| Fixed internet address | One, attached to the computer. Included in the price while attached | The web address keeps working after a restart |
| Storage | Business information only in PostgreSQL on the computer's disk. Copies in Amazon S3 in Mumbai | One place for the truth, and one for safety |
| Environments | Live and staging on the same computer. Developers' own computers for building | The cost limit. Staging is off during opening hours once real customers use the app |
| Building it again | One setup script for the computer, and two templates (AWS CloudFormation), one for each account. All are in the repository, without secrets or addresses | The same script serves the first setup, the practice and a real restore. CloudFormation keeps its own notes, so no extra file with secrets has to be stored |
| Sizing | See "Sharing the Computer" | Measured in the load test |

### Alternatives Considered

| Alternative | Why not |
|---|---|
| A 2 GB computer, about ₹1,310 with tax for the computer alone | Breaks the limit. It is the first step if 1 GB is not enough |
| A managed program and database | About ₹1,420, and not in India |
| Small programs that run only on request, with a managed database | The database alone costs more than the limit |
| Backup storage at another company | Better protection if Amazon itself fails, but one more bill and contract. Worth another look when the budget grows |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Caddy, on the computer | Web server | TLS 1.2 and 1.3. Requests of at most 50 KB. Shows the plain "please call" page when the app does not answer | Gets and renews certificates by itself (NFR8.1) |
| PostgreSQL, on the computer | Database | Waits for the disk. 10 connections for the app. Change files of 1 MB, closed at least once a minute | Only reachable from the computer itself |
| Backup sender, on the computer | Backups | Locks each file with a public key, then sends it | Uses PostgreSQL's own copy tools, see "Backups" |
| Amazon S3, Mumbai, account 2 | Backup storage | Refuses any deletion for 8 days (Object Lock, compliance mode). Not public | Even the account's owner cannot delete earlier |
| Amazon S3, Mumbai, account 2 | Security records | The same, for 180 days | Starts with 8 days until the privacy adviser has answered |
| AWS Lambda, Mumbai, account 2 | Cleaning program | Every hour. Deletes copies whose time is over | See "Deleting on Time" |
| AWS Lambda, Mumbai, account 2 | Daily backup check | 6:30 am. Sees names, sizes and dates only | Moved here from the repository, see "Changes to Approved Designs" |
| AWS Lambda, Singapore, account 2 | Minute check | Every minute. Calls the practice order through the real web address | Outside Mumbai, so it also notices when Mumbai fails |
| Amazon Route 53, account 2 | DNS, the web address | A zone for the app's part of the restaurant's address. Phones ask again after 60 seconds | See "The Web Address" |
| PagerDuty, free plan | Alerts | Up to 5 people. All three developers at once, then the product owner after 15 minutes | See `monitoring-design.md` |
| Amazon SNS, both accounts | Warning emails | One list in each account, the three developers. The list in account 2 also passes Amazon's alarms to PagerDuty | Free up to 1,000 emails a month |
| Amazon Parameter Store, Singapore, account 2 | Memory of the minute check | Failures in a row, open alerts, opening hours, last backup report | Free |
| Amazon CloudTrail, account 2 | Record of who reads a backup | Reads of the backup storage only, written to the security records | A few reads a month cost nothing noticeable |
| AWS Lambda, account 1 | The door | Opens port 22 for one address, and closes it after 2 hours. Also watches the processor savings | See "Reaching the Computer" |
| GitHub | Code, checks and versions | Public repository (Q1). No access to either Amazon account | See `cicd-pipeline.md` |

No cache, message queue, search service, load balancer or content network is used. The expected load of 5 requests a second does not need them (`scalability-design.md`).

## Shared Infrastructure

U1 sets everything up. Later units use it and rent nothing of their own.

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| The computer, web server and app | U1 | All units | One program. Units add blocks, not computers |
| The database | U1 | All units | A block never reads another block's part (`components.md`) |
| Backups and restore | U1 | All units | Everything in the database is covered without extra work |
| Alerts and warnings | U1 | All units | Units report through the app's watcher only |
| Opening hours in the timers | U1, set by hand | U3 replaces them with the real hours | U3 must also give the minute check the hours |
| Disk space for dish photos | U2 | U4, U7 and others that show dishes | **Not covered by the database's backup.** U2 has to decide where photos live and how they are saved |

## The Two Accounts (Q2)

Both are in the product owner's name for now, and move to the business later.

| Rule | Why |
|---|---|
| Two **separate** accounts, not joined in an organisation. Each has a different email address, password and second proof, on two different devices | One stolen mailbox or phone must not open both |
| Neither email address is a work or shared address that others can reset | The mailbox can reset the password |
| The owner's own sign-in is used only for bills and for creating the holders' sign-ins | Fewer chances to lose it |
| Choose the **paid** plan when creating them | Amazon closes accounts on its free plan by itself when the plan ends |
| Each holder of the recovery set has their own sign-in in both, with a second proof | Either one can restore alone (NFR4.3) |
| The product owner does not get the key that opens backups | The owner can see that copies exist, but cannot read them |

**What remains:** the owner can close an account. Amazon then deletes its contents after 90 days, and the 8-day lock does not prevent this. If the bill is not paid, both accounts stop. The payment method therefore needs someone who notices reminders.

**Before real customers:** customers' details would be held in one person's private account. The product owner should ask the privacy adviser whether the move to the business has to happen before launch.

## Who Can Do What

| Who | Account 1 | Account 2 |
|---|---|---|
| The computer | Nothing | Add files to both storages, and send warnings. Cannot list, read, change or delete, or set a lock |
| Door program | Change the computer's open ports, read its measurements, send warnings. Amazon cannot limit this to one port, so the program does it: it always sets the full list, 80 and 443 plus at most one address for 22 | Nothing |
| Cleaning program | Nothing | List every **version** with its date, and delete versions. The lock refuses anything too early |
| Daily check | Nothing | List every version with name, size and date, and read until when it is locked. Never contents. Write its report to the minute check's memory |
| Minute check | Nothing | Read and write its own memory, report "finished" to Amazon, send alerts and warning emails |
| Developer who is not a holder | Open the door, see measurements | Nothing |
| Holders of the recovery set, normally | Also rent, stop and delete computers | Read backups, make a copy stay **longer**, change the web address |
| Holders, in the separate role "builder" | Run the template | Run the template. Asks for the second proof again, lasts 1 hour, and each use is announced by email |
| Product owner | Everything | Everything the lock allows. Backups stay unreadable |
| GitHub, and anyone on the internet | Nothing | Nothing |

- The computer has no stored sign-in for account 1. For account 2, it holds two narrow keys: one to add files, one to send warnings.
- Amazon does not record reads of files by itself. A record is set up for this (CloudTrail), and goes to the locked security records.
- **Risk:** someone who breaks into the computer could add useless files, or a second file with an old name. The first one stays. A restore therefore always takes the **oldest** version of each name, and chooses a moment before the break-in.

## Sharing the Computer

**Memory** has the limits of `scalability-design.md`, set in systemd. When memory runs out, staging is stopped first and the live database last.

**Processor.** This computer is shared with other customers of Amazon. It may use only 10% of each processor all the time. It saves up what it does not use, and can then work at full speed for a while.

| Question | Answer |
|---|---|
| Is it enough? | Probably. 5 requests a second, at about 15 milliseconds each, need about 8% of one processor. This is an estimate |
| What if the savings are used up? | The app becomes slow, and nothing in the older warnings would show why. A new warning watches the savings |
| How is it tested? | The load test runs a second time with the savings used up. NFR1.3 has to hold then too |
| Staging | At most a quarter of the processor. It uses the same savings, so long tests on staging are planned for after closing, not just before opening |

**Disk, 40 GB**

| Use | Limit | Expected in 3 years |
|---|---|---|
| System and programs, with two older versions | None | 7 GB |
| Live database | 20 GB | 1 GB |
| Changes and copies waiting to be sent | 5 GB, in a part of the disk of its own | Below 0.1 GB |
| Staging | 5 GB, in a part of its own | 5 GB |
| Emergency memory | 0.5 GB | 0.5 GB |
| Records | 1 GB | 0.5 GB |
| **Together** | | **About 14 GB, or 35%** |

Staging and waiting changes have fixed parts, so neither can fill the disk under the live database.

## Backups

**The tool.** PostgreSQL's own copy tools, a locking program (`age`) and a small sender written by the team.

| Alternative | Why not |
|---|---|
| pgBackRest | The best known. It needs to read and delete in the storage, and the computer must not. Its future was also in doubt during 2026 |
| WAL-G | Closer, but whether it works with the right to add only could not be confirmed |

The price of our own sender is that the team has to test it well. The tests are in `reliability-design.md`.

**How it works**

1. PostgreSQL closes a change file at least once a minute, and hands it over.
2. The file is compressed and locked with a **public** key, and saved in the waiting part of the disk. Only then does PostgreSQL forget it. The key that opens it is only in the recovery set.
3. The sender sends waiting files in order, and deletes each one when Amazon confirms its check value.
4. At 5:15 am, the full copy is made on the disk, locked and sent as one file. A small "finished" note follows last.

**How long until 5 GB is full?** Change files are made 1 MB large instead of the usual 16. The app writes less than 1 MB in most minutes. Even if nothing could be compressed, one file a minute is about 1.4 GB a day, so 5 GB lasts **about 3½ days**. The limit is 24 hours. The load test measures the real size. The alert at 1 GB comes after 17 hours at the earliest.

### Deleting on Time

Amazon's own cleaning rules run about once a day, may be late, and leave locked older versions alone. That is too loose for the promise of 99 days. So a small program looks every hour and deletes what is older than 8 days.

- **It deletes versions, not names.** Locked storage keeps every version of a file. An ordinary deletion only hides the file, and the customers' details would stay for ever. The program lists all versions, deletes each one that is overdue, and then the leftover markers.

- It cannot delete too early, because the lock refuses.
- If a holder made a copy stay longer, the lock refuses too, and the program carries on with the others.
- The daily check also lists all versions, hidden ones too, and warns about any that is more than 12 hours overdue. A copy counts as kept on purpose if its lock ends later than 8 days after it was made.
- **Security records have their own rule.** They are deleted when their own lock ends, never after 8 days like backups. Until the privacy adviser has answered, both the lock and the rule are 8 days, and the storage holds test records only. Before real customers, both are set to the agreed time in one step.
- Half-finished uploads are removed by Amazon's own rule after 1 day.

## The Web Address (Q3)

Customers use a part of the restaurant's address, such as `order.` in front of it.

| Point | Decision |
|---|---|
| What the restaurant's side does | One setting, once: it hands this part of the address over to our zone (four "NS" lines). We send the exact text |
| Why not point it straight at the computer | Then only that person could change it, and a restore at night would wait for them |
| Change speed | Phones ask again after 60 seconds, so a change arrives within 5 minutes |
| Why in account 2 | If account 1 is lost, the address can still be pointed to a new computer |
| Certificates | Our zone names the one company that may issue them |
| Staging and practice | `staging.` and `practice.` in front of the same part. Staging also asks for a shared password |

**The restaurant's website becomes a neighbour.** Browsers treat both as one site. If the website were broken into, it could try to act for people who use the app. Two measures close this: every changing request must come from the app's exact address (already in `security-design.md`), and all cookies use a name that browsers accept only from that exact address (`__Host-`). U1 tests both from a neighbouring address.

**If the restaurant's provider cannot hand over a part,** a new address is needed (Q3, option B). It adds ₹70 to ₹100 a month, and the total stays below ₹1,000. This should be asked before staging is set up.

## Reaching the Computer

1. A developer signs in to account 1 with their own name and a second proof, and asks the door program to open.
2. It opens port 22 for that developer's internet address only.
3. The developer connects with their own key and their own account on the computer. Passwords and shared accounts are not accepted.
4. The door closes 2 hours later. The program looks every 15 minutes, so 2 hours 15 minutes at the latest.

Amazon records the opening for 90 days. The visit itself is recorded on the computer and copied to the locked records each hour. Lightsail's own shortcut from the browser is switched off, because it uses a shared key.

Lightsail has two separate lists of open ports, for older and for newer internet addresses (IPv4 and IPv6), and a new computer starts with port 22 open. The setup closes it in both, and the door program always sets both. A test from outside tries both, and is repeated at every restore practice.

If the door program fails, developers get a warning.

**Also considered:** a private network service such as Tailscale is comfortable, but adds another company and a program on the computer. An always open port would be simpler, and break NFR8.9.

## Secrets

| Secret | On the computer | Recovery set | Other |
|---|---|---|---|
| Key for details, search key, database passwords | Yes | Yes | |
| Key that adds backup files, and key that sends warnings | Yes | Yes | |
| Access to PagerDuty | Yes | Yes | Also in the minute check |
| Public key that locks backups | Yes | Yes | Not a secret |
| Key that **opens** backups | No | Yes | |
| Holders' sign-ins, with the right to read a backup and to keep it longer | No | Yes | |
| The daily check's right to see names, sizes and dates | No | No | Given by Amazon to the program itself. There is no key to lose |
| Staging's own secrets | Staging's file only | No | Different from the live ones |

**Because the repository is public (Q1),** none of these ever go into it. The same holds for internet addresses, account numbers, phone numbers and customers' details. Checks look for them before a change can join (`cicd-pipeline.md`). Protection never depends on the design being unknown.

## What It Costs (NFR13.1)

Amazon's own price list for Mumbai, read on 31 December 2026, at ₹92.4 to the dollar.

| Item | Dollars a month | Rupees |
|---|---|---|
| Computer, 1 GB, with its address and 1 TB of traffic | 7.00 | 646 |
| Web address zone | 0.50 | 46 |
| Backup storage: about 45,000 uploads and 1 to 6 GB | 0.25 to 0.40 | 23 to 37 |
| Minute check, cleaning, daily check, door, emails | 0, within the free amounts | 0 |
| PagerDuty and GitHub | 0 | 0 |
| **Before tax** | **7.75 to 7.90** | **716 to 729** |
| **With 18% tax** | | **845 to 860** |

- The confirmed summary said about ₹800 to ₹850. The exact sum is slightly higher.
- A restore practice costs less than ₹5 each time.
- The limit of ₹1,000 would be reached at about ₹107 to the dollar.

**Upper limits (NFR13.3)**

| What could grow | Limit |
|---|---|
| Computer | Fixed price. It never grows by itself |
| Traffic above 1 TB | Charged at $0.13 for each GB. Normal use is below 1% of it. The computer warns at 50%, and at 90% the web server shows only the plain page until someone decides |
| Backup storage | If account 2 heads above $5, Amazon takes away the computer's right to add files. The "backups have stopped" alert follows. Amazon's figures can be some hours late |
| Small programs | Run by a timer only. Nobody outside can start them |

## Bringing the App Back

The steps and times are in `reliability-design.md`. With these products:

| Step there | How |
|---|---|
| 1. Rent a computer | A holder signs in to account 1, or to any new account if that one is lost, and runs the template and setup script |
| 2. Secrets | From the holder's password manager |
| 3. Restore | The holder's sign-in to account 2 reads the copies for this one visit. No reading key is left on the computer |
| 4 to 8. Check | See the next paragraph |
| 9. Web address | One change in account 2, then the certificate comes by itself |

**Temporary staff for the check.** A command on the computer creates one administrator and one rider for steps 4 and 8, with passwords shown once. A second command removes them and their sign-ins. The app refuses to open for visitors while they exist.

## Open Points of the NFR Design, Now Settled

The review of the NFR Design left six points. Code Generation builds them as written here.

| Point | Settled as |
|---|---|
| R-15 "Fresh pages" could look better than it is | A page reports the time between its last two **received** answers. The limit is **12 seconds**, which leaves 2 for the earlier answer's journey and 1 to show it. The target stays 95%, and the warning comes at 3%. In addition, the test on staging before each release measures 40 real changes against 15 seconds |
| R-16 The time in each answer makes every fingerprint different | The time (`asOf`) is left out of the fingerprint. "Nothing new" carries the time beside it, and the page uses it for "Last updated at" |
| R-17 A repeat could give up too early | A repeat with the same key waits until its own finishing time, not 2 seconds. If it still gets no answer, it counts as the same fault as the first, not as a second one |
| R-18 Who notices a missing backup report | The minute check. It warns at 7:30 am without a report, and alerts when the newest full backup is over 48 hours old. If the minute check itself stops, Amazon raises an alert. The developer page shows what the sender last got confirmed |
| R-19 Repeated crashes could go unnoticed | At the fifth start in 10 minutes, the service manager itself sends the alert, without the app |
| R-20 A holder has no staff sign-in | Temporary staff, see above |

## Changes to Approved Designs

The earlier documents stay as approved. **Where they differ, this table counts.**

| Subject | Approved | Now | Why |
|---|---|---|---|
| Daily backup check | Runs with the code repository | Runs in account 2 | GitHub then needs no access at all |
| Deleting old copies | The storage's own rule. No program of ours | An hourly program of ours. The lock still prevents early deletion | Amazon's rule is too slow |
| "Fresh pages" | At most 14 seconds since the last answer | At most 12 seconds between two received answers | R-15 |
| Urgent repairs (Q4) | Both approvers | One approver during opening hours, **only after the lead developer has agreed in writing** | Night in Melbourne |

## Needed Before Staging Is Set Up

| What | Who |
|---|---|
| Written agreement to this design and to Q4 | Lead developer |
| Create both accounts, and add a payment method | Product owner |
| Confirm that the restaurant's address can be handed over in part | Product owner, with whoever manages it |
| Accept the recovery set | Lead developer, and senior developer in Pune |
| Try PagerDuty's free plan: four phones, India and Australia, and read its terms for business use | Lead developer |
| Give the developers access to the repository, and switch on its protection | Product owner, see `cicd-pipeline.md` |

## Not Confirmed

- That Lightsail's processor savings are enough. The load test shows it.
- That PagerDuty's free plan does everything in `monitoring-design.md`. Its pages list 5 people, one on-call plan, 100 calls and messages a month, and both countries.
- That the free amounts of Amazon's small programs last. Without them, they would cost a few rupees a month.
- How the product owner's Amazon bill shows the tax.

**Sources:** Amazon's price lists for Lightsail and S3 in Mumbai (dated 7 and 14 December 2026), and the pages of [Lightsail](https://aws.amazon.com/lightsail/pricing/), [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html), [Route 53](https://aws.amazon.com/route53/pricing/), [Amazon's tax help for India](https://aws.amazon.com/tax-help/india/), [PagerDuty](https://www.pagerduty.com/pricing/incident-management/) and [its list of countries](https://support.pagerduty.com/main/docs/supported-countries), read on 31 December 2026.
