# Requirements: Food Delivery App

What the first version must do, and how to tell that it does. It builds on `intent-statement.md`, `scope-document.md` and `team-practices.md`, and on the answers in `requirements-analysis-questions.md`.

**Status:** draft for approval by the product owner, then by the lead developer in writing.

## How to Read This

- **FR** numbers are things the app must do. **NFR** numbers are how well it must do them. The numbers never change, because later steps refer to them.
- Every requirement is needed for launch, unless it says otherwise.
- **Sources:** Q is an answer from this step. D is a decision in `decision-log.md`. C1 to C6, A1 to A5, R1, R2 and S1 are screens in `wireframes.md`. C-01 to C-12 are limits in `constraint-register.md`. "Default" is a suggestion you confirmed in this step's summary. "Added" is a detail filled in while writing, listed under Assumptions for you to check.

| Word | Meaning |
|---|---|
| Active order | An order that is not yet delivered, not delivered or cancelled |
| Finished order | An order that is delivered, not delivered or cancelled |
| Seen | The administrator has pressed "I have seen it" |
| Till | The restaurant's cash register system |

## Intent Analysis

The restaurant's regulars have no easy way to order online, and some have no card. The app lets them order from a phone, pay in cash at the door and follow the order. For the restaurant, it must be dependable: every accepted order reaches the kitchen, and nobody orders what cannot be delivered.

**Success:** 50 orders delivered and paid in the first month after launch (D-02, Q14).

**Type of work:** a new app with three kinds of user (customer, administrator, rider). It is of medium complexity. There is no connection to other systems, now that the till connection is dropped.

## Functional Requirements

### FR1. Welcome and Menu

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR1.1 | The welcome page shows the restaurant's name, whether it is open, and a button to the menu | Open shows today's closing time. Closed shows the next opening time. Paused says that ordering is paused | D-23, C1 |
| FR1.2 | The menu lists dishes in groups, each with a name, description, price and large photo | Every dish on the menu appears once, in its group. A dish without a photo shows a plain panel with its name | D-23, C2 |
| FR1.3 | A sold-out dish stays visible, but cannot be added | It says "Sold out" and has no "Add" button | D-09, C2 |
| FR1.4 | The menu can be viewed when the restaurant is closed or ordering is paused | Dishes show, and no order can be placed | C1 |
| FR1.5 | The existing website or online menu links to the app | The link opens the welcome page | D-12 |
| FR1.6 | The food licence number shows on the welcome page, if the law requires it | It matches the restaurant's licence. If it is not required, no empty label shows | C-12, C1 |

### FR2. Cart

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR2.1 | Customers can add dishes, change quantities and remove dishes | The cart always matches the last change. A quantity can be 1 to 20 for each dish | Description, Default |
| FR2.2 | The cart shows each dish's price, the total, and that delivery is free | The total equals the sum of price × quantity. No charge or tax is added | Q3, Q4 |
| FR2.3 | If the total is below the minimum order, the customer cannot check out | The cart shows the minimum and how much more is needed. A total exactly at the minimum is accepted | Q3 |
| FR2.4 | The cart shows when a dish has sold out, left the menu or changed price since it was added | A sold-out or removed dish must be taken out to continue. A new price is shown before checkout | C3 |
| FR2.5 | The cart is kept if the customer closes and reopens the page on the same phone | The same dishes and quantities are there on the same day | Added |

### FR3. Checkout

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR3.1 | Customers order as guests with a name, mobile number, address and PIN code. A landmark is optional | An order cannot be placed with a required detail missing. No account or password is asked for | D-06, Q2, C4 |
| FR3.2 | Missing or wrong details are explained next to the field | A mobile number must have 10 digits and a PIN code 6. Everything already typed is kept | C4 |
| FR3.3 | Only PIN codes on the administrator's list are accepted | Any other PIN code is refused, with a message and a button to call the restaurant | D-09, Q2 |
| FR3.4 | The customer sees a privacy notice and must agree before ordering | The box starts unticked. The order cannot be placed until it is ticked. The date and time of consent are saved with the order | C-10, C4 |
| FR3.5 | Every rule is checked again when "Place order" is pressed | An order is refused, with the reason, if the restaurant is closed or paused, a dish is unavailable, the price has changed, the total is below the minimum, or the PIN code is not served. The customer sees a new price before trying again | C-05, C4 |
| FR3.6 | One checkout creates one order, however often the button is pressed or the connection drops | Pressing twice, or trying again after a lost connection, leaves exactly one order | C4 |
| FR3.7 | An order that passes the checks is accepted at once | The customer sees the status page with an order number that no other order has | D-03 |
| FR3.8 | An order from a blocked mobile number is refused | The message asks the customer to call the restaurant, without saying that the number is blocked | Q6 |

### FR4. Following an Order

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR4.1 | The status page shows four steps: Order placed, Rider assigned, On its way, Delivered | The current step and the time of each finished step are shown in words | D-26 |
| FR4.2 | Cancelled and not delivered are shown instead of the steps | Cancelled says that nothing is owed. Not delivered asks the customer to call the restaurant | D-26, Q5 |
| FR4.3 | The page shows the dishes, address, cash to have ready and a button to call the restaurant | The cash amount equals the total at checkout, even if menu prices change later | C5 |
| FR4.4 | A waiting message explains that preparation is not shown | It stays until "On its way" | Default |
| FR4.5 | Customers cannot cancel in the app | There is no cancel button. The page says to call the restaurant | Q7 |
| FR4.6 | The phone used to order remembers its active orders | The welcome page lists each active order with a link to its status | D-25, Default |
| FR4.7 | On another phone, the order number and mobile number together find the order | If either is wrong, one message appears that does not say which. After 5 wrong tries in 15 minutes, the page refuses more tries for 15 minutes | D-25, C6, Added |
| FR4.8 | A customer can return to the menu from the status page | The menu opens, and the order's status is still available from the welcome page | Open point in `decision-log.md` |

### FR5. New Orders at the Restaurant

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR5.1 | Each new order shows a banner and a repeating sound on every administrator screen until it is seen | The sound stops only when every new order has been seen | D-27, A1 |
| FR5.2 | "I have seen it" covers one order | With several new orders, the oldest shows first, with a count of the rest. Pressing the button brings up the next one | Default |
| FR5.3 | If an order is not seen within 5 minutes, the customer is asked to call the restaurant | The message appears on the status page after 5 minutes, and goes away once the order is seen | Q8 |
| FR5.4 | If an order is not seen within 10 minutes, the app stops taking new orders | Customers see that ordering is paused. Ordering starts again when every new order has been seen, unless the administrator also paused it | Q8 |
| FR5.5 | The administrator is warned if the sound is blocked or the connection is lost | A clear warning shows within 30 seconds of a lost connection, and at once if sound is blocked | A1, Added |
| FR5.6 | The order list is grouped by what needs doing: tell the kitchen, needs a rider, with a rider, and finished today | Every order of the day is in exactly one group | A1 |

### FR6. Handling an Order

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR6.1 | The administrator marks that the kitchen has been told | The order moves to "needs a rider" | A1 |
| FR6.2 | The administrator can mark an order as entered in the till | The mark shows in the list. It is only a reminder and never holds the order up | Q1, A2 |
| FR6.3 | The administrator assigns a rider, only after the kitchen has been told | Before that, no rider can be chosen. The order then appears in the rider's list, and the customer sees "Rider assigned" | D-08, A2 |
| FR6.4 | The administrator can change the rider until the order is picked up | It leaves the first rider's list and joins the second's. The customer's step does not change | A2 |
| FR6.5 | The administrator can cancel an active order, with a reason and a confirmation | The customer sees "Cancelled", and the rider sees that it was cancelled. An order already on its way needs an extra warning | D-09, A2 |
| FR6.6 | The administrator can correct a delivery marked by mistake | "Not delivered yet" returns a delivered or not delivered order to "On its way" and to the rider's list. The cash total is corrected | A2, Added |
| FR6.7 | The administrator is warned about a mobile number with an earlier order that was not delivered | The warning shows on the order, with the date and reason, for undelivered orders in the last 90 days | Q6, Q15 |
| FR6.8 | The administrator can block and unblock a mobile number | A blocked number cannot order until it is unblocked. An active order from that number carries on | Q6 |

### FR7. Riders

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR7.1 | A rider sees only their own deliveries, on their own phone | Another rider's order cannot be opened, even with its web address | D-08, Q9, R1 |
| FR7.2 | A new delivery appears in the rider's list by itself. The administrator also tells the rider directly, outside the app | It appears without reloading the page. The app sends no text message or phone notification | Q10 |
| FR7.3 | Each delivery shows the customer's name, address and landmark, the dishes, the cash to collect, and buttons to call and get directions | All of these match the order | R2 |
| FR7.4 | The rider marks an order as picked up | The customer sees "On its way" | D-26, R2 |
| FR7.5 | The rider marks an order as delivered and paid, after confirming the cash amount | The customer sees "Delivered", and the amount joins the rider's total for the day | R2, Q13 |
| FR7.6 | If the customer is absent or refuses to pay, the rider marks the order as not delivered | The rider must choose a reason (customer absent, or refused to pay). The screen reminds them to call and wait 10 minutes first. No cash is added to the total | Q5 |
| FR7.7 | A button pressed without a connection never looks saved when it is not | The rider sees that it was not saved and can try again. Trying again never records it twice | R2 |

### FR8. Cash Totals

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR8.1 | The administrator sees each rider's cash total and number of paid deliveries for the day | Each total equals the sum of that rider's delivered and paid orders that day | Q13 |
| FR8.2 | A rider sees their own total for the day | It matches the administrator's figure | Q13, Added |

The handover itself happens outside the app.

### FR9. Menu, Hours and Delivery Area

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR9.1 | The administrator adds and edits dishes: name, description, price, group and photo | The change shows to customers on the next page load. A dish cannot be saved without a name, group and price above zero | A3, A5 |
| FR9.2 | The administrator marks a dish as sold out, or back on, with one press | No new order can include a sold-out dish | D-09, A3 |
| FR9.3 | The administrator takes a dish off the menu, after a confirmation | It leaves the menu, and past orders still show it | A5 |
| FR9.4 | The administrator sets opening hours for each day | Orders are accepted from the opening time and refused from the closing time, in India time. Hours that run past midnight work | D-09, A4 |
| FR9.5 | The administrator can pause and restart ordering | New orders are refused at once. Active orders carry on | D-09, A1 |
| FR9.6 | The administrator keeps the list of PIN codes served | An added PIN code is accepted, and a removed one refused, from the next order | Q2 |
| FR9.7 | The administrator sets the minimum order amount | Zero means no minimum. A change applies from the next order | Q3 |
| FR9.8 | Work that has not been saved is not lost without a warning | Leaving a changed form asks for a confirmation | A3, A4, A5 |

### FR10. Staff and Sign-in

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR10.1 | Each member of staff signs in with their own username and password | No staff screen opens without signing in. The administrator goes to Orders and a rider to My deliveries | Q11, S1 |
| FR10.2 | The administrator adds and removes riders and other administrators on a Staff screen | A new person can sign in at once. A removed person loses access within 1 minute, even if signed in | Q12, Added |
| FR10.3 | A rider with active deliveries, or the last administrator, cannot be removed | The app explains why, and what to do first | Added |
| FR10.4 | The administrator can set a new password for a member of staff | The old password stops working at once | Added |
| FR10.5 | Repeated wrong sign-ins are slowed down | After 5 wrong tries in 15 minutes, that username is refused for 15 minutes. The message does not say whether the username exists | S1, Added |
| FR10.6 | Staff stay signed in for a working day | A person stays signed in for at least 12 hours. When a sign-in ends, the screen says so clearly, because new orders would be missed | Added |

### FR11. Measuring Success

| ID | Requirement | Passes when | Source |
|---|---|---|---|
| FR11.1 | The number of delivered and paid orders between any two dates can be found without counting by hand | The count matches the orders, and leaves out test, cancelled and not delivered orders | D-02, Q14 |

## Example Scenarios

These show the riskiest moments in detail. User Stories will add the rest.

**Placing an order (FR3.5, FR3.7)**

- Given the restaurant is open and my cart is above the minimum
- When I enter valid details with a PIN code that is served, agree to the privacy notice and press "Place order"
- Then I see my order number and "Order placed"

**A dish sells out during checkout (FR3.5)**

- Given a dish in my cart is marked as sold out while I type my address
- When I press "Place order"
- Then no order is created, I am told which dish has sold out, and my details are kept

**Nobody responds (FR5.3, FR5.4)**

- Given I placed an order and nobody has seen it
- When 5 minutes pass, then my status page asks me to call the restaurant
- When 10 minutes pass, then other customers can no longer place orders
- When the administrator has seen every new order, then ordering starts again

**The customer refuses to pay (FR7.6, FR6.7)**

- Given I am a rider at the customer's door and they refuse to pay
- When I mark the order as not delivered and choose "Refused to pay"
- Then no cash is added to my total, and the next order from that number shows the administrator a warning

## Non-Functional Requirements

| ID | Area | Requirement | How it is checked | Source |
|---|---|---|---|---|
| NFR1 | Speed | Customer pages show their main content within 3 seconds, for at least 95% of visits | Test on a mid-range phone with a simulated 4G connection | Default |
| NFR2 | Fresh status | A change made by staff shows on an open customer, administrator or rider page within 15 seconds, for at least 95% of changes | Timed test with two devices | Default |
| NFR3 | Busy times | The app handles 30 orders in an hour while still meeting NFR1 and NFR2 | Load test. Today's busiest hour is fewer than 10 orders | Q16, Default |
| NFR4 | Reliability | Customers can order for at least 99.5% of opening hours, over any 30 days. Closed and paused times do not count against it | Automatic check during opening hours | Default |
| NFR5 | No lost orders | An order that the customer was told is placed is never lost, and never half-saved | Test that interrupts the app while orders are being placed | D-03, Added |
| NFR6 | Noticing problems | The development team is alerted within 5 minutes if ordering stops working during opening hours. Errors are recorded without names, mobile numbers or addresses | Switch off staging and time the alert. Search the error records | Added |
| NFR7 | Access | Customers' details are seen only by the administrator, by the assigned rider, and by someone with the right order number and mobile number | Try to open orders as each kind of user | R6 in `raid-log.md`, D-25 |
| NFR8 | Protection | Personal details are encrypted when sent and when stored. Passwords are stored so that nobody can read them | Security review and automatic checks on every pull request | C-10, `team-practices.md` |
| NFR9 | Keeping details | Customers' names, mobile numbers, addresses and landmarks are removed 90 days after the order is finished. The order stays, without them. A blocked number is kept until it is unblocked | Test with a finished order older than 90 days. FR4.7 no longer finds it | Q15, Default |
| NFR10 | Accessibility | Every screen meets WCAG 2.1 level AA | Automatic check with no failures, and a manual check by keyboard and screen reader | Default |
| NFR11 | Phones and browsers | The app works on the current and previous main versions of Chrome on Android, Safari on iPhone, and Chrome and Edge on a computer | Run the main journeys on each | D-11, Added |
| NFR12 | Quality of changes | All tests pass, at least 80% of the code is run by tests, and no serious security finding is open before a change joins `main` | Automatic checks on every pull request | `team-practices.md` |
| NFR13 | Cost | The live app and staging together cost no more than about ₹1,000 a month | Estimate before hosting is chosen, then check each monthly bill | D-14, C-07 |

## Constraints

- The app is a website for phones, with nothing to install (C-01).
- Launch is by 23 March 2027 (D-30). The work has not been estimated yet.
- Running costs are at most about ₹1,000 a month, for the live app and staging together (C-07).
- The app's code lives in its own folder in this repository (C-04).
- India's data protection rules apply, with the main duties reported to start on 13 May 2027 (C-10). An adviser has not confirmed this.
- Changes follow `team-practices.md`. Going live needs both the product owner and the lead developer.

## Changes to Earlier Decisions

These answers change documents that are already finished. This document counts wherever they differ.

| What changed | Before | Now | Affects |
|---|---|---|---|
| Till connection | Wanted, but launch would not wait for it (D-13, C-02, B-10) | Dropped from the first version (Q1). The condition to ask the till's maker no longer applies | Scope, backlog |
| Managing staff | Not in the scope | The administrator does it on a new Staff screen (Q12) | Scope, backlog, mockups |
| Fake orders | Not in the scope | Warning and blocking (Q6) | Scope, backlog, mockups |
| Cash totals | The app did not track cash | Each rider's total for the day (Q13) | Scope, backlog, mockups |
| Not delivered | Not decided | A new final status, set by the rider (Q5) | Mockups |

**The mockups do not show these yet:** the PIN code field and list, the minimum order, the Staff screen, blocking and warnings, cash totals, "Not delivered", the list of several active orders, and the way back to the menu. The mockup documents stay as they are until both approvers agree to the changes. Refined Mockups is the place for this.

**Effect on the work:** dropping the till connection removes one large, uncertain piece. The Staff screen, blocking and cash totals add smaller ones. The overall effect is not estimated.

## Assumptions

### Details Added While Writing

These were not in the summary you confirmed. Please check them.

| Detail | Used in | Why |
|---|---|---|
| The cart is kept for the day | FR2.5 | Losing a cart by closing the page would lose orders |
| 5 wrong tries, then a 15-minute wait | FR4.7, FR10.5 | Makes guessing impractical, while allowing for typing mistakes |
| A lost connection is flagged within 30 seconds | FR5.5 | New orders would be missed |
| "Not delivered" can also be corrected by the administrator | FR6.6 | Riders can press the wrong button |
| Riders see their own cash total | FR8.2 | Lets both people agree on the amount at handover |
| Access ends within 1 minute of removal | FR10.2 | A former member of staff should not see customers' details |
| Safeguards when removing staff, and the administrator resets passwords | FR10.3, FR10.4 | Avoids deliveries with no rider, or an app that nobody can manage |
| Staff stay signed in for at least 12 hours | FR10.6 | The orders screen stays open all day |
| The speed targets must hold at least 95% of the time | NFR1, NFR2 | A target for every single visit cannot be met on a weak connection |
| No confirmed order is ever lost | NFR5 | Orders are accepted automatically, so customers rely on it |
| An alert within 5 minutes if ordering fails | NFR6 | NFR4 cannot be met if nobody notices |
| The list of browsers | NFR11 | Covers most phones without testing every one |

### Other Assumptions

- The app does not check that a mobile number is real, because text messages cost money. The administrator can call instead.
- Mobile numbers are Indian, and prices are in whole rupees.
- "First month" means the 30 days that start on launch day.
- The development team creates the first administrator's sign-in.
- Riders have a smartphone with internet and accept using it for work (Q9). The restaurant should confirm this with them.
- The administrator is near the computer during opening hours. FR5.3 and FR5.4 reduce the harm if not.

## Out of Scope

- Connecting to the till (Q1)
- Online or card payment, delivery charges, and tax added at checkout
- Customers cancelling in the app
- Text messages and phone notifications
- Recording that cash was handed over
- Checking distance on a map, and live tracking of the rider
- Customer accounts, past orders and reordering
- Item choices, and notes for the kitchen or rider
- Ratings, promotions, loyalty rewards and scheduled orders
- Sign-in for kitchen staff, languages other than English, and app store apps

## Open Questions

| Question | Who | Needed by |
|---|---|---|
| Does the law require the food licence number to be shown? | Product owner | Before launch |
| What must the privacy notice say, and how should a customer's request to delete their details be handled? | Product owner, with an adviser | Before NFR Requirements |
| Do tax or accounting rules require customers' details to be kept for longer than 90 days? | Product owner, with an accountant | Before NFR Requirements |
| How often is data backed up, and are details removed from backups too? | Development team | NFR Requirements |
| What counts as a serious security finding? | Both approvers | Before CI Pipeline |
| Can the live app and staging both fit within ₹1,000 a month? | Development team | Before hosting is chosen |
| Which PIN codes, opening hours and minimum order apply at launch? | Product owner, from the restaurant | Before launch |
| Who stands in for each approver, who breaks a tie, and who approves the designer's work? | Both approvers | Overdue from Ideation |
