# From Requirement to Code

Every requirement of U1, where it is built, and what checks it. Paths begin at `food-delivery-app/`. Tests are in `tests/u1-first-order/`, and their path is shortened to begin there. An automatic test checks that each requirement is in this table and that each path exists.

**By hand** means that people check it, as [checks-by-hand.md](checks-by-hand.md) describes. None of those checks has been done yet. Where a row says so, the automatic tests cover only a part.

## Stories

| Story                              | Built in                                                                                          | Tests                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| US5.6 Sign in as staff             | `server/blocks/staff/`, `web/staff/sign-in-page.tsx`                                              | `blocks/staff.test.ts`, `pages/staff-pages.test.tsx`           |
| US1.8 Place an order               | `server/blocks/ordering/placing.ts`, `web/customer/checkout.ts`, `web/customer/menu-page.tsx`     | `blocks/placing.test.ts`, `pages/customer-pages.test.tsx`      |
| US2.1 See the order's status       | `server/blocks/ordering/showing.ts`, `web/customer/order-status-page.tsx`                         | `pages/customer-pages.test.tsx`, `browser/whole-order.spec.ts` |
| US3.4 Assign a rider               | `server/blocks/delivery/`, `web/staff/order-details-page.tsx`                                     | `blocks/delivery.test.ts`, `pages/staff-pages.test.tsx`        |
| US4.1 See my deliveries            | `server/blocks/delivery/`, `web/staff/deliveries-page.tsx`, `web/staff/delivery-details-page.tsx` | `blocks/delivery.test.ts`, `pages/staff-pages.test.tsx`        |
| US4.2 Mark as picked up            | `server/blocks/delivery/`, `web/staff/delivery-details-page.tsx`                                  | `blocks/delivery.test.ts`, `pages/staff-pages.test.tsx`        |
| US4.3 Confirm the cash and deliver | `server/blocks/delivery/`, `web/staff/delivery-details-page.tsx`                                  | `blocks/delivery.test.ts`, `browser/whole-order.spec.ts`       |

U1 builds only a part of US1.8 and US3.4. The rest belongs to U4 and U7, as the design says. The menu shown here is a fixed first one. US1.2 belongs to U2.

## Business Rules

| Rule                                            | Built in                                                                  | Tests                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| BR1.1 Every staff request needs a valid sign-in | `server/http/protection.ts`, `server/blocks/staff/sign-ins.ts`            | `requests/access.test.ts`, `blocks/staff.test.ts`                          |
| BR1.2 Username and password                     | `server/blocks/staff/passwords.ts`                                        | `blocks/staff.test.ts`                                                     |
| BR1.3 One message for every wrong sign-in       | `server/blocks/staff/sign-ins.ts`                                         | `blocks/staff.test.ts`, `requests/requests.test.ts`                        |
| BR1.4 Limit for a device                        | `server/blocks/staff/tries.ts`                                            | `blocks/staff.test.ts`, `requests/requests.test.ts`                        |
| BR1.5 Limit for a username                      | `server/blocks/staff/tries.ts`                                            | `blocks/staff.test.ts`                                                     |
| BR1.6 End of a sign-in                          | `shared/india-time.ts`, `server/blocks/staff/sign-ins.ts`                 | `platform/shared.test.ts`, `blocks/staff.test.ts`                          |
| BR1.7 Early end of sign-ins                     | `server/blocks/staff/people.ts`                                           | `blocks/staff.test.ts`                                                     |
| BR1.8 Each block checks the role                | `server/blocks/staff/team.ts`, `server/blocks/ordering/moving.ts`         | `blocks/staff.test.ts`, `blocks/moving.test.ts`, `requests/access.test.ts` |
| BR1.9 Whose order it is                         | `server/blocks/delivery/`                                                 | `blocks/delivery.test.ts`                                                  |
| BR1.10 Details only for those who need them     | `server/blocks/ordering/showing.ts`, `server/blocks/delivery/`            | `blocks/placing.test.ts`, `blocks/delivery.test.ts`                        |
| BR1.11 Developers create the first staff        | `server/commands/commands.ts`, `docs/hosting.md`                          | `running/starting.test.ts`                                                 |
| BR2.1 Saved completely, then confirmed          | `server/blocks/ordering/placing.ts`, `database/0001-first-order.sql`      | `blocks/placing.test.ts`, `database/database.test.ts`                      |
| BR2.2 Numbers from 1001                         | `server/blocks/ordering/placing.ts`                                       | `blocks/placing.test.ts`                                                   |
| BR2.3 One checkout, one order                   | `server/blocks/ordering/placing.ts`                                       | `blocks/placing.test.ts`, `requests/requests.test.ts`                      |
| BR2.4 Prices from the menu                      | `server/blocks/menu/`, `server/blocks/ordering/placing.ts`                | `blocks/placing.test.ts`                                                   |
| BR2.5 Complete details                          | `shared/order-details.ts`                                                 | `platform/shared.test.ts`, `blocks/placing.test.ts`                        |
| BR2.6 Later units add checks                    | `server/blocks/ordering/placing.ts`                                       | `blocks/placing.test.ts`                                                   |
| BR2.7 Viewing key                               | `server/blocks/ordering/showing.ts`                                       | `blocks/placing.test.ts`                                                   |
| BR2.8 Business day                              | `shared/india-time.ts`                                                    | `platform/shared.test.ts`                                                  |
| BR2.9 A waiting order stays on the phone        | `web/customer/checkout.ts`, `web/customer/on-this-phone.ts`               | `pages/customer-pages.test.tsx`, `browser/whole-order.spec.ts`             |
| BR3.1 Only the listed moves                     | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR3.2 The first change counts                   | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`, `requests/requests.test.ts`                       |
| BR3.3 A repeat never acts twice                 | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR3.4 "Kitchen told"                            | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR3.5 One available rider                       | `server/blocks/delivery/`, `server/blocks/staff/holds.ts`                 | `blocks/delivery.test.ts`, `database/database.test.ts`                     |
| BR3.6 Only the rider picks up                   | `server/blocks/delivery/`                                                 | `blocks/delivery.test.ts`                                                  |
| BR3.7 The exact cash                            | `server/blocks/delivery/`                                                 | `blocks/delivery.test.ts`                                                  |
| BR3.8 History                                   | `server/blocks/ordering/history.ts`                                       | `blocks/moving.test.ts`, `database/database.test.ts`                       |
| BR3.9 Completely or not at all                  | `server/platform/database.ts`                                             | `platform/database-access.test.ts`, `blocks/delivery.test.ts`              |
| BR3.10 Finishing time                           | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR3.11 Reasons for "not delivered"              | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`, `database/database.test.ts`                       |
| BR3.12 Reason for cancelling                    | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR3.13 Both riders are named                    | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR3.14 Undo on the same day                     | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR3.15 Correct an earlier result                | `server/blocks/ordering/moving.ts`                                        | `blocks/moving.test.ts`                                                    |
| BR4.1 Four steps with times                     | `server/blocks/ordering/showing.ts`, `web/customer/order-status-page.tsx` | `pages/customer-pages.test.tsx`                                            |
| BR4.2 Preparation is not shown                  | `web/customer/order-status-page.tsx`                                      | `pages/customer-pages.test.tsx`                                            |
| BR4.3 What stays as at checkout                 | `web/customer/order-status-page.tsx`                                      | `pages/customer-pages.test.tsx`                                            |
| BR4.4 How old the page is                       | `web/parts/refresher.ts`                                                  | `pages/customer-pages.test.tsx`, `browser/whole-order.spec.ts`             |
| BR4.5 Plain messages for each result            | `web/customer/order-status-page.tsx`                                      | `pages/customer-pages.test.tsx`                                            |
| BR4.6 Changes within 15 seconds                 | `web/parts/refresher.ts`, `web/parts/alarm.ts`                            | `pages/customer-pages.test.tsx`                                            |
| BR4.7 A rider's list                            | `server/blocks/delivery/`, `web/staff/deliveries-page.tsx`                | `blocks/delivery.test.ts`, `pages/staff-pages.test.tsx`                    |
| BR4.8 An active delivery                        | `web/staff/delivery-details-page.tsx`                                     | `blocks/delivery.test.ts`                                                  |
| BR4.9 After it finished                         | `server/blocks/delivery/`                                                 | `blocks/delivery.test.ts`, `pages/staff-pages.test.tsx`                    |
| BR4.10 A lost order                             | `server/blocks/delivery/`, `web/staff/delivery-details-page.tsx`          | `blocks/delivery.test.ts`, `pages/staff-pages.test.tsx`                    |
| BR4.11 The administrator's list                 | `web/staff/orders-page.tsx`                                               | `blocks/moving.test.ts`, `pages/staff-pages.test.tsx`                      |
| BR4.12 Nothing looks saved until it is          | `web/staff/action.ts`                                                     | `pages/staff-pages.test.tsx`                                               |
| BR4.13 An old page reloads                      | `web/parts/ask.ts`, `server/http/door.ts`                                 | `requests/requests.test.ts`, `pages/customer-pages.test.tsx`               |
| BR4.14 The sign-in has ended                    | `web/staff/staff-pages.tsx`                                               | `pages/staff-pages.test.tsx`                                               |
| BR4.15 "Test version" on every page             | `web/parts/pieces.tsx`                                                    | `browser/for-everyone.spec.ts`                                             |
| BR5.1 Secrets are needed to start               | `server/platform/settings.ts`                                             | `platform/settings-and-locker.test.ts`, `running/starting.test.ts`         |
| BR5.2 Nothing personal in errors or addresses   | `server/platform/records.ts`, `server/http/answers.ts`                    | `requests/requests.test.ts`, `browser/for-everyone.spec.ts`                |
| BR5.3 Typed text is only text                   | `web/parts/pieces.tsx`, `server/http/protection.ts`                       | `requests/requests.test.ts`                                                |

## Quality

| Requirement                               | Built in                                                                          | Tests                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| NFR1.1 Pages within 3 seconds             | `vite.customer.config.ts`, `scripts/compress-pages.ts`                            | By hand                                                                  |
| NFR1.2 At most 300 KB                     | `vite.customer.config.ts`                                                         | `browser/for-everyone.spec.ts`                                           |
| NFR1.3 Answers within 1 second            | `server/platform/database.ts`                                                     | By hand                                                                  |
| NFR1.4 At most 8 seconds of work          | `server/platform/finishing-time.ts`                                               | `platform/database-access.test.ts`, `requests/requests.test.ts`          |
| NFR2.1 Changes within 15 seconds          | `web/parts/refresher.ts`                                                          | `pages/customer-pages.test.tsx`, by hand                                 |
| NFR2.2 "May be out of date"               | `web/parts/refresher.ts`                                                          | `browser/whole-order.spec.ts`                                            |
| NFR2.3 Up to date after a lost connection | `web/parts/refresher.ts`                                                          | `browser/whole-order.spec.ts`                                            |
| NFR3.1 The load of one busy hour          | `server/platform/database.ts`                                                     | By hand                                                                  |
| NFR3.2 10 orders in the same second       | `server/blocks/ordering/placing.ts`                                               | `blocks/placing.test.ts`                                                 |
| NFR3.3 Twice the load                     | `server/platform/database.ts`, `server/http/door.ts`                              | `platform/database-access.test.ts`, `requests/requests.test.ts`, by hand |
| NFR3.4 Processor and memory               | `hosting/shared/services/`, `server/running/computer.ts`                          | By hand                                                                  |
| NFR3.5 Room for 3 years                   | `hosting/shared/setup.sh`                                                         | By hand                                                                  |
| NFR4.1 99.5% of opening hours             | `server/running/figures.ts`, `hosting/small-programs/minute-check.ts`             | `running/watching.test.ts`                                               |
| NFR4.2 Repaired within 1 hour             | `docs/repair.md`                                                                  | By hand                                                                  |
| NFR4.3 A new computer within 4 hours      | `docs/restore.md`, `hosting/backups/restore.ts`                                   | `hosting/restore.test.ts`, by hand                                       |
| NFR4.4 Starts by itself                   | `hosting/shared/services/food-live-app.service`                                   | `running/starting.test.ts`, by hand                                      |
| NFR4.5 Releases and going back            | `hosting/installer/installer.ts`, `docs/repair.md`                                | `hosting/installer.test.ts`, by hand                                     |
| NFR4.6 Staging never disturbs live        | `hosting/shared/services/food-staging.slice`, `hosting/computer/staging-hours.ts` | `hosting/computer.test.ts`, `hosting/files.test.ts`, by hand             |
| NFR5.1 On the disk before the number      | `server/platform/database.ts`, `hosting/shared/database/live.conf`                | `stopping/stopping.test.ts`, `hosting/files.test.ts`                     |
| NFR5.2 At most 5 minutes lost             | `hosting/backups/keep-change.ts`, `hosting/backups/sender.ts`                     | `hosting/sending.test.ts`, by hand                                       |
| NFR5.3 Any moment of 7 days               | `hosting/backups/restore.ts`, `hosting/account-2.json`                            | `hosting/restore.test.ts`, by hand                                       |
| NFR5.4 Locked, in India, elsewhere        | `hosting/backups/locking.ts`, `hosting/account-2.json`                            | `hosting/files.test.ts`, `hosting/restore.test.ts`                       |
| NFR5.5 Restore practice                   | `docs/restore.md`                                                                 | `hosting/restore.test.ts`, by hand                                       |
| NFR5.6 After a restore                    | `server/commands/commands.ts`, `docs/restore.md`                                  | `running/starting.test.ts`, by hand                                      |
| NFR6.1 A check from outside               | `hosting/small-programs/minute-check.ts`, `server/running/practice-order.ts`      | `running/watching.test.ts`, `hosting/small-programs.test.ts`             |
| NFR6.2 An alert within 5 minutes          | `hosting/small-programs/minute-check.ts`, `server/running/bell.ts`                | `hosting/small-programs.test.ts`, by hand                                |
| NFR6.3 Taken, or passed on                | `docs/hosting.md`                                                                 | By hand, a setting of PagerDuty                                          |
| NFR6.4 What an alert says                 | `server/running/bell.ts`                                                          | `running/watching.test.ts`, by hand                                      |
| NFR6.5 Warnings                           | `server/running/watcher.ts`                                                       | `running/watching.test.ts`                                               |
| NFR6.6 What is recorded                   | `server/platform/records.ts`                                                      | `platform/records-and-limits.test.ts`                                    |
| NFR6.7 What is never recorded             | `server/platform/records.ts`, `hosting/shared/database/live.conf`                 | `platform/records-and-limits.test.ts`, `requests/requests.test.ts`       |
| NFR6.8 Deleted after 30 days              | `server/platform/records.ts`, `hosting/shared/updates/journal.conf`               | `platform/records-and-limits.test.ts`, by hand                           |
| NFR6.9 A reference to read out            | `server/http/answers.ts`                                                          | `platform/records-and-limits.test.ts`                                    |
| NFR7.1 Every request is checked           | `server/platform/request-list.ts`, `server/http/protection.ts`                    | `requests/access.test.ts`                                                |
| NFR7.2 Refused until someone decides      | `server/platform/request-list.ts`                                                 | `requests/access.test.ts`, `platform/records-and-limits.test.ts`         |
| NFR7.3 Sign-ins end within 1 minute       | `server/blocks/staff/sign-ins.ts`                                                 | `blocks/staff.test.ts`                                                   |
| NFR7.4 Keys cannot be guessed             | `server/platform/locker.ts`                                                       | `platform/settings-and-locker.test.ts`                                   |
| NFR7.5 Many wrong passwords at once       | `server/blocks/staff/tries.ts`                                                    | `blocks/staff.test.ts`                                                   |
| NFR7.6 Who reaches the computer           | `hosting/small-programs/door.ts`, `hosting/shared/sign-in/ssh.conf`               | `hosting/small-programs.test.ts`, by hand                                |
| NFR8.1 Encrypted connections              | `hosting/shared/web-server/Caddyfile`                                             | `hosting/files.test.ts`, by hand                                         |
| NFR8.2 Details are locked                 | `server/platform/locker.ts`                                                       | `platform/settings-and-locker.test.ts`                                   |
| NFR8.3 Passwords                          | `server/blocks/staff/passwords.ts`                                                | `blocks/staff.test.ts`, by hand                                          |
| NFR8.4 No secrets in the code             | `server/platform/settings.ts`                                                     | `hosting/files.test.ts`, `platform/settings-and-locker.test.ts`          |
| NFR8.5 Other websites                     | `server/http/protection.ts`                                                       | `requests/requests.test.ts`                                              |
| NFR8.6 Typed text                         | `shared/requests.ts`, `server/platform/database.ts`                               | `requests/requests.test.ts`, `platform/database-access.test.ts`          |
| NFR8.7 Limits for a device                | `server/platform/request-limits.ts`                                               | `platform/records-and-limits.test.ts`, `requests/requests.test.ts`       |
| NFR8.8 Known weaknesses                   | `hosting/shared/updates/52food-updates`, `package-lock.json`                      | CI Pipeline, and by hand                                                 |
| NFR8.9 Only the web pages                 | `hosting/account-1.json`, `hosting/shared/database/live.conf`                     | `hosting/files.test.ts`, by hand                                         |
| NFR9.1 Details can be removed             | `server/blocks/ordering/upkeep.ts`                                                | `blocks/moving.test.ts`, `hosting/restore.test.ts`                       |
| NFR9.2 Gone from the backups              | `hosting/small-programs/cleaning.ts`, `hosting/account-2.json`                    | `hosting/small-programs.test.ts`, by hand                                |
| NFR9.3 Only made-up details               | `web/parts/pieces.tsx`, `hosting/shared/database/staging.conf`                    | `browser/for-everyone.spec.ts`, `hosting/files.test.ts`                  |
| NFR9.4 Details stay in India              | `hosting/account-1.json`, `hosting/account-2.json`                                | `hosting/files.test.ts`                                                  |
| NFR10.1 WCAG 2.1 level AA                 | `web/parts/pieces.tsx`, `web/parts/look.css`                                      | `browser/for-everyone.spec.ts`, by hand                                  |
| NFR10.2 320 pixels, and large text        | `web/parts/look.css`                                                              | `browser/for-everyone.spec.ts`, by hand                                  |
| NFR11.1 Browsers                          | `playwright.config.ts`                                                            | `browser/whole-order.spec.ts`, by hand                                   |
| NFR12.1 Tests and coverage                | `vitest.config.ts`                                                                | `support/runner.test.ts`, and CI Pipeline                                |
| NFR12.2 No serious finding                | `package-lock.json`                                                               | CI Pipeline                                                              |
| NFR12.3 One order through everything      | `playwright.config.ts`                                                            | `browser/whole-order.spec.ts`                                            |
| NFR12.4 Format, style and types           | `eslint.config.js`, `tsconfig.base.json`                                          | `support/project-rules.test.ts`, and CI Pipeline                         |
| NFR13.1 At most ₹1,000 a month            | `hosting/account-1.json`                                                          | By hand                                                                  |
| NFR13.2 A warning about cost              | `hosting/account-1.json`, `hosting/account-2.json`                                | `hosting/files.test.ts`, by hand                                         |
| NFR13.3 Upper limits                      | `server/running/traffic.ts`, `hosting/account-2.json`                             | `running/watching.test.ts`, `hosting/files.test.ts`                      |

## Findings of the Hosting Review

| Finding                                     | Built in                                                                | Tests                                                        |
| ------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| R-05 Lost PagerDuty access                  | `hosting/small-programs/minute-check.ts`, `hosting/account-2.json`      | `hosting/small-programs.test.ts`, `hosting/files.test.ts`    |
| R-14 Urgent repairs from the live version   | `hosting/installer/rules.ts`                                            | `hosting/installer.test.ts`                                  |
| R-15 Withdrawn versions                     | `hosting/installer/installer.ts`                                        | `hosting/installer.test.ts`                                  |
| R-16 Removing an old form of the database   | `hosting/installer/rules.ts`, `server/platform/migrations.ts`           | `hosting/installer.test.ts`, `database/database.test.ts`     |
| R-17 Staging passes                         | `hosting/installer/run.ts`                                              | `hosting/installer.test.ts`                                  |
| R-18 The installer's memory                 | `hosting/installer/versions.ts`, `hosting/backups/sender.ts`            | `hosting/installer.test.ts`, `hosting/sending.test.ts`       |
| R-19 Crashes, and opening hours in one file | `hosting/computer/note-start.ts`                                        | `hosting/computer.test.ts`                                   |
| R-20 Second approval for release files      | `docs/checks-by-hand.md`                                                | By hand. CI Pipeline makes the file                          |
| R-21 Failed minutes in the monthly figures  | `server/commands/commands.ts`, `hosting/small-programs/minute-check.ts` | `hosting/small-programs.test.ts`, `running/watching.test.ts` |

## What Only Tests See

`blocks/borders.test.ts` keeps the parts of the program apart, and the list of tables as the plan names them. `running/try-out.test.ts` starts the try-out, and `support/docs.test.ts` checks these pages.
