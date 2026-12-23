# Scope Definition Questions

## Q1. [Product owner] Can the first version launch before the till connection works?

You want each app order sent to the till automatically, but the till's brand is unknown and its maker may refuse, charge or be slow. This decides whether the till can hold up the launch.

A. Yes: launch on time, with the administrator entering app orders into the till by hand until the connection is ready
B. No: the till connection must work before launch
C. Leave the connection to a later version, and plan on entering orders by hand
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] What should a customer need to do before placing an order?

Each order needs a name, a phone number and an address. This is about whether customers also need an account.

A. Nothing more: order as a guest with those details
B. Create an account and sign in
C. Order as a guest, with an optional account
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Which of these must the first version have? (select all that apply)

These are common in food ordering but were not in your description. Anything you don't pick is recorded as not needed for the first version.

A. Choices on an item, such as size, spice level or extras
B. A note for the kitchen or rider
C. Past orders, with a quick way to order the same again
D. None of these
X. Other (please specify)

[Answer]: D

## Q4. [Product owner] How should a delivery reach a rider?

Riders will mark orders as picked up, delivered and paid, but nothing yet says how a rider gets an order.

A. The administrator assigns each order to a rider
B. Riders see waiting orders and pick one themselves
C. There is only one rider at a time, so every order goes to them
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] Which safeguards must be in place at launch, given that every order is accepted automatically? (select all that apply)

Without them, the kitchen could receive orders it cannot fulfil. The detailed rules come later, in Requirements Analysis.

A. No orders outside opening hours, or while the restaurant pauses ordering
B. Sold-out items cannot be ordered
C. Only addresses inside the delivery area are accepted
D. The administrator can cancel an order, and the customer sees that it was cancelled
X. Other (please specify)

[Answer]: A, B, C, D

## Q6. [Product owner] What should be built first?

All of it is built before launch. The order decides what you see early and which problems surface early.

A. The riskiest part first: find out early whether the till connection works
B. The customer's journey first: menu, cart, checkout and tracking
C. The foundations first: menu management and access for staff
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Q7. [Product owner] If time runs short before the 3-month launch, what should give way first?

Deciding this now avoids a rushed decision later.

A. The till connection
B. Rider access: the administrator updates deliveries instead
C. Menu editing by the administrator: the developer changes the menu instead
D. Nothing: move the launch date instead
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Till: the first version can launch before the connection works, with the administrator entering app orders by hand until it is ready (Q1)
- Customers: order as a guest with a name, phone number and address; no accounts (Q2)
- Not needed in the first version: item choices, order notes, and past orders with reordering (Q3)
- Riders: the administrator assigns each order to a rider (Q4)
- Safeguards at launch: opening hours and a pause, sold-out items, delivery area, and cancellation by the administrator that the customer can see (Q5)
- Build order: the customer's journey first (Q6)
- If time runs short: the till connection gives way first (Q7)

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
