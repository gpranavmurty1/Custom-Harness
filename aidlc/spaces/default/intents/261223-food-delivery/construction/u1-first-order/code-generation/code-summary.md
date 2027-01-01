# Code Summary: U1 First Order

All 32 steps of the approved plan are built. One made-up order can go from a customer's phone to "Delivered and paid" on this computer. **Nothing is online, no account was created and nothing is committed.** The hosting files have never run on a real computer or at Amazon.

## Files Created or Modified

Everything is in one new folder, `food-delivery-app/`. No existing file of the project changed.

| Folder | What it holds |
|---|---|
| `shared/` | Words, prices, times in India, and the form of every request and answer |
| `database/` | The first database change, with all tables of the plan |
| `server/` | The program: `platform`, the five parts in `blocks`, `http` (requests), `running` (jobs and watching), `commands` |
| `web/` | Customer pages, staff pages and their shared parts |
| `hosting/` | Setup script, services, backups, installer, two Amazon templates, four small programs |
| `scripts/` | The try-out command and build helpers |
| `tests/u1-first-order/` | All tests |
| `docs/` | Hosting, repair, restore, checks by hand, and a table from each requirement to its code |

To try it: `cd food-delivery-app && npm run try`. Use Chrome, Edge or Firefox. The staff pages of the try-out do not work in Safari, which keeps no secure cookies without encryption.

## Key Implementation Decisions

| Decision | Why |
|---|---|
| The five parts reach each other only through one public file each | The style check enforces it, so later units cannot tangle them |
| An order, its history, the rider and the cash are saved together or not at all | A dropped connection leaves nothing half done |
| Each request carries a key, and a repeat gives the first result | Pressing twice never makes two orders or two deliveries |
| Customers' details are encrypted, and tied to their order and field | A copied database shows nothing readable |
| GitHub's own program `gh` checks the proofs of new versions | Writing that check ourselves would risk letting a harmful version in |
| The rules for "Not delivered", cancelling and changing the rider are built, without buttons | The design gives the buttons to U7 |

## Test Coverage Summary

Run again on 31 December 2026, after the build was handed over. The browser tests and the 100 rounds ran before the last corrections, which changed only hosting files:

| Check | Result |
|---|---|
| Program, page and hosting tests | 279 passed, 0 failed |
| Lines covered | 92.47% (floor 80%). Branches 81.96% |
| Browser tests in Chromium, WebKit and Firefox | 30 passed, 0 failed |
| Stopping without warning, 100 rounds | 2 passed. No confirmed order was lost |
| Types, style, format | Pass |

**Weakly covered files.** `hosting/installer/run.ts` and `hosting/backups/send.ts`, which start the installer and the backups, have no test of their own. The command line of `hosting/backups/restore.ts` is not tested. `server/main.ts` and the pages' starting files show 0%, because the measurement does not see separate programs and real browsers. Other tests start those.

## Tests Not Run, and Why

`food-delivery-app/docs/checks-by-hand.md` lists every one. None has been done.

| Not run | Reason |
|---|---|
| Setup script on Ubuntu; both Amazon templates | Needs a rented computer and accounts |
| Full backup and restore; release and going back | The same. Parts were tested here with stand-ins |
| Load tests, page speed on slow 4G (NFR1.1, 1.3, 2.1, 3.1, 3.3 to 3.5) | Needs the rented computer. **These targets are not proven** |
| Real calls from PagerDuty, the first full bill | Needs accounts |
| Real Android phone and iPhone, a screen reader | Needs people and devices |

In `traceability.json`, "OK" means that the code exists. For the targets above it does not mean that they were measured.

## Deviations From the Plan

| Difference | Reason |
|---|---|
| 309 tests instead of about 255 | More were needed for the hosting files |
| Backups, releases and staging's hours are started by hand after the setup | A new computer must not save an empty database before a restore |
| `gh` is installed on the computer | The plan asks for checked proofs, but names no program |
| Account 1 records who did what for 90 days | Amazon can then report use of the role that may change everything |
| The template of account 2 also runs in Singapore, for the minute check only | It watches from outside. No customer details go there |
| The app closes to visitors at 90% of the month's traffic, and raises an alert | Keeps the bill under its limit |
| Extra commands, such as `reset-password`, `check-values` and `end-all-sign-ins` | The written restore and repair steps need them |
| "Leave without saving?" is not built | U1's form is plain |

No table was added beyond the plan's list, and a test checks this.

## Corrected While Checking the Build

- `setup.sh` expected GitHub's **old** signing key, which expired on 5 September 2026. It now expects the new one, as GitHub publishes it. PostgreSQL's fingerprint matches its official page. **Caddy's could not be compared**, because its page shows none.
- **Backups:** the database would have made change files that the backup sender could not open, so nothing would have been backed up. The permission is now set explicitly, and a test covers it.
- **Restore:** the setup script started the backup sender at once. It would have saved a copy of the empty database, which a restore then took as the newest. Backups and releases now stay off until a person starts them, and the restore steps say to compare the size and time of the copy first.
- **Web server:** the first setup would probably have stopped at its reload. It is now restarted when it does not run with our settings yet, and its settings are checked with its own account.
- **Failed checks in the setup script** no longer delete the rights or sign-in settings that work, and the database is restarted when a changed setting needs it.
- A result file that the test tool writes was not ignored, and made the format check fail after each test run.

## Still Open

1. Restore step 6, removing old details again, has no command until U6. Until then, no real details may become 90 days old.
2. Restore step 8, marking an order as a test, has no button or command in U1.
3. `start-version`, used on a new computer only, checks the proofs but does not count the approvals. The holder has to look at them.
4. CI Pipeline and Deployment Pipeline have to use the names `build.yml`, `release.yml` and `urgent`, and the file names in `hosting/installer/github.ts`.
5. `main` has to be protected before the first pull request with code.
6. The test database is a beta version of `embedded-postgres`. It is used for tests and the try-out only.
