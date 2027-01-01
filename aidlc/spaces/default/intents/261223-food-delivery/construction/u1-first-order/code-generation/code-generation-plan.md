# Build Plan: U1 First Order

## Summary

- Builds: the first working version, where one made-up order goes from a customer's phone to "Delivered and paid", plus the files that will later set up the hosting
- Touches: one new folder, `food-delivery-app/`. No existing file in the project changes
- Tests: about 255 automated tests (about 225 of the program, its rules, pages and hosting files, and 30 in real browsers), written straight after each part
- Adds: 1 stored item no requirement asks for, `applied_migration`; see Assumptions

## What You Would Be Approving

| Point | Plan |
|---|---|
| What you can do at the end | Start the app on this computer with one command, and take an order from start to finish in three browser windows |
| What is not done at the end | Nothing is online. No account is created and nothing is bought. The hosting files are written and checked, but not used |
| Downloads | Free outside software from the public npm registry, a real PostgreSQL for tests, and three test browsers (roughly 1 GB together). They stay on this computer |
| Customers' details | Made-up ones only. Every page says "Test version. Do not enter real details" |
| Changes to approved designs | See "Changes to the Hosting Design". The one to look at is how urgent repairs are built |
| Joining `main` | Nothing is committed without your word. The work is arranged so that it can go up as 9 pull requests, one for each part below |

The lead developer has not yet agreed to the tools or the hosting. If they want something else, parts A to G would change most for another language, and only part H for another hosting company.

## Tools

These settle what `tech-stack-decisions.md` left to this plan. Exact versions are fixed in the lock file.

| Need | Choice | Why |
|---|---|---|
| Program | Node.js 26, TypeScript 6.0 | Node 26 is on this computer and has long-term support. TypeScript 7 is newer, but the style checker does not support it yet |
| Requests | Fastify 5, with its cookie and file parts | Small, well known, free |
| Checking input | Zod 4, in its small form on the pages | One description for the page and the program |
| Database | PostgreSQL 18, with the `pg` package and hand-written instructions | Locks and "all or nothing" are the heart of U1, and stay visible this way |
| Passwords | Argon2id, built into Node | No outside package |
| Pages | React 19, built with Vite 8. Our own small set of parts in the Material 3 look | A ready-made parts library would use up most of the 200 KB goal |
| Backups | `age-encryption` for locking and `aws4fetch` for sending | Both small. No other program has to be installed for them |
| Tests | Vitest 5, Testing Library, Playwright with axe, and `embedded-postgres` | The last one runs a real PostgreSQL 18 without installing it. Its own version number says "beta", but the PostgreSQL inside is a finished release. It is used for tests and trying out only |
| Style | Prettier, ESLint with typescript-eslint and the accessibility rules | The team's practice |

All have licences that allow free business use. A test checks this for every package.

## Layout of the Folder

```text
food-delivery-app/
  shared/        words, shapes and refusal codes used by pages and program (C1)
  server/
    platform/    settings, database, saved change, locker, request list, limits, records, watcher
    blocks/      menu, restaurant-settings, ordering, delivery, staff
    http/        requests for customers and staff
    commands/    first staff, temporary staff, database changes, monthly figures
  web/
    parts/       look, fields, buttons, refresh, notices
    customer/    customer pages, a download of their own
    staff/       staff pages, a download of their own
  database/      numbered database changes
  hosting/       computer setup, installer, backups, small programs, two Amazon templates
  tests/u1-first-order/
  docs/          written steps for people
```

The seven blocks of `components.md` stay apart: five in `server/blocks`, and CustomerWebsite and StaffWebsite in `web`. A style rule fails when one block reaches into another, except through its public file.

## Steps

Each part is built first, then its tests are written and run straight away (the team's practice).

### Part A. Ground

- [x] **Step 1. Create the folder and its settings.** Package list with fixed versions, TypeScript, Prettier, ESLint with the block rule, build commands for program and pages, and an example settings file without secrets. *For: NFR12.4*
- [x] **Step 2. Make tests runnable.** Vitest, coverage with the 80% floor, a helper that starts a throwaway PostgreSQL 18, a clock that tests can set, and one test that proves the exact command works. *For: NFR12.1*

### Part B. Stored information

- [x] **Step 3. Database changes and their runner.** Creates the tables listed under "What Is Stored", with their rules, indexes and the four made-up dishes. The runner records what was applied, and stops if an old change was edited. Each change that removes an old form must name the change that has to be live first (R-16). *For: `entities.md`, BR2.1, BR2.2, BR3.2, NFR4.5*
- [x] **Step 4. Test them.** 8 tests, such as: an order needs a line, one current rider for each order, one hold for each order, a reason exactly when "not delivered", a removal that does not name its earlier change is refused.

### Part C. Shared pieces inside the program

- [x] **Step 5. Shared words and shapes.** Order steps, history kinds, refusal codes with messages, every request and answer in "What the Shared Answers Contain", times in India, money, and the business day (C9). *For: C1, C7, C9, C11, C12, BR2.5, BR2.8*
- [x] **Step 6. Settings and secrets, locker, and database access.** The program refuses to start without its secrets or with unsafe disk settings. Locking with AES-256-GCM, tied to order and field, and named keys that can be replaced. Saved change with 8 seconds, one repeat, and 3 of 10 connections kept for orders and staff actions. *For: BR5.1, BR3.9, NFR1.4, NFR3.3, NFR8.2, NFR8.4*
- [x] **Step 7. Records, faults and limits.** A record writer that accepts only the listed fields, 8-character references, sign-in records, request limits by device and address, and the list of requests with who may use each. *For: BR5.2, NFR6.6 to NFR6.9, NFR7.1, NFR8.7*
- [x] **Step 8. Test part C.** About 34 tests, 5 to 8 for each piece. They include times around 5 am, a changed stored value that does not open, a replaced key, and a made-up detail that must not appear in any record.

### Part D. The five blocks

- [x] **Step 9. Staff.** `whoIsAsking`, `mayDo`, `endSignIns`, `holdRider`, `releaseRider`, `holdsOf`, `listRiders`, sign in and out, known devices, and both limits. **Counts a try before checking the password** (BR1.4, first open Functional Design point). At most 2 password checks at once. *For: US5.6, BR1.1 to BR1.8, BR1.11, C3, C4*
- [x] **Step 10. Menu and RestaurantSettings.** `currentDishes`, the fixed menu, name and phone number, and the business day. *For: BR2.4, BR2.8, C7, C9*
- [x] **Step 11. Ordering, placing.** `placeOrder` in the order of `reliability-design.md`, `addOrderCheck`, order numbers from a counter, keys, and reading an order by viewing key. *For: US1.8, BR2.1 to BR2.7, C5*
- [x] **Step 12. Ordering, moving.** `moveOrder` with every move, `correctEarlierResult`, `setMark`, `readOrder`, `listOrders`, `findReceipt`, `removeDetails` with the rewriting of the table, history and receipts. *For: BR3.1 to BR3.4, BR3.8, BR3.10 to BR3.15, BR1.10, NFR9.1, C2*
- [x] **Step 13. Delivery.** `assignRider`, `pickUp`, `deliver`, the rider's list, and what a rider sees after losing or finishing an order. Each action saves Ordering, Delivery and Staff together. *For: US3.4, US4.1 to US4.3, BR1.9, BR3.5 to BR3.7, BR3.9, BR4.7 to BR4.10*
- [x] **Step 14. Test the blocks.** About 62 tests against the real database, 5 to 8 for each block operation group. They include every allowed and refused move, FD1 to FD5, FD7, FD8, FD11, UC4 and MC6. **FD2 sets up the ended delivery record itself**, because U7 builds the actions that end one (third open Functional Design point). The same order sent 10 times at once gives one order.

### Part E. Requests

- [x] **Step 15. Requests for customers and staff.** Every U1 request in C11 and C12, `GET /api/staff/me`, page version, `__Host-` cookies, own-address check, protective headers, 50 KB limit, and fingerprints that leave out the time (`asOf`). A repeat waits until its own finishing time (R-17 of NFR Design). *For: BR1.1, BR1.8, BR2.9, BR4.13, NFR2.1, NFR7.1, NFR7.2, NFR8.5, NFR8.6*
- [x] **Step 16. Test the requests.** About 30 tests. Access for all eight kinds of person is made from the request list. Others cover a neighbouring website, unknown fields, too many requests, a slow database, FD6 and FD9.

### Part F. Pages

- [x] **Step 17. The look and shared parts.** Colours, text sizes and spacing from `design-system-mapping.md`, buttons, fields, pop-up, blue focus outline, "Skip to content", the four notices, the refresh every 8 seconds, and named places for later units. *For: BR4.4, BR4.6, BR4.12, BR4.13, BR4.15, C6, NFR10*
- [x] **Step 18. Customer pages.** Welcome, Menu and order form, Order status. The waiting order and its key stay on the phone until there is a clear answer. *For: US1.8, US2.1, BR2.9, BR4.1 to BR4.5*
- [x] **Step 19. Staff pages.** Sign-in, Orders, Order details, My deliveries, Delivery details with the cash pop-up. *For: US3.4, US4.1 to US4.3, US5.6, BR4.7 to BR4.11, BR4.14*
  Order status, Order details and Delivery details say **"We could not load this. Try again"** when loading fails, which is different from "We cannot show this order" (second open Functional Design point).
- [x] **Step 20. Test the pages.** About 32 tests: each form state, each answer in the BR2.9 table, an old answer arriving late, typed text kept during a refresh, times and money.

### Part G. Running and watching

- [x] **Step 21. Starting, stopping and daily jobs.** Tidy-up at 5:05 am or at the next start, clean stopping within 10 seconds, commands for the first staff and for temporary staff, and the "closed to visitors" switch. *For: BR1.11, NFR4.4, NFR5.6*
- [x] **Step 22. Practice order, watcher and figures.** The practice order that is undone, the count of real faults (a repeat with the same key counts once), warnings, alerts, the developers' page, and the monthly figures (R-21). *For: NFR6.1 to NFR6.5, NFR4.1*
- [x] **Step 23. Test part G.** About 18 tests, such as: 60 practice orders use no order number, a refusal is not a fault, two faults raise one alert, a failed alert makes the practice order answer "no".
- [x] **Step 24. The whole order in real browsers.** Playwright over an encrypted local connection, in three engines: the one behind Chrome and Edge, the one behind Safari, and Firefox's. One order from "Place order" to "Delivered and paid" (NFR12.3), 45 seconds without a connection, a dropped connection while confirming cash (AC4.3.2), 320 pixels wide, keyboard only, the accessibility check on every page and state, and page weight. About 30 tests.
- [x] **Step 25. Stopping without warning.** Stops the program and the database at random moments while orders are placed: 10 times in the normal run, 100 times on request. No confirmed order may be missing. 2 tests. *For: AC1.8.4, NFR5.1*

### Part H. Files for the hosting

Written and checked only. Environment Provisioning uses them later, after its own approval.

- [x] **Step 26. The computer.** Setup script, limits and order of starting for each part, web server with the "please call" page, PostgreSQL settings, nightly updates, staging's hours. Settings for staging and shared settings are kept apart. *For: NFR3.4, NFR4.4, NFR4.6, NFR8.1, NFR8.8, NFR8.9*
- [x] **Step 27. Backups and restore.** Sender with the right to add only, full copy at 5:15 am, 5 GB rule, and restore commands. *For: NFR5.2 to NFR5.6*
- [x] **Step 28. Installer.** Fetches versions, checks proofs, approvals and staging passes, installs, checks the practice order, and goes back. Built with the rules in "Changes to the Hosting Design". *For: NFR4.5, R-14 to R-19*
- [x] **Step 29. Two Amazon templates and four small programs.** Account 1: computer and door. Account 2: storages, cleaning, daily check, minute check, web address, warnings, alarms and cost limits. *For: NFR5.4, NFR6.1, NFR7.6, NFR9.2, NFR13.2, NFR13.3, R-05, R-19, R-21*
- [x] **Step 30. Test part H.** About 38 tests. The installer and the small programs are tested with stand-ins for GitHub, Amazon and PagerDuty. The templates are read by tests that fail on an open port, public storage, a missing lock or a right that is too wide.

### Part I. Finish

- [x] **Step 31. Commands to try it out.** One command starts the database, program and pages on this computer, with made-up staff whose passwords are shown once. *For: the Bolt 1 demo*
- [x] **Step 32. Written steps and tracing.** Set up the first staff, reset a password, restore, urgent repair, going back, and the checks people must do by hand. Then the full run of all tests, and the table that links each requirement to its code. *For: BR1.11, NFR12.1*

## What Is Stored

Every table and what asks for it. Fields are those of `entities.md`, unless named here. Keys, indexes and times that a field needs come with it.

| Table | Owner | Asked for by | Beyond `entities.md` |
|---|---|---|---|
| `dish_group`, `dish` | Menu | Dish, DishGroup | None |
| `restaurant_profile` | RestaurantSettings | RestaurantProfile | None |
| `orders` | Ordering | Order | The checkout key as a scrambled copy and the viewing key encrypted (`security-design.md`). `cancellationReason` is not here, see below |
| `order_line` | Ordering | OrderLine | None |
| `customer_details` | Ordering | CustomerDetails | `mobile_number_search`, the scrambled copy, and `cancellation_reason`, moved here (`security-design.md`) |
| `order_event` | Ordering | OrderEvent | None |
| `change_receipt` | Ordering | ChangeReceipt | None |
| `order_number_counter` | Ordering | "Many Orders at the Same Moment" in `scalability-design.md` | One row, `last_number` |
| `delivery_assignment` | Delivery | DeliveryAssignment | None |
| `staff_member` | Staff | StaffMember | `is_temporary`, for the restore check ("Temporary staff" in `infrastructure-specification.md`) |
| `sign_in`, `sign_in_limit`, `rider_hold` | Staff | SignIn, SignInLimit, RiderHold | None |
| `known_device` | Staff | KnownDevice in `security-design.md` | `device_copy`, `staff_id`, `ends_at` |
| `practice_order_mark` | Platform | Step 5 of the practice order in `observability-design.md` | One row, `last_at` |
| `daily_job_run` | Platform | "If the app was off at that time, it runs at the next start" in `scalability-design.md` | `job`, `business_day`, `finished_at` |
| `applied_migration` | Platform | Nothing upstream, see Assumptions | `number`, `file_check`, `applied_at` |

On the customer's phone: PendingCheckout and RememberedOrder.

## Changes to the Hosting Design

You approved Infrastructure Design with nine points open. This is how they are built. **Where this table and those documents differ, this table counts.**

| Point | Built as | Where |
|---|---|---|
| R-05 A lost PagerDuty access goes unnoticed | The minute check remembers a failed send or access test. It tries again every minute, and does not report "finished" until one succeeds. Amazon's alarm follows within about 10 minutes | Step 29 |
| **R-14 An urgent repair brings along everything on `main`** | It is built from **the live version plus only the repair**, on a protected `urgent` branch with the same checks and approval. The installer refuses an urgent version that changes the database or shared settings. The repair also goes to `main`, and a later normal version without it is refused | Step 28. The branch and its build come in Deployment Pipeline |
| R-15 A withdrawn version can return | Going back blocks **every** version number that exists at that moment and is newer than the one returned to. If GitHub cannot be asked, automatic releases stay off until it can | Step 28 |
| R-16 Going back can fail after skipped versions | Each version carries the list of its database changes. If one removes an old form before the version that stopped using it has been live, the installer refuses, and names the version that must go first | Steps 3 and 28 |
| R-17 Who records a staging pass | The developer's check records it through the door, with their own account, by a command that belongs to the installer. Neither app can write it, and no web address for it exists | Step 28 |
| R-18 A rebuilt computer forgets blocked versions | A copy of the installer's memory is sent whenever it changes. The restore loads it before releases can be switched on. Versions, notes and proofs are kept as public GitHub release files, which need no sign-in, and are not deleted | Steps 27 and 28 |
| R-19 Which opening hours count | One file on the computer, for the app and the installer. **Without valid hours, both approvals are needed.** Holders get the right to set the minute check's hours, and only those | Steps 28 and 29 |
| R-20 Second approval for release files | The rule is added to the list "Before the First Pull Request With Code", with its test. The file itself needs the developers' GitHub names, so CI Pipeline creates it | Step 32 |
| R-21 Outages missing from the monthly figure | The minute check keeps the failed minutes and emails them. The monthly command joins them with the app's own, and counts no minute twice. Until then, the developers' page says "seen from inside only" | Steps 22 and 29 |

The six points R-15 to R-20 of the **NFR Design** review are built as settled in `infrastructure-specification.md`: steps 15, 17, 21, 22, 26 and 29.

## What This Plan Leaves Out

| Left out | Where it is done |
|---|---|
| The files that make GitHub run the checks | CI Pipeline |
| The GitHub steps for building, approving and releasing | Deployment Pipeline |
| Creating accounts, renting the computer, setting it up | Environment Provisioning |
| Buttons for cancelling, changing the rider and "Not delivered" | U7. The rules behind them are built here |

**Tests that cannot run on this computer.** They need a rented computer, real accounts or real phones, and will be listed as not run: the full backup and restore, the release and going back on a real computer, the load test, 40 visits at slow 4G speed, the setup script on Ubuntu, real phone calls from PagerDuty, a screen reader, and a real Android phone and iPhone. Several of them are needed before U1 counts as finished.

## Which Step Builds Which Story

| Story | Steps |
|---|---|
| US5.6 Sign in | 7, 9, 14, 15, 16, 19, 20, 24 |
| US1.8 Place one order | 3, 6, 11, 14, 15, 18, 20, 24, 25 |
| US2.1 See my order's progress | 11, 15, 17, 18, 20, 24 |
| US3.4 Give an order to a rider | 12, 13, 14, 19, 24 |
| US4.1 See my deliveries | 13, 14, 19, 20, 24 |
| US4.2 Mark an order as picked up | 12, 13, 14, 19, 24 |
| US4.3 Mark an order as delivered and paid | 12, 13, 14, 19, 20, 24 |

## Assumptions

- `applied_migration` (step 3): remembers which database changes have been made. Without it, the program could not tell an up-to-date database from an old one, or refuse a version that does not fit.
- The restaurant's name and phone number in the test version are made up, until the product owner names a team member who agrees to have their number shown. The call button then starts a call to a number that does not work.

## Screens Checked

The refined drawings in Figma were compared on 31 December 2026 with the last check on 30 December. The words on all 24 drawings are the same. The rough drawings could not be compared again, because Figma's free plan had reached its limit. They were unchanged on 30 December, and U1 is built from the refined ones. Changes of colour or position alone would not show in this comparison.

The senior designer has not seen the screens. Colours, sizes and spacing are kept in one file, so that their changes stay cheap.

## Testing Contract

The block below is the team's agreed way of testing, as the workflow gives it.

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "We build each part, then write and run its automated tests straight away.",
  "scope": "feature",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: The product owner chose this in the Practices Discovery interview (Q4): developers write automated tests straight after building each part.\n- **Ordering**: We build each part, then write and run its automated tests straight away.\n- An automated test is a small program that checks the app does what it should. Coverage is the share of the code that these tests run.\n- Before a change can join `main`, all tests must pass and coverage must be at least 80%.\n- Automatic security checks run on every pull request. They look for leaked passwords and for outside software with known weaknesses. A serious finding blocks the pull request."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:dae149a0a1938eed865e50c1fec2f086fa8a410dca16311ef1e938ecc922b457",
  "contract_sha256": "sha256:4fa06e3a391aadd6c213628e6964349a1c0a68271b029f828f0a895309dc333c"
}
```
