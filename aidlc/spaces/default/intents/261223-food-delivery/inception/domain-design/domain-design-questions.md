# Domain Design Questions

This step decides the app's main building blocks, what each one is responsible for, and which one owns each piece of information. It does not choose programming tools or hosting.

Q1 to Q3 settle three findings left open in the refined mockups review (R-02, R-04 and R-03), because they change what the app has to remember.

## Q1. [Architect] How should staff find orders from earlier days?

Today's design shows only active orders and those finished today, so an older order could not be opened or corrected.

A. The administrator can search by order number or date
B. The administrator can search by order number, date or the customer's mobile number
C. Past orders cannot be opened, and mistakes can be corrected only until 5 am
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Should pressing "Kitchen told" also count as "I have seen it"?

A. Yes: it stops the sound for that order, removes the customer's "please call" message, and counts as a response
B. No: "I have seen it" must always be pressed separately
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q3. [Architect] What should be recorded when a delivery fails because of the restaurant or the rider, such as a broken-down vehicle?

A. A third reason, "Problem on our side", with no warning against the customer
B. The same as A, but only the administrator can choose it
C. Cancel the order instead
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. [Architect] Should the app keep a record of who did what to each order, and when?

A. Yes: every step, with the person and the time, shown to the administrator on the order
B. Only the time of each step, without the person
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Architect] Should the app remember customers as people, or only keep their details on each order?

A. Only on each order. This fits ordering as a guest, and removing details after 90 days
B. Keep a record for each customer, found by mobile number, that links their orders
C. Leave it to the lead developer
X. Other (please specify)

[Answer]: A

## Q6. [Architect] Can one member of staff be both an administrator and a rider?

A. Yes: one sign-in can have both roles
B. No: each sign-in has one role. Someone who does both gets two sign-ins
C. Not yet defined
X. Other (please specify)

[Answer]: B

## Q7. [Architect] How should the app be divided into building blocks?

A. By job: Menu, Restaurant settings, Ordering, Delivery, and Staff, plus the customer and staff websites. Ordering looks after an order from start to finish
B. As A, but with Delivery joined to Ordering, so there are fewer blocks
C. As A, with more, smaller blocks, such as separate ones for the cart, reports and blocked numbers
D. Leave it to the lead developer
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- Past orders: the administrator can search by order number or date, and open or correct an older order (Q1)
- "Kitchen told" also counts as "I have seen it" (Q2)
- Failed deliveries get a third reason, "Problem on our side". Riders and administrators can choose it, and it records no warning against the customer (Q3)
- Order history: every step is kept with the person and the time, and shown to the administrator (Q4)
- Customers: their details are kept only on each order. There is no customer record (Q5)
- Staff: each sign-in has one role. Someone who does both jobs gets two sign-ins (Q6)
- Building blocks: Menu, Restaurant settings, Ordering, Delivery and Staff, plus the customer website and the staff website (Q7)

**Suggested by the architect, not asked**

- Ordering alone decides which step an order is at. Every other block asks it to make the change, so two people cannot leave an order in two different states
- Delivery records who has each order, the result and the cash collected
- The cart stays on the customer's phone. Ordering checks everything again when the order is placed
- Cash totals and the count of successful orders are worked out from the orders each time, so they cannot drift apart
- When staff are removed, their name stays in the history of past orders, but they can no longer sign in. Their username is not used again
- After 90 days, a customer's details and any typed cancellation reason are removed. The steps, times and staff names stay
- After a pause, a "Start taking orders" button restarts ordering. If an unseen order also stopped it, the app says that this order must be seen first

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
