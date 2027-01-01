# How to Test U1 First Order

Every command runs from the top folder of the project, exactly as written. The plan is in `code-generation-plan.md`.

## Test Framework Setup

| Tool | Used for | Settings file |
|---|---|---|
| Vitest 5, with V8 coverage | Rules, blocks, requests, page parts, hosting programs | `food-delivery-app/vitest.config.ts` |
| Testing Library with jsdom | Page parts | The same |
| `embedded-postgres` (PostgreSQL 18) | A real, throwaway database | `food-delivery-app/tests/u1-first-order/support/` |
| Playwright with axe | The whole order, accessibility and page weight, in three browser engines | `food-delivery-app/playwright.config.ts` |

**Needed first:** Node.js 26 and an internet connection for the two downloads below. No database has to be installed.

```bash
cd food-delivery-app && npm ci
```

```bash
cd food-delivery-app && npx playwright install chromium webkit firefox
```

Chrome and Edge share one engine, Chromium. WebKit is Safari's. Firefox is not on the list in NFR11, but is the third engine that `cicd-pipeline.md` asks for. These copies are kept apart from the browsers you use.

## Commands for This Unit

**The unit's tests.** This is the command that must work before the first test is written (step 2):

```bash
cd food-delivery-app && npx vitest run tests/u1-first-order
```

**The browser tests:**

```bash
cd food-delivery-app && npx playwright test tests/u1-first-order/browser
```

**Coverage,** in a command of its own, because its limit can fail while every test passes:

```bash
cd food-delivery-app && npx vitest run tests/u1-first-order --coverage
```

**Stopping without warning 100 times,** before U1 is finished. The normal run does it 10 times:

```bash
cd food-delivery-app && STOP_TEST_ROUNDS=100 npx vitest run tests/u1-first-order/stopping
```

## Expected Coverage Targets

- The project's floor is **80% of lines** (NFR12.1). Build and Test checks it on the full set of tests. Nobody lowers it to make a run pass.
- The floor counts `shared`, `server`, `web` and the programs in `hosting`. Test helpers and settings files are not counted. Nothing else is left out.
- The setup script and the Amazon templates have no line coverage tool. Tests read them and check their contents instead.
- Every allowed move and every refused one in "Allowed Moves" of `functional-spec.md` has a test, whatever the percentage says.

## Where the Tests Are

| Folder in `food-delivery-app/tests/u1-first-order/` | Plan steps | About |
|---|---|---|
| `database` | 4 | 8 tests |
| `platform` | 8 | 34 |
| `blocks` | 14 | 62 |
| `requests` | 16 | 30 |
| `pages` | 20 | 32 |
| `running` | 23 | 18 |
| `stopping` | 25 | 2 |
| `hosting` | 30 | 38 |
| `browser` | 24 | 30, run by Playwright |

The Vitest settings leave out `browser`, so that each tool runs only its own tests.

## Mocking and Stubbing

| Thing | In tests |
|---|---|
| Database | **Never replaced.** Always the real PostgreSQL 18, because locks and "all or nothing" cannot be proven otherwise |
| Clock | A clock that the test sets. Needed for 5 am, 15 minutes and 90 days |
| Random keys | Real, except where a test needs a known value |
| Password checking | Real, with the real settings in one test. The other tests use weaker settings to save time, which the program refuses outside tests |
| PagerDuty, Amazon and GitHub | Small stand-ins on this computer. No test calls the real ones |
| Requests in page tests | A stand-in that checks each answer against the shared shapes, so that it cannot drift from the program |

## Test Data

- People, addresses and mobile numbers are made up. Each is easy to recognise, so that a test can search records for them.
- Each test file gets its own database, made from a prepared copy. Tests never depend on each other or on their order.
- Passwords and keys are made fresh for each run and are never saved in the repository.
- The browser tests make their own certificate for an encrypted local connection, and delete it afterwards.

## What a Good Test Looks Like Here

- It is named after what a person would notice, and names its rule or check, such as "FD8: 50 wrong passwords at once, at most 5 are checked".
- It fails when the rule is taken out of the program.
- It covers the normal case and at least two that go wrong for each part.
- It checks what was saved, not only the answer.

## Tests That Need Something Else

These are written down in `food-delivery-app/docs/` as steps for people, and are not part of the commands above: the setup script on Ubuntu, the full backup and restore, a release and going back on a real computer, the load test, 40 visits at slow 4G speed, PagerDuty's calls, a screen reader, and real phones.
