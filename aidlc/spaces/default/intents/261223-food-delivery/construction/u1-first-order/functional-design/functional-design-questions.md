# Functional Design Questions: U1 First Order

U1 is the smallest version of the app that runs the whole way through: one order goes from the customer to "Delivered and paid", with real staff sign-in. Most of its rules are already settled in the requirements, stories and contracts. These four points are still open, and the product owner is the right person to decide them.

## Q1. [Architect] What should order numbers look like?

Customers read the number out on the phone, and staff use it to find the order. No two orders may ever share one. A number alone never opens an order.

A. Short and counting up: 1001, 1002, 1003. Easy to say, and later orders have higher numbers. A customer who orders twice could guess how many orders came in between
B. Short and mixed: 4827, 1093, 7715. Hides how many orders there are, but the order of the numbers means nothing to staff
C. With the date: 1801-07 is the seventh order on 18 January. Shows the day, but is longer to say
X. Other (please specify)

[Answer]: A

## Q2. [Architect] What should a rider see after an order is finished?

The customer's name, number, address and landmark are hidden as soon as an order is finished (AC4.1.4). This is about the rest.

A. The order number, result, time and cash amount, until 5 am. This helps the rider check the cash before handing it over
B. Nothing. The order leaves the list at once
X. Other (please specify)

[Answer]: A

## Q3. [Architect] When should a staff sign-in end by itself?

It must last at least 12 hours (FR10.6). If it ends during service, the administrator could miss new orders.

A. At 5 am, once at least 12 hours have passed. It never ends during the evening, and people sign in about once a day
B. Exactly 12 hours after signing in. Simple, but someone who signs in at 9 am is signed out at 9 pm
C. After 7 days. Fewer sign-ins, but a lost phone stays signed in for longer, until an administrator resets the password
X. Other (please specify)

[Answer]: A

## Q4. [Architect] What if the administrator presses "Kitchen told" by mistake?

The approved list of moves has no way back from "Kitchen told".

A. Nothing in the app. The administrator tells the kitchen straight away, so the mark becomes true
B. Ask "Have you told the kitchen?" before saving. Prevents most mistakes, but adds a press to every order
C. Allow it to be undone until a rider is assigned. This adds a move to the approved contracts, so the lead developer has to agree
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- Order numbers are short and count up: 1001, 1002, 1003 (Q1)
- After an order is finished, its rider still sees the number, result, time and cash amount until 5 am, but nothing about the customer (Q2)
- A staff sign-in ends at the first 5 am after at least 12 hours. Someone who signs in at 9 am is signed out at 5 am the next day. Someone who signs in at 6 pm is signed out at 5 am the day after next (Q3)
- "Kitchen told" cannot be undone. If it was pressed by mistake, the administrator tells the kitchen straight away (Q4)

**Suggested by the architect, not asked**

- When an order is saved, the app asks the menu for each dish's name, price and whether it can be ordered. U1 answers from its fixed dishes, and U2's real menu takes over later (contract finding R-01)
- U1 lists every piece of information in the answers that several units share: menu, restaurant details, order list, single order and rider's deliveries (R-02)
- The app remembers every rider who had an order. A rider whose order was cancelled or given to someone else sees only its number and what happened (R-03)
- Every mark on an order, such as "seen", also goes into its history. So does the removal of a customer's details (R-04)
- Pressing "Try again" never adds the same dish or person twice (R-05)
- A page left open since before an update is told to reload, and a person whose sign-in has ended is told to sign in again (R-06)
- The earlier documents still missing from the list of changes are added to it (R-09)
- Every page in U1 says "Test version. Do not enter real details". The line goes when the app is ready for real customers
- A rider can have several orders at once, with the oldest first. A person can be signed in on more than one device
- The app's code goes in a folder called `food-delivery-app`

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
