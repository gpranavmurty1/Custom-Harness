# Refined Mockups: Food Delivery App

What each screen shows, and which stories it serves. It builds on the rough screens in `wireframes.md` and `user-flow.md`, the approved `stories.md` and `requirements.md`, and the answers in `refined-mockups-questions.md` (Q numbers).

**The drawings:** page "Refined mockups" in [the project's Figma file](https://www.figma.com/design/oSGrYyffyTyTBGJsHEMja1). The approved rough screens stay on their own page. If a drawing and this document differ, this document counts.

Dishes, people, order numbers, prices and dates are made-up examples.

| Document | What it covers |
|---|---|
| This one | Every screen, its states, and what changed from the stories |
| `interaction-spec.md` | What happens when someone presses, types or loses connection |
| `design-system-mapping.md` | The colours, text sizes and ready-made parts |
| `accessibility-checklist.md` | What to check so that everyone can use the app |

## Screens at a Glance

| Who | Screens | New since the rough mockups |
|---|---|---|
| Customer, on a phone | C1 Welcome, C2 Menu, C3 Cart, C4 Checkout, C5 Order status, C6 Find my order | PIN code, minimum order, failed orders on the welcome page |
| Administrator, on a computer | A1 Orders, A2 Order details, A3 Menu, A4 Hours and delivery area, A5 Add or edit a dish, A6 Staff, A7 Reports, A8 Blocked numbers | A6, A7 and A8 are new screens |
| Rider, on a phone | R1 My deliveries, R2 Delivery details, R3 Not delivered | R3 is a new screen |
| All staff | S1 Staff sign-in | Username and password |

## What Changed From the Stories

These answers settle findings from the user stories review. Where this list and `stories.md` or `requirements.md` differ, **this list counts**. Developers should read it with the stories.

| Change | Replaces or adds to | Source |
|---|---|---|
| After pickup, the administrator can mark an order as delivered and paid or not delivered for the rider, or change the rider | Replaces AC3.4.4 and the limit in FR6.4 | Q5, story review R-01 |
| A cancelled or not delivered order stays on the welcome page of the phone that ordered, until 5 am. The restaurant also calls the customer | Replaces AC2.3.3 for these two results, and adds to FR4.6 | Q6, R-02 |
| 20 wrong passwords in an hour for one username means that username waits 15 minutes, on any device. The limit of 5 per device stays | Adds to AC5.6.3 and FR10.5 | Q7, R-03 |
| Undoing a result needs another rider first, if the original rider has been removed | Adds to AC3.6.1 | Summary, R-01 |
| A test order is left out of cash totals only if cash totals are in use | Rewords AC3.10.1 | R-06 |

### Added Checks

| Check | Given, when, then | Story |
|---|---|---|
| MC1 | Given an order is on its way and I am the administrator, when I press "Delivered and paid" and confirm the amount, then the customer sees "Delivered" and the cash counts toward the rider who had the order | US3.4 |
| MC2 | Given an order is on its way and I am the administrator, when I press "Not delivered" and choose a reason, then the customer sees "Not delivered" and no cash is recorded | US3.4 |
| MC3 | Given an order is on its way, when I change the rider, then it moves to the new rider's "On the way" list, the first rider can no longer see the customer's details, and the customer still sees "On its way" | US3.4 |
| MC4 | Given an order was marked as delivered by a rider who has since been removed, when I press "Not delivered yet", then I must choose another rider before anything changes | US3.6 |
| MC5 | Given my order was cancelled or not delivered and I closed the page, when I open the welcome page on the same phone before 5 am, then I see the order, what happened and a button to call | US2.3 |
| MC6 | Given 20 wrong passwords for one username in an hour from several devices, when anyone tries that username again, then it must wait 15 minutes. People already signed in are not affected | US5.6 |
| MC7 | Given I tick "Entered in the till", when I look at Orders, then the order shows "Till: entered" | US3.3 |
| MC8 | Given my order is active, when I see its status page, then it shows the cash to have ready and a button that calls the restaurant | US2.1 |
| MC9 | Given three new orders, when the banner shows, then it names the oldest and says that 2 more are waiting | US3.1 |
| MC10 | Given I change an existing dish's price, when a customer next loads the menu, then they see the new price | US5.1 |
| MC11 | Given two administrators see the banner for order 1043, when both press "I have seen it", then only 1043 is marked as seen, and the next new order still needs its own press | US3.1 |
| MC12 | Given two administrators open one order, when both change it, then the first change saved counts and the second person is told what changed | US3.7 |

MC7 to MC10 close R-04, and MC11 and MC12 close R-05.

## Customer Screens

Drawn for a phone 375 pixels wide. A red bar at the top names the page and holds the way back.

### C1. Welcome

**Stories:** US1.1, US1.3, US2.3

From top to bottom: restaurant name, large photo, one line about the restaurant, whether it is open, "Free delivery. Pay in cash when it arrives", **See the menu**, this phone's orders, "Find my order", then the licence number and privacy notice.

- **Orders on this phone:** each active order has its own card, with its current step and "Track your order".
- **A failed order** has a red card with the result in words, and "Call the restaurant". A cancelled order also says that nothing is owed. It goes away at 5 am (MC5).

| State | What shows |
|---|---|
| Closed | The next opening time in place of the closing time. The menu can be viewed but not ordered from |
| Paused | "We are not taking orders right now", and the menu can still be viewed |
| No orders on this phone | No cards |
| Licence number not required | No label at all |

### C2. Menu

**Stories:** US1.2, US1.4

Dish types run across the top and move the page to that group. Below, dishes show **two across** (Q3), each with a photo, name, description, price and **Add**. A bar at the bottom shows the number of items, the total and **View cart**.

- After "Add", the button becomes minus, the count and plus.
- There is no search box, because there are fewer than 30 dishes (Q4).
- Cards in a row can have different heights. Names and descriptions are never cut short.

| State | What shows |
|---|---|
| Sold out | A plain photo panel and the words "Sold out", with no Add button |
| No photo | A plain panel with the dish's name |
| Cart empty | The bottom bar is hidden |
| Closed or paused | A line at the top gives the reason, and there are no Add buttons |

### C3. Cart

**Stories:** US1.4, US1.5

One card for each dish, with its price, quantity, total and **Remove**. Then the items total, "Delivery: Free" and the cash to pay, followed by **Check out**.

| State | What shows |
|---|---|
| Below the minimum (drawn) | How much more is needed and the smallest order. "Back to the menu" replaces "Check out" |
| Sold out or taken off the menu (drawn) | A red card that names the dish, with a button to remove it. "Check out" returns once it is removed |
| Price changed | "The price is now ₹240", with the new total |
| Empty | "Your cart is empty", with a button to the menu |

### C4. Checkout

**Stories:** US1.6, US1.7, US1.8, US3.9

Name, mobile number, address, PIN code and an optional landmark. Then the cash total, an unticked consent box with the privacy notice, **Place order** and "Call the restaurant".

| State | What shows |
|---|---|
| Missing or wrong detail (drawn) | A message under the field that says how to fix it. Everything typed is kept |
| PIN code not served | "We do not deliver to this PIN code yet", with a button to call |
| Consent not ticked | "Tick the box to place your order", next to the box |
| Something changed while typing | The reason at the top of the page, and the details are kept |
| Sending | The button says "Placing your order" and cannot be pressed again |
| Connection lost while sending | "We are not sure your order went through. Try again: you will not be charged or sent food twice" |
| Blocked number | "We could not take this order. Please call the restaurant." It does not mention a block |

### C5. Order Status

**Stories:** US2.1, US2.2, US2.5

The order number, the four steps with their times, the cash to have ready, the dishes and address, **Call the restaurant**, how to cancel, and "Back to the menu".

| State | What shows |
|---|---|
| Not yet on its way (drawn) | "We do not show food preparation here. Call us if you are worried" |
| Not seen for 5 minutes (drawn) | A yellow card that asks the customer to call, until the order is seen |
| No connection (drawn) | The last known step, the time it was last updated, and that it may be out of date |
| Cancelled (drawn) | The steps go. It gives the time and says "You owe nothing" |
| Not delivered | The steps go. It asks the customer to call the restaurant |
| Delivered | All four steps are ticked, and the cash card goes |

### C6. Find My Order

**Story:** US2.4

Order number, mobile number and **Find order**. One message covers any mismatch, without saying which number was wrong. After 5 wrong tries in 15 minutes, it says when to try again. The error is drawn under the button.

## Administrator Screens

Drawn 1,200 pixels wide. Every screen has the same menu, with "Ordering is on" and **Pause** always in reach.

**New order banner** (US3.1, US3.2): it shows on all eight screens, with a repeating sound. It names the oldest new order and counts the others. "I have seen it" acts only on the order it names (MC11).

**Warnings:** if sound is blocked, connection is lost, or ordering stopped by itself after 10 minutes, a red strip sits above the banner and says what to do.

### A1. Orders

**Stories:** US3.1, US3.3, US3.8, US3.10

Four groups in working order: **Tell the kitchen** (highlighted), **Needs a rider**, **With a rider** and **Finished today**. Each row shows the number, time, amount, a note, the till mark and its next button.

- Notes are in words, such as "Earlier order not delivered, 2 Dec" or "Test order".
- "Assign rider" opens A2 at the rider section.

| State | What shows |
|---|---|
| No orders | "No orders yet today", and whether ordering is on |
| After 5 am | Active orders stay. Orders finished earlier leave "Finished today" |

### A2. Order Details

**Stories:** US3.4, US3.5, US3.6, US3.7, US3.8, US3.9, US3.10

Drawn twice, because the actions change after pickup.

| Moment | What the administrator can do |
|---|---|
| Before the kitchen is told | Tick "Kitchen told". The rider section explains that this comes first |
| Before pickup (drawn) | Assign or change the rider, tick the till and test marks, cancel, or block a risky number |
| On its way (drawn) | Use "Can the rider not update this order?" to mark it delivered and paid or not delivered, or to change the rider. Cancelling needs an extra check |
| Finished | Press "Not delivered yet" to undo a mistake. If that rider has been removed, choose another first |

If someone else changed the order first, a message says what changed, and the page shows the latest version (MC12).

### A3. Menu

**Story:** US5.2

Dishes in their groups, with the photo, price, "Available" or "Sold out", a button to switch between the two, and "Edit". **Add a dish** is at the top. An empty menu says "Add your first dish".

### A4. Hours and Delivery Area

**Stories:** US5.3, US5.4, US5.5

- **Opening hours:** one row for each of the seven days (three are drawn). A closing time after midnight belongs to the same evening.
- **Delivery area:** a list of PIN codes, each with "Remove", and a field to add one.
- **Minimum order:** an amount in rupees. Zero means no minimum.

One **Save changes** button covers the page. Problems show next to the field.

### A5. Add or Edit a Dish

**Stories:** US5.1, US5.2

Photo, name, description, price and group. A hint suggests a description of about 60 letters, so that it fits two across. "Take off the menu" asks for a confirmation, and is not shown for a new dish. A photo over 5 MB is refused, and the message gives the limit.

### A6. Staff

**Stories:** US5.7, US5.8

Each person's username, role and active deliveries, with **New password** and **Remove**. Below is a form to add someone.

Pressing "Remove" for the last administrator, or for a rider with active deliveries, explains why it is not possible and what to do first.

### A7. Reports

**Stories:** US5.9, US5.10

**Riders' cash today** lists each rider's paid deliveries and total. **Successful orders** counts orders delivered and paid between two dates.

If cash totals are left for later (US4.5, US5.9), this screen launches with only the order count.

### A8. Blocked Numbers

**Story:** US3.9

Each blocked number with its date and **Unblock**, and a field to block another. If blocking is left for later, this screen and its menu entry are not shown.

## Rider Screens

Drawn for a phone 375 pixels wide, with large buttons for use outdoors.

### R1. My Deliveries

**Stories:** US4.1, US4.5

The rider's cash for the day, then **On the way** and **To pick up**. Each order shows its amount and address. A red card tells the rider when an order was cancelled or given to someone else, without the customer's details.

With nothing assigned, it says "No deliveries right now".

### R2. Delivery Details

**Stories:** US4.1, US4.2, US4.3

The customer's name and address, **Call** and **Directions**, the dishes and the cash to collect.

- **Before pickup:** one main button, "I have picked it up".
- **On the way (drawn):** "Delivered and paid", then "Not delivered". The first asks "Did you collect ₹275?" before it saves (drawn).
- **No connection:** "Not saved. Check your connection and try again." The button never looks finished until it is saved.
- **Finished:** the customer's details are hidden.

### R3. Not Delivered

**Story:** US4.4

A reminder to call and wait 10 minutes, a button to call, and two reasons: "Customer absent" or "Refused to pay". Neither is chosen in advance, so the rider has to pick one.

## Staff Sign-in

### S1. Staff Sign-in

**Story:** US5.6

Username, password and **Sign in**. One message covers any wrong detail. After too many tries it asks the person to wait 15 minutes, without saying whether the username exists. It also shows "Your sign-in has ended" when that is why the page appeared.

## Different Screen Sizes

| Width | Customer and rider | Administrator |
|---|---|---|
| Below 320 pixels, or very large text | One dish across. Nothing scrolls sideways | One column |
| 320 to 767 pixels | Two dishes across | Rows become cards, and the menu wraps onto more lines |
| 768 to 1,023 pixels | Three dishes across | Two columns become one |
| 1,024 pixels and wider | Four dishes across, in a centred area up to 1,200 pixels wide | As drawn |

Photos load as they come into view, at the size the phone needs. This helps to meet the 3-second target (NFR1).

## Story Coverage

| Stories | Screens |
|---|---|
| US1.1 to US1.8 | C1 to C4 |
| US2.1 to US2.5 | C1, C5, C6 |
| US2.6 | No screen of its own. After 90 days, A2 shows "Details removed" in place of the customer's details, and C6 no longer finds the order |
| US3.1 to US3.10 | A1, A2, A8, and the banner on every administrator screen |
| US4.1 to US4.5 | R1, R2, R3 |
| US5.1 to US5.10 | A3 to A7, S1, and "Pause" on every administrator screen |

All 39 stories have a place. The team rules in `team-practices.md` still apply: each change to a screen goes through a pull request, with pictures.

## Assumptions and Open Points

| Point | Type | Who, and by when |
|---|---|---|
| The senior designer has not seen these screens. They propose the final look, and the product owner approves it (Q8) | Open | Senior designer, before building screens |
| The lead developer's written approval of these screens | Open | Lead developer, before the next step |
| "Below 320 pixels" and the other widths have not been tried on real phones | Assumption | Developers, while building |
| Every dish needs a good photo. The drawings use plain panels | Open | Product owner, before launch |
| The name of the restaurant, its phone number and its welcome photo | Open | Product owner, before launch |
| Whether the food licence number must be shown, and the privacy notice's wording | Open | Product owner, before launch |
| An order that fails shortly before 5 am leaves the welcome page soon after. The restaurant's call covers this | Accepted limit | None |
| Someone could make a username wait by guessing on purpose. It ends after 15 minutes, and people already signed in are not affected | Accepted limit | None |
