# Food Delivery App

U1, First Order: a customer orders on a phone, the administrator tells the kitchen and assigns a rider, and the rider delivers and confirms the cash. Everything in it is made up until both approvers allow real customers.

## Try It Out

You need Node 26. Nothing is installed outside this folder, and nothing is sent anywhere.

```
npm ci
npm run build
npm run try
```

The last command starts a database, the program and the pages on this computer. It shows the addresses, and the passwords of a made-up administrator and rider, once. Use Chrome, Edge or Firefox for the staff pages. Safari does not keep a sign-in on an address without encryption. Press Ctrl and C to end it. Then everything it made is deleted.

## Check It

| What                                                                      | Command                                                             |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Types, style, format                                                      | `npm run typecheck`, `npm run lint`, `npm run format:check`         |
| All tests of the program, pages and hosting files                         | `npm test`                                                          |
| The same with coverage, at least 80% of lines                             | `npm run test:coverage`                                             |
| Whole journeys in real browsers. The first time: `npx playwright install` | `npm run test:browser`                                              |
| 100 rounds of stopping without warning                                    | `STOP_TEST_ROUNDS=100 npx vitest run tests/u1-first-order/stopping` |

The tests start their own databases, and need no account or key.

## The Other Pages

| Page                                   | For                                                             |
| -------------------------------------- | --------------------------------------------------------------- |
| [hosting.md](hosting.md)               | Setting up the computer, backups and alerts. Creating staff     |
| [repair.md](repair.md)                 | What to do for each alert. Going back, urgent repairs, new keys |
| [restore.md](restore.md)               | Bringing the app back on a new computer                         |
| [checks-by-hand.md](checks-by-hand.md) | What people have to check, and when                             |
| [requirements.md](requirements.md)     | Each requirement, its code and its tests                        |
