# Speed and Screens: How U1 Meets Its Targets

This design follows `performance-requirements.md` (NFR1, NFR2, NFR10, NFR11), `tech-stack-decisions.md`, `functional-spec.md`, `contract-summary.md` and the answers in `nfr-design-questions.md`. Rules (BR numbers) are in `rules.md`.

**In short:** small pages, one nearby computer, and open pages that ask every 8 seconds whether anything has changed.

## How Open Pages Stay Up to Date

| Decision | Detail |
|---|---|
| Who asks | The page asks the app. The app never has to reach the page |
| How often | Every 8 seconds, counted from the start of the last request, with up to half a second of random difference so that pages do not all ask together |
| Returning to a page | The page asks at once when it becomes visible again, or when the phone says that its connection is back |
| What is sent | The page sends the fingerprint of the answer it is showing. If the new answer is the same, the app sends a few bytes that say so |
| No answer | The page gives up a refresh after 6 seconds and asks again at the normal time |
| Old answers | A page sends one refresh at a time and numbers its own requests. It ignores an answer to an earlier request than the one it is showing, and any refresh that began before its last action was answered (BR4.4) |
| Out of date | After 30 seconds without a good answer, the page shows "Last updated at" and says that it may be out of date (BR4.4) |
| Typing and place | Only the parts that changed are redrawn, so typed text, choices and the reader's place stay (BR4.6) |

**How the app knows that something changed.** It makes the complete answer each time, from one reading of the database at one moment, and compares its fingerprint with the one the page sent. A fingerprint is a short value worked out from the whole content. No change counters are stored. So nothing can go wrong with them after a restore, and an answer that changes only because time passes, such as "please call" or the end of the business day, reaches the page like any other change. This costs a little more work for each request, which 5 requests a second allow.

**Time used, in the worst normal case (NFR2.1)**

| Part | Seconds |
|---|---|
| Waiting for the next request | 8.5 |
| Request and answer over a phone connection | 3 |
| Showing it | 1 |
| Spare | 2.5 |
| **Together** | **15** |

One lost request uses up the spare time, and that change then arrives late. The 95% target allows for this.

### Hidden Pages

Browsers slow down pages that nobody is looking at. A customer's or rider's hidden page may stop asking, and catches up when it is opened. The target counts visible pages only.

**The administrator's page is different.** U6 adds a sound for new orders, and it must work while the page is behind another window. The refresh timer of the staff pages therefore runs in a separate background part of the page, which browsers slow down less. U6 has to test this in Chrome and Edge, with the page hidden for 30 minutes, before relying on it.

### Alternatives Considered

| Alternative | For | Against |
|---|---|---|
| **Asking every 8 seconds (chosen)** | Simple, repairs itself, works on every phone network | About 5 small requests a second at 40 pages |
| The app keeps a line open to each page and sends changes | Faster, with fewer requests | Phone networks cut quiet lines, so the page would have to ask regularly anyway. Two methods to build and test |
| Asking every 3 seconds | Faster | Almost three times the work and more of the phone's battery, for a target that is already met |

## The First Visit (NFR1.1, NFR1.2)

The target is 3 seconds. The test uses a connection of 1.6 megabits a second with a delay of 150 milliseconds, a common setting for slow 4G.

| Part | Goal |
|---|---|
| Finding the app and opening an encrypted connection | 0.6 seconds |
| Downloading at most 200 KB | 1.0 second |
| Starting the page on a mid-range phone | 0.5 seconds |
| Asking for the menu or the order, and showing it | 0.4 seconds |
| **Together** | **2.5 seconds** |

U1's own goal is 200 KB, below the limit of 300 KB in NFR1.2. This leaves room for the units that add to the same pages. A pull request fails above 300 KB, and shows a note above 200 KB.

- Customers' pages and staff pages are separate downloads. A customer never downloads staff pages.
- Pages use the fonts already on the phone.
- Pages use nothing from other companies' websites. This also protects privacy.
- Files that make up the pages carry their version in their name. Phones may keep them for a year, and a new version has a new name.
- The first page itself and every answer with order information are never kept by the browser or on the way.
- Everything is compressed before sending.

## Answering Requests (NFR1.3, NFR1.4)

| Measure | Detail |
|---|---|
| Work inside the app | Requests ask the database a small, fixed number of questions, never one question for each order in a list |
| Fast look-ups | The database keeps an index for: order number, checkout key copy, orders by step, finished orders by time, assignments by rider and by order, and the current sign-in |
| Lists | Orders in progress and finished today only. At most 200 orders are sent at once. If there are more, the page says so and never hides it silently |
| Connections to the database | 10 are kept open and shared. A request waits at most 2 seconds for one |
| Passwords | At most 2 are checked at the same moment, because each check is slow on purpose (see `security-design.md`) |

**Stopping after 8 seconds (NFR1.4)**

1. Each request gets a finishing time, 8 seconds after it arrives.
2. The database is told to stop any single step after 5 seconds, or 2 seconds of waiting for another change to finish, and never later than the finishing time.
3. Just before saving, the app checks the time again. If it is over, everything is dropped and the answer is a fault.
4. Once the final save has begun, it cannot be called back. In that rare case the order may be saved although the page sees a fault. BR2.9 and BR3.3 already treat every such answer as "not sure", and "Try again" finds the saved order.

**No memory copy of business information.** The menu, orders and sign-ins are read from the database each time. At about 5 requests a second this is fast enough, and a removed rider or changed dish counts at once.

## Everyone Can Use It (NFR10, NFR11)

| Target | Design |
|---|---|
| NFR10.1 | Standard page elements for buttons, fields and headings. Each field has a visible label, and its error is linked to it. A changed step is announced once, not at every refresh. Focus moves to the first error, or to the new page's heading. Colours come from one checked set, and nothing is shown by colour alone |
| NFR10.2 | One column on phones, sizes that follow the reader's text size, and no fixed heights around text |
| NFR11.1 | The build is made for the browsers in NFR11. The whole-order test runs in the engines behind Chrome, Edge and Safari on every pull request. A real Android phone and a real iPhone are used once before U1 is finished |

## How It Is Proven

| Test | When | Passes if |
|---|---|---|
| Page weight | Every pull request | NFR1.2 |
| 40 visits to each customer page at the setting above | Before U1 is finished | At least 38 of 40 within 3 seconds |
| A slow old answer that arrives after a newer one, and a page left open during a restore | Every pull request | The page shows the newest state, without a reload |
| 40 changes with three pages open | Before U1 is finished | At least 38 of 40 within 15 seconds |
| Connection cut for 45 seconds, then restored | Every pull request | The message appears after 30 seconds, and the page is current within 15 seconds of the return |
| Database made slow | Every pull request | An answer within 8 seconds, and nothing half-saved |
| Automatic accessibility check of every screen and state | Every pull request | No failures |
| Load test | See `scalability-design.md` | NFR1.3 and NFR2.1 |
