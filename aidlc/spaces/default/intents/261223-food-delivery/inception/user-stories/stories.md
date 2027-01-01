# User Stories: Food Delivery App

Each story is one useful thing a person can do, small enough to build and test on its own. They come from `requirements.md` and your answers in `user-stories-questions.md`. The people are described in `personas.md`.

## How to Read This

- **US** numbers are stories. **AC** numbers are the checks that show a story is done. These numbers never change.
- **Covers** lists the requirements behind each story. R numbers are findings from the requirements review.
- **Needs** lists stories that must exist first. A developer can still test each story alone by using prepared data.

| Priority | Meaning | Stories |
|---|---|---|
| Must Have | Needed for launch | 35 |
| Should Have | Waits second, if time runs short: warnings and blocking | 2 |
| Could Have | Waits first, if time runs short: cash totals | 2 |
| Won't Have | Everything under "Out of Scope" in `requirements.md` | None written |

## Requirements Made Clearer Here

Your answers in this step close the gaps found in the requirements review. Where this document and `requirements.md` differ, this one counts.

| Requirement | What is now settled | Source |
|---|---|---|
| FR5.6, FR8.1, FR8.2 | A business day runs from 5 am to 5 am, India time. An active order stays on the screen until it is finished | Q1, R-01 |
| FR11.1 | The administrator marks test orders. An order counts on the business day it was delivered | Q2, R-01, R-02 |
| FR6.4, FR6.5, FR7.4 to FR7.6 | When two people act on one order, the first action saved counts | Q3, R-03 |
| FR6.7, FR6.8, FR3.8, FR8.1, FR8.2 | No longer needed for launch if time runs short | Q4, R-04 |
| FR6.8 | Blocked numbers appear in a list, with an unblock button | R-05 |
| FR10.2, FR10.4 | Usernames are unique, passwords have at least 8 characters, and the development team can reset the only administrator | R-06 |
| FR4.7, FR10.5 | The limit on wrong tries applies to one phone or computer, not to the order or the username | R-07 |
| FR7.1, NFR7 | A rider loses sight of a customer's details once the order is finished | Q7, R-08 |
| FR2.1, FR4.1, FR9.1 | Empty cart, lost connection, loading screens and photos over 5 MB each have a clear message | R-09 |
| Success measure | It changed from 50 orders placed to 50 delivered and paid. This adds to "Changes to Earlier Decisions" | R-10 |

## Checks for Every Story

A story is done only when these also hold:

- While a page loads, it shows an outline of the page, not a blank screen.
- If something fails, a message says what happened and what to do next.
- It works by keyboard and with a screen reader, to WCAG 2.1 level AA (NFR10).
- It works on the phones and browsers listed in NFR11.
- It meets the team's rules for tests, coverage and security checks in `team-practices.md` (NFR12).

## 1. Ordering

### US1.1 See whether the restaurant is open

As a customer, I want to see whether the restaurant is open, so that I know if I can order now.

**Priority:** Must Have | **Covers:** FR1.1, FR1.4, FR1.5 | **Needs:** none

- **AC1.1.1** Given the restaurant is open, when I follow the link on its existing website, then I see its name, today's closing time and a button to the menu.
- **AC1.1.2** Given it is closed, when I open the app, then I see the next opening time, and I can view the menu but not order.
- **AC1.1.3** Given ordering is paused, when I open the app, then it says so, and I can view the menu but not order.

### US1.2 Browse the menu

As a customer, I want to see dishes with photos and prices, so that I can choose what to eat.

**Priority:** Must Have | **Covers:** FR1.2, FR1.3 | **Needs:** none

- **AC1.2.1** Given the menu has dishes in groups, when I open it, then each dish shows once in its group, with its name, description, price and photo.
- **AC1.2.2** Given a dish has no photo, when I see it, then a plain panel shows its name.
- **AC1.2.3** Given a dish is sold out, when I see it, then it says "Sold out" and I cannot add it.

### US1.3 See the food licence number

As a customer, I want to see the restaurant's food licence number, so that I can trust that it is registered.

**Priority:** Must Have, only if the law requires it | **Covers:** FR1.6 | **Needs:** US1.1

- **AC1.3.1** Given the number must be shown, when I open the welcome page, then I see the number on the restaurant's licence.
- **AC1.3.2** Given it need not be shown, when I open the welcome page, then there is no empty label.

### US1.4 Fill and change the cart

As a customer, I want to add, change and remove dishes, so that my order is exactly what I want.

**Priority:** Must Have | **Covers:** FR2.1, FR2.2, FR2.5 | **Needs:** US1.2

- **AC1.4.1** Given a dish at ₹220 and two at ₹60 in my cart, when I open it, then the total is ₹340, delivery is shown as free, and no tax is added.
- **AC1.4.2** Given a dish is in my cart, when I change its quantity, then I can choose 1 to 20, and the total changes to match.
- **AC1.4.3** Given I remove the last dish, when I see the cart, then it says "Your cart is empty", with a button to the menu.
- **AC1.4.4** Given I close the page, when I reopen it on the same phone before the business day ends, then my cart is unchanged.

### US1.5 Know when my cart cannot be ordered

As a customer, I want to know what is stopping my order, so that I can fix it before I type my details.

**Priority:** Must Have | **Covers:** FR2.3, FR2.4 | **Needs:** US1.4

- **AC1.5.1** Given the minimum order is ₹200 and my total is ₹199, when I open the cart, then I cannot check out, and it says I need ₹1 more.
- **AC1.5.2** Given my total is exactly ₹200, when I open the cart, then I can check out.
- **AC1.5.3** Given a dish has sold out or left the menu since I added it, when I open the cart, then it is marked, and I must remove it to continue.
- **AC1.5.4** Given a price has changed, when I open the cart, then I see the new price and the new total.

### US1.6 Enter my delivery details

As a customer, I want to enter my details without an account, so that I can order quickly.

**Priority:** Must Have | **Covers:** FR3.1, FR3.2, FR3.3 | **Needs:** US1.4

- **AC1.6.1** Given I am at checkout, when I enter a name, a 10-digit mobile number, an address and a PIN code that is served, then my details are accepted. A landmark is optional.
- **AC1.6.2** Given a detail is missing or wrong, when I continue, then a message next to it says how to fix it, and everything I typed is kept.
- **AC1.6.3** Given my PIN code is not served, when I continue, then I am told so, and I can change it or call the restaurant.

### US1.7 Agree to how my details are used

As a customer, I want to know how my details are used, so that I can decide whether to share them.

**Priority:** Must Have | **Covers:** FR3.4 | **Needs:** US1.6

- **AC1.7.1** Given I am at checkout, when I see the consent box, then it is not ticked, and the privacy notice is one tap away.
- **AC1.7.2** Given I have not ticked it, when I press "Place order", then no order is placed, and I am told why.
- **AC1.7.3** Given I tick it and order, when the order is saved, then the date and time of my consent are saved with it.

### US1.8 Place one order

As a customer, I want my order placed once and confirmed at once, so that I know the food is coming.

**Priority:** Must Have | **Covers:** FR3.5, FR3.6, FR3.7, NFR5 | **Needs:** US1.5, US1.6, US1.7

- **AC1.8.1** Given my cart and details are valid, when I press "Place order", then I see "Order placed" and a number that no other order has.
- **AC1.8.2** Given I press the button twice, or my connection drops and I try again, when I look at my orders, then there is exactly one.
- **AC1.8.3** Given the restaurant closed or paused, a dish sold out, a price changed, the minimum rose or my PIN code was removed while I was typing, when I press "Place order", then no order is placed, I am told the reason, and my details are kept.
- **AC1.8.4** Given I was told that my order is placed, when the app restarts a moment later, then the order is still there and complete.

## 2. Following an Order

### US2.1 See my order's progress

As a customer, I want to see each step of my order, so that I know when to be ready with cash.

**Priority:** Must Have | **Covers:** FR4.1, FR4.3, FR4.4 | **Needs:** US1.8

- **AC2.1.1** Given my order is placed, when staff move it on, then the page shows Rider assigned, On its way or Delivered in turn, with the time of each, without reloading.
- **AC2.1.2** Given my order is not yet on its way, when I see the page, then a message explains that food preparation is not shown.
- **AC2.1.3** Given menu prices changed after I ordered, when I see the page, then my dishes, address and cash amount are as they were at checkout.
- **AC2.1.4** Given my connection is lost, when I see the page, then it shows the last known step, the time it was last updated, and that it may be out of date.

### US2.2 Know when my order will not arrive

As a customer, I want to be told if my order is cancelled or not delivered, so that I do not keep waiting.

**Priority:** Must Have | **Covers:** FR4.2, FR4.5 | **Needs:** US2.1

- **AC2.2.1** Given the restaurant cancels my order, when I see the page, then it says "Cancelled" and that nothing is owed.
- **AC2.2.2** Given the rider marks it as not delivered, when I see the page, then it says so, and asks me to call the restaurant.
- **AC2.2.3** Given I want to cancel, when I look at the page, then there is no cancel button, and it tells me to call.

### US2.3 Return to my order on the same phone

As a customer, I want my phone to remember my orders, so that I can check them without typing anything.

**Priority:** Must Have | **Covers:** FR4.6, FR4.8 | **Needs:** US2.1

- **AC2.3.1** Given I have two active orders, when I open the welcome page, then each is listed with a link to its status.
- **AC2.3.2** Given I am on the status page, when I choose the menu, then it opens, and my order is still listed on the welcome page.
- **AC2.3.3** Given my order is finished, when I open the welcome page, then it is no longer listed.

### US2.4 Find my order on another phone

As a customer, I want to find my order from another phone, so that I can still follow it if mine is not to hand.

**Priority:** Must Have | **Covers:** FR4.7, NFR7 | **Needs:** US2.1

- **AC2.4.1** Given I have the order number and the mobile number used, when I enter both, then I see the order's status.
- **AC2.4.2** Given either is wrong, when I search, then one message appears that does not say which.
- **AC2.4.3** Given 5 wrong tries in 15 minutes on this phone, when I try again, then this phone must wait 15 minutes, and other phones can still search.

### US2.5 Know if the restaurant has not responded

As a customer, I want to be told if nobody has seen my order, so that I can call instead of waiting.

**Priority:** Must Have | **Covers:** FR5.3 | **Needs:** US2.1, US3.1

- **AC2.5.1** Given nobody has seen my order, when 5 minutes have passed, then the page asks me to call the restaurant.
- **AC2.5.2** Given that message is showing, when the order is seen, then the message goes away.

### US2.6 Have my details removed

As a customer, I want my details removed when they are no longer needed, so that my privacy is protected.

**Priority:** Must Have | **Covers:** NFR9 | **Needs:** US1.8

- **AC2.6.1** Given my order finished 90 days ago, when the 90 days have passed, then my name, mobile number, address and landmark are removed, and the order can no longer be found with my number.
- **AC2.6.2** Given my details were removed, when the restaurant views the order, then its dishes, total and dates are still there.
- **AC2.6.3** Given my number is blocked, when 90 days pass, then only the number stays, until it is unblocked.

## 3. Running Orders

### US3.1 Never miss a new order

As an administrator, I want new orders to get my attention until I see them, so that no customer is forgotten.

**Priority:** Must Have | **Covers:** FR5.1, FR5.2, FR5.5 | **Needs:** US1.8, US5.6

- **AC3.1.1** Given I am on any administrator screen, when an order arrives, then a banner shows and a sound repeats until I press "I have seen it".
- **AC3.1.2** Given three new orders, when I press the button once, then only the oldest is marked as seen, the next one shows, and the sound carries on.
- **AC3.1.3** Given the computer blocks sound, when I open an administrator screen, then a warning tells me at once.
- **AC3.1.4** Given my connection is lost, when 30 seconds have passed, then a clear warning says that new orders may be missed.

### US3.2 Stop orders when nobody responds

As an administrator, I want new orders to stop if I cannot respond, so that customers do not order food that nobody will cook.

**Priority:** Must Have | **Covers:** FR5.4 | **Needs:** US3.1

- **AC3.2.1** Given an order has not been seen, when 10 minutes have passed, then new orders are refused, and customers see that ordering is paused.
- **AC3.2.2** Given ordering stopped this way, when every new order has been seen or cancelled, then it starts again.
- **AC3.2.3** Given I also paused ordering myself, when every new order has been seen, then it stays paused until I restart it.

### US3.3 Know what to do next

As an administrator, I want orders grouped by what they need, so that I always know the next thing to do.

**Priority:** Must Have | **Covers:** FR5.6, FR6.1, FR6.2 | **Needs:** US3.1

- **AC3.3.1** Given orders at different steps, when I open Orders, then each is in exactly one group: tell the kitchen, needs a rider, with a rider, or finished today.
- **AC3.3.2** Given I have told the kitchen, when I press "Kitchen told", then the order moves to "needs a rider".
- **AC3.3.3** Given an order placed at 11 pm is still active at 5 am, when the new business day starts, then it stays on the screen, and orders finished before 5 am leave "finished today".
- **AC3.3.4** Given an order is not marked as entered in the till, when I assign a rider, then I can, because the mark is only a reminder.

### US3.4 Give an order to a rider

As an administrator, I want to assign and change riders, so that each order has someone to deliver it.

**Priority:** Must Have | **Covers:** FR6.3, FR6.4 | **Needs:** US3.3, US5.7

- **AC3.4.1** Given the kitchen has been told, when I assign a rider, then the order joins their list, and the customer sees "Rider assigned".
- **AC3.4.2** Given the kitchen has not been told, when I open the order, then I cannot assign a rider.
- **AC3.4.3** Given the order is not picked up, when I change the rider, then it moves from one list to the other, and the customer's step stays the same.
- **AC3.4.4** Given the order is picked up, when I open it, then I cannot change the rider.

### US3.5 Cancel an order

As an administrator, I want to cancel an order, so that nobody cooks or delivers food that is not wanted.

**Priority:** Must Have | **Covers:** FR6.5 | **Needs:** US3.3

- **AC3.5.1** Given an active order, when I cancel it, then I must give a reason and confirm.
- **AC3.5.2** Given I confirm, when the customer and the rider look at it, then both see that it is cancelled.
- **AC3.5.3** Given it is already on its way, when I start to cancel, then an extra warning tells me so.

### US3.6 Correct a delivery marked by mistake

As an administrator, I want to undo a wrong "Delivered" or "Not delivered", so that the customer sees the truth and the cash adds up.

**Priority:** Must Have | **Covers:** FR6.6 | **Needs:** US4.3, US4.4

- **AC3.6.1** Given an order was marked as delivered by mistake, when I press "Not delivered yet", then the customer sees "On its way", and it returns to the rider's list with the customer's details.
- **AC3.6.2** Given it was marked as not delivered by mistake, when I press the same button, then the same happens.
- **AC3.6.3** Given cash totals are in use, when I undo a paid delivery, then its amount leaves the rider's total.

### US3.7 Avoid clashes between two people

As an administrator, I want the app to handle two people acting on one order, so that its status is never wrong.

**Priority:** Must Have | **Covers:** FR6.4, FR6.5, FR7.4, FR7.5, FR7.6 (R-03) | **Needs:** US3.4, US3.5, US4.3

- **AC3.7.1** Given I cancel an order, when the rider presses "Delivered and paid" or "Not delivered" a moment later, then the order stays cancelled, and the rider is told so and asked to call the restaurant if they have taken cash.
- **AC3.7.2** Given the rider's delivery is saved first, when I press cancel, then the order stays delivered, and I am told so.
- **AC3.7.3** Given I change the rider, when the first rider presses "I have picked it up" a moment later, then the order stays with the second rider, and the first is told so.

### US3.8 Be warned about a risky number

As an administrator, I want to know if a customer's earlier order was not delivered, so that I can call before cooking.

**Priority:** Should Have | **Covers:** FR6.7 | **Needs:** US3.3, US4.4

- **AC3.8.1** Given a number had an undelivered order in the last 90 days, when it orders again, then the order shows a warning, with the date and reason.
- **AC3.8.2** Given that order is more than 90 days old, was a test, or was corrected to delivered, when the number orders again, then there is no warning.

### US3.9 Block a number

As an administrator, I want to block a mobile number, so that fake orders do not waste food.

**Priority:** Should Have | **Covers:** FR6.8, FR3.8 | **Needs:** US3.3

- **AC3.9.1** Given I block a number, when it is used to order, then the order is refused, and the customer is asked to call, without being told about the block.
- **AC3.9.2** Given that number has an active order, when I block it, then that order carries on.
- **AC3.9.3** Given I open the list of blocked numbers, when I press "Unblock", then that number can order again. The list shows the date of each block.

### US3.10 Mark an order as a test

As an administrator, I want to mark practice orders, so that they do not count toward the goal.

**Priority:** Must Have | **Covers:** FR11.1 (R-02) | **Needs:** US3.3

- **AC3.10.1** Given any order, when I mark it as a test, then it is clearly labelled and left out of the count and of cash totals.
- **AC3.10.2** Given I marked one by mistake, when I remove the mark, then it counts again.

## 4. Delivering

### US4.1 See my deliveries

As a rider, I want to see my deliveries with everything I need, so that I can reach the customer with the right food.

**Priority:** Must Have | **Covers:** FR7.1, FR7.2, FR7.3, NFR7 | **Needs:** US3.4, US5.6

- **AC4.1.1** Given I am given an order, when my list is open, then it appears without reloading.
- **AC4.1.2** Given I open it, when I look at the details, then I see the customer's name, address and landmark, the dishes and the cash to collect, and I can call them or get directions.
- **AC4.1.3** Given an order belongs to another rider, when I open its web address, then I cannot see it.
- **AC4.1.4** Given an order is finished, when I look at it, then the customer's name, number, address and landmark are hidden.

### US4.2 Mark an order as picked up

As a rider, I want to mark an order as picked up, so that the customer knows it is coming.

**Priority:** Must Have | **Covers:** FR7.4, FR7.7 | **Needs:** US4.1

- **AC4.2.1** Given an order assigned to me, when I press "I have picked it up", then the customer sees "On its way".
- **AC4.2.2** Given I have no connection, when I press it, then I am told it was not saved, and I can try again.

### US4.3 Mark an order as delivered and paid

As a rider, I want to record that I delivered and was paid, so that the order is closed correctly.

**Priority:** Must Have | **Covers:** FR7.5, FR7.7 | **Needs:** US4.2

- **AC4.3.1** Given I press "Delivered and paid", when the app asks whether I collected ₹340, then the order is delivered only after I confirm.
- **AC4.3.2** Given my connection drops as I confirm, when I try again, then the delivery is recorded once.
- **AC4.3.3** Given an order is not picked up, when I open it, then I cannot mark it as delivered.

### US4.4 Mark an order as not delivered

As a rider, I want to record that a customer was absent or refused to pay, so that I can return without losing track of the order.

**Priority:** Must Have | **Covers:** FR7.6, FR7.7 | **Needs:** US4.2

- **AC4.4.1** Given I choose "Not delivered", when the screen opens, then it reminds me to call the customer and wait 10 minutes first.
- **AC4.4.2** Given I continue, when I save it, then I must choose "Customer absent" or "Refused to pay".
- **AC4.4.3** Given it is saved, when the customer and administrator look at it, then both see that it was not delivered, and no cash is recorded.

### US4.5 See my cash total

As a rider, I want to see how much cash I have collected today, so that I hand over the right amount.

**Priority:** Could Have | **Covers:** FR8.2 | **Needs:** US4.3

- **AC4.5.1** Given I collected ₹340 and ₹275 this business day, when I open my deliveries, then my total is ₹615.
- **AC4.5.2** Given a new business day starts at 5 am, when I open my deliveries, then my total is ₹0.

## 5. Managing the Restaurant

### US5.1 Add and edit dishes

As an administrator, I want to add and change dishes, so that the menu is always right.

**Priority:** Must Have | **Covers:** FR9.1, FR9.8 | **Needs:** US5.6

- **AC5.1.1** Given I enter a name, group and price above zero, when I save, then customers see the dish the next time a page loads.
- **AC5.1.2** Given a name, group or price is missing, when I save, then it is not saved, and I am told what is missing.
- **AC5.1.3** Given a photo is larger than 5 MB, when I add it, then it is refused, and the message gives the limit.
- **AC5.1.4** Given I have changes that are not saved, when I leave, then I am asked to confirm.

### US5.2 Take dishes off sale

As an administrator, I want to mark dishes as sold out or remove them, so that nobody orders what we cannot cook.

**Priority:** Must Have | **Covers:** FR9.2, FR9.3 | **Needs:** US5.1

- **AC5.2.1** Given a dish is available, when I press "Sold out" once, then no new order can include it. "Back on" reverses this.
- **AC5.2.2** Given I take a dish off the menu, when I confirm, then customers no longer see it, and past orders still show it.

### US5.3 Set opening hours

As an administrator, I want to set hours for each day, so that orders arrive only when we can cook.

**Priority:** Must Have | **Covers:** FR9.4, FR9.8 | **Needs:** US5.6

- **AC5.3.1** Given Monday is 11:00 am to 10:30 pm, when a customer orders at 10:29 pm, then it is accepted. At 10:30 pm it is refused.
- **AC5.3.2** Given Friday is 6:00 pm to 1:00 am, when a customer orders at 12:30 am on Saturday, then it is accepted.
- **AC5.3.3** Given a day is marked as closed, when a customer tries to order, then it is refused, and the next opening time shows.

### US5.4 Pause ordering

As an administrator, I want to pause new orders, so that the kitchen can catch up.

**Priority:** Must Have | **Covers:** FR9.5 | **Needs:** US5.6

- **AC5.4.1** Given ordering is on, when I press "Pause", then new orders are refused at once, and active orders carry on.
- **AC5.4.2** Given I paused it, when I restart it during opening hours, then customers can order again.

### US5.5 Set the delivery area and minimum order

As an administrator, I want to set the PIN codes served and the smallest order, so that each delivery is worth making.

**Priority:** Must Have | **Covers:** FR9.6, FR9.7, FR9.8 | **Needs:** US5.6

- **AC5.5.1** Given I add a PIN code, when a customer uses it, then it is accepted from the next order. When I remove it, it is refused.
- **AC5.5.2** Given I enter a PIN code without exactly 6 digits, when I save, then it is refused, and I am told why.
- **AC5.5.3** Given I set the minimum to zero, when a customer orders any amount, then it is accepted.

### US5.6 Sign in

As a member of staff, I want my own sign-in, so that only the right people see orders and customers' details.

**Priority:** Must Have | **Covers:** FR10.1, FR10.5, FR10.6, NFR7 | **Needs:** none. The development team creates the first administrator

- **AC5.6.1** Given my username and password are right, when I sign in, then an administrator sees Orders, and a rider sees My deliveries.
- **AC5.6.2** Given I am a rider or not signed in, when I open an administrator screen by its web address, then I cannot see it.
- **AC5.6.3** Given 5 wrong tries in 15 minutes on this device, when I try again, then this device must wait 15 minutes, and the message does not say whether the username exists.
- **AC5.6.4** Given I signed in less than 12 hours ago, when I use the app, then I am still signed in. When a sign-in ends, the screen says so clearly.

### US5.7 Add and remove staff

As an administrator, I want to add and remove people, so that only current staff have access.

**Priority:** Must Have | **Covers:** FR10.2, FR10.3 | **Needs:** US5.6

- **AC5.7.1** Given I enter a new username, a role and a first password of at least 8 characters, when I save, then that person can sign in.
- **AC5.7.2** Given the username is already used, when I save, then it is refused, and I am asked for another.
- **AC5.7.3** Given I remove someone who is signed in, when 1 minute has passed, then they can no longer see or do anything.
- **AC5.7.4** Given someone is the last administrator or a rider with active deliveries, when I try to remove them, then I am told why I cannot, and what to do first.

### US5.8 Reset a password

As an administrator, I want to set a new password for someone, so that they can get back to work.

**Priority:** Must Have | **Covers:** FR10.4 | **Needs:** US5.7

- **AC5.8.1** Given someone forgot their password, when I set a new one of at least 8 characters, then it works, and the old one stops at once.
- **AC5.8.2** Given the only administrator is locked out, when they ask the development team, then the team can reset the password by following written steps.

### US5.9 See riders' cash totals

As an administrator, I want each rider's cash total for the day, so that I can check what they hand over.

**Priority:** Could Have | **Covers:** FR8.1 | **Needs:** US4.3

- **AC5.9.1** Given a rider has two paid deliveries of ₹340 and ₹275 this business day, when I open cash totals, then I see 2 deliveries and ₹615.
- **AC5.9.2** Given a delivery made at 1 am, when I look before 5 am, then it is in the same day's total as the evening before.

### US5.10 Count successful orders

As an administrator, I want to count delivered and paid orders between two dates, so that the restaurant knows whether the app is working.

**Priority:** Must Have | **Covers:** FR11.1 | **Needs:** US4.3, US3.10

- **AC5.10.1** Given I choose a start and end date, when I see the count, then it includes every order delivered and paid on those business days, with both dates included.
- **AC5.10.2** Given some orders are tests, cancelled or not delivered, when I see the count, then they are left out.

## Story Order and Dependencies

```text
US1.2 menu --> US1.4 cart --> US1.6 details --> US1.8 place order
                                                    |
                              +---------------------+
                              v                     v
                       US2.1 follow order    US3.1 new order alert
                                                    |
                                                    v
                                             US3.3 what to do next
                                                    |
                                                    v
                                             US3.4 assign a rider
                                                    |
                                                    v
                                             US4.1 my deliveries
                                                    |
                                                    v
                                             US4.2, US4.3 deliver
```

US5.6 (sign in) comes before every staff story. Delivery Planning decides the final build order and the launch boundary.

## Quality of the Stories

| Quality | How it is met |
|---|---|
| Independent | Each story can be tested with prepared data. An order still has a natural sequence, so "Needs" shows it |
| Negotiable | Stories say what a person needs, and leave the design to later steps |
| Valuable | Each one names its benefit |
| Estimable | No story depends on an unknown outside system, now that the till connection is dropped |
| Small | Each has 2 to 4 checks. The developers have not confirmed the 1 to 3 day size |
| Testable | Every check has a clear pass or fail |

## Open Points

| Point | Who | Needed by |
|---|---|---|
| Only the product manager wrote these stories. The designer and developers have not commented | Lead developer and designer | Written approval |
| Whether the food licence number must be shown (US1.3) | Product owner | Before launch |
| The privacy notice's wording, and requests to delete details early (US1.7, US2.6) | Product owner, with an adviser | Before NFR Requirements |
| Whether tax rules need details kept beyond 90 days (US2.6) | Product owner, with an accountant | Before NFR Requirements |
| New screens and fields are not in the mockups yet: Staff, blocked numbers, cash totals, order count, test mark, PIN codes, minimum order and "Not delivered" | Both approvers | Refined Mockups |
