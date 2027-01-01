# The Parts and How They Fail: U1 First Order

This document lists the parts that the app needs around its own blocks, and what each failure affects. Infrastructure Design uses it to choose real products. It follows `functional-spec.md`, `contract-summary.md`, `tech-stack-decisions.md`, the requirement documents (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`), and the answers in `nfr-design-questions.md` (Q numbers).

## Overview

```mermaid
flowchart TB
  C[Customers and staff on phones and computers]
  subgraph PC[One rented computer in Mumbai]
    W[Web server]
    subgraph LIVE[Live]
      A[App]
      D[(Database)]
      B[Backup sender]
    end
    subgraph ST[Staging, off during opening hours]
      SA[App]
      SD[(Database)]
    end
  end
  K[Backup place in India, separate account]
  O[Outside check and alerts]
  P[Developers and product owner]
  R[Recovery set, held by two developers]
  G[Code repository and automatic checks]
  C --> W
  W --> A
  A --> D
  D --> B
  B -->|adds copies only| K
  O -->|every minute| W
  A -->|alerts and warnings| O
  O --> P
  G -->|daily look at names, sizes and dates| K
  G -->|report of a good backup| O
  G -->|approved versions| PC
  W -.-> SA
  SA --> SD
  R -.->|only for a restore| PC
  K -.->|only for a restore| PC
```

**In words:** people reach the web server, which passes requests to the live app. The app uses its own database. A backup sender adds copies to a separate place in India. An outside service checks the app every minute and alerts people. Once a day, an automatic check that runs with the code repository looks whether today's full backup has arrived. Staging sits on the same computer with its own app and database. Two developers hold what is needed to rebuild everything.

## The Parts

| Part | What it does | Limits and settings | Targets |
|---|---|---|---|
| **Web server** | Encrypts connections, sends page files, passes requests on, and shows the plain "please call" page when the app does not answer | 60 MB. Requests of at most 50 KB | NFR1.1, NFR8.1, NFR8.7 |
| **App** | The seven blocks of `components.md`, in one program | 350 MB, 10 database connections, 8 seconds for each request | NFR1.3, NFR1.4, NFR3.1 |
| **Database** | PostgreSQL. The only place where business information is kept | 250 MB. Waits for the disk before confirming | NFR5.1, NFR3.2 |
| **Backup sender** | Sends changes every minute and a full copy every day | 80 MB. May add copies only | NFR5.2, NFR5.3 |
| **Backup place** | Keeps encrypted copies for 8 days, and security records for 180 days | Nobody can delete earlier. A holder can keep a copy longer | NFR5.4, NFR9.2 |
| **Daily backup check** | Looks from outside for today's full backup, and reports to the alert service | Sees names, sizes and dates only | NFR5.3 |
| **Outside check and alerts** | Asks for a practice order every minute, and rings phones | Every minute, 3 failures | NFR6.1 to NFR6.4 |
| **Secrets file** | Keys and passwords the app needs | Read by the app's account only | NFR8.2, NFR8.4 |
| **Recovery set** | Copies of the keys, access to backups, own sign-ins for the hosting company, web address and repository, and the written steps | Two holders (Q1) | NFR4.3, NFR5.4 |
| **Staging** | A complete second copy with made-up details | 260 MB, a quarter of the processor, 5 GB of disk. Off during opening hours (Q3) | NFR4.6, NFR9.3 |
| **Code repository and automatic checks** | Tests every pull request, and prepares versions | All checks must pass | NFR12 |

### Shared Pieces Inside the App

Every block uses these. U1 builds them once, and later units do not build their own.

| Piece | What it does | Described in |
|---|---|---|
| Request list | Names every request and who may use it | `security-design.md` |
| Request limits | Counts requests for each device and address | `security-design.md` |
| Saved change | Runs one change completely or not at all, with the time limit and one repeat | `reliability-design.md` |
| Locker | Encrypts and opens details, and makes scrambled copies | `security-design.md` |
| Refresh answers | Makes each answer from one reading, and compares its fingerprint | `performance-design.md` |
| One at a time | Locks the checkout key or the order, then looks for an earlier answer | `reliability-design.md` |
| Practice order | Tries out ordering, then undoes it | `observability-design.md` |
| Record writer | Writes only the listed fields | `observability-design.md` |
| Watcher | Looks for reasons to warn, every minute | `observability-design.md` |
| Daily jobs | Tidy-up at 5:05 am. U6 adds the removal of details, with the rewriting that U1 builds | `scalability-design.md`, `security-design.md` |

The rules between blocks stay as they are. A block still never reads another block's part of the database (`components.md`).

## What Fails Together

| Group | What is in it | If it fails | Back within |
|---|---|---|---|
| **1. The app** | App and web server | No ordering. Nothing is lost | 5 seconds by itself, or 1 hour by hand |
| **2. The database** | Database and its disk | No ordering. Nothing confirmed is lost unless the disk is destroyed | 2 minutes by itself, or 1 hour by hand |
| **3. The computer** | Groups 1 and 2, and staging | No ordering. At most 5 minutes are lost | 4 hours |
| **4. The backup place** | Copies of the last 8 days | Ordering goes on, without a safety net | Alert after 5 minutes for changes, and a warning the same morning for full backups |
| **5. The alert service** | Check and alerts | Ordering goes on, but nobody is told about faults | Noticed at the monthly practice |
| **6. The recovery set** | Two separate copies | One holder missing: no effect. Both missing: backups cannot be opened | Before it is needed, by naming a new holder |

**Groups 3, 4 and 6 must never share an account, a password or a person's single device.** Otherwise one accident or one thief could take the app, its backups and the keys together.

**Accepted:** groups 1 to 3 sit on one computer. A second one would cost more than the ₹1,000 allows. The price is up to 4 hours of phone orders, which would also miss that month's 99.5% (NFR4.1).

## Small Additions to the Contracts

These need no change to what other units were promised.

| Addition | Why |
|---|---|
| One new address for the outside check. It answers yes or no, and the app's version | NFR6.1 |
| Every answer that a page refreshes carries a fingerprint. A page may send the one it has, and get "nothing new". It also sends the seconds since its last good answer | NFR2.1 |
| Any request can be answered with "too many requests, wait" and a number of seconds | NFR8.7 |
| A fault carries a reference of 8 characters | NFR6.9 |

## One Small Addition to What the App Remembers

| Record | Owner | Holds |
|---|---|---|
| KnownDevice | Staff | Scrambled device number, staff number, end date. See "Which Device Is Trying?" in `security-design.md` |

## Approved Targets That This Design Changes

The product owner decided the first two in `nfr-design-questions.md`, and confirmed the others in its summary. The requirement documents stay as approved. **Where they differ, this table counts.**

| Target | Approved | Now | Why |
|---|---|---|---|
| NFR9.2: details gone from every backup | Within 97 days | **Within 99 days** | Q2, finding R-04 |
| NFR13.2: cost warning | ₹800 | **₹950** | Q4. The normal bill is above ₹800 |
| NFR4.6: staging | Always running, with limits | **Off during opening hours** once real customers use the app | Q3 |
| NFR3.4: at most 80% of the memory | Measured with staging running | **Measured with staging off** | Q3. Both together need about 90% |
| NFR4.1, NFR6.1: what counts as working | The outside check reads and writes | **A practice order**, and real failures count too | Finding R-01 |
| NFR5.4: keys kept elsewhere | The backup key | **All keys and secrets needed to start the app** | Finding R-02 |
| NFR6.5: warnings | At the target | **Before the target** | Finding R-07 |
| NFR6.8: records kept 30 days | All records | Sign-in and visit records **180 days** | Finding R-05 |

## For Infrastructure Design to Settle

1. The provider and the price of the computer in Mumbai, with tax, before anything is bought.
2. A place for backups in India that can refuse early deletion, delete within hours after 8 days, keep a chosen copy longer, give the computer the right to add only, and give the daily check the right to see names, sizes and dates only.
   Also: how fast waiting changes fill the disk. 5 GB must last at least 24 hours.
3. An alert service that meets the list in `observability-design.md`.
4. The closed route for developers, with a second proof of identity.
5. How versions reach the computer without giving the repository full access to it.
6. A web address whose change reaches phones within 5 minutes.

## For People to Settle

| Question | Who | Needed by |
|---|---|---|
| Do they agree to hold the recovery set? | Lead developer, and the senior developer in Pune | Before staging holds anything that matters |
| Who may approve an urgent repair while Melbourne sleeps? | Both approvers | Before launch |
| Who stands in for the developer in Pune? | Lead developer | Before launch |
| Are 180 days for security records right, and what must be reported to whom? | Privacy adviser, not yet named | Before real customers |
| Who looks after the computer each month? | Lead developer | Before staging is set up |
