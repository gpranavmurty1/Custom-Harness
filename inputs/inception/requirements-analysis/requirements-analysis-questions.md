# Requirements Analysis Questions

Already settled, so not asked again: one restaurant, guest ordering, cash on delivery only, automatic acceptance, four customer steps, English only, the administrator assigns riders, a repeating sound for new orders, a running cost of at most about ₹1,000 a month, and launch by 23 March 2027.

## Q1. [Product manager] What do you know about the restaurant's till so far? The plan is for the till's maker to be asked about connecting before this step finishes.

A. The brand is known, and the maker has been asked
B. The brand is known, but the maker has not been asked yet
C. The brand is not known yet
D. The restaurant would rather drop the till connection from the first version
X. Other (please specify)

[Answer]: D

## Q2. [Product manager] How should the app decide whether an address is inside the delivery area?

A. By PIN code. The administrator lists the PIN codes served, and the customer enters theirs
B. By named neighbourhood. The customer picks theirs from a list the administrator keeps
C. By distance from the restaurant. This needs a map service, which may add cost
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q3. [Product manager] Will there be a delivery charge or a minimum order? The administrator could change the amounts at any time.

A. Neither
B. A fixed delivery charge, with no minimum order
C. A minimum order, with free delivery
D. Both a fixed delivery charge and a minimum order
X. Other (please specify)

[Answer]: C

## Q4. [Product manager] Are the menu prices the full amount the customer pays, with tax included?

A. Yes, menu prices include all taxes
B. No, tax is added to the total at checkout
C. Not known yet. The restaurant needs to confirm
X. Other (please specify)

[Answer]: A

## Q5. [Product manager] What should happen when a customer is not there, or refuses to pay?

A. The rider calls the customer and waits 10 minutes, then marks the order as not delivered with a reason and brings the food back
B. The rider calls the restaurant, and the administrator decides and closes the order as not delivered
C. The rider leaves at once and marks the order as not delivered
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q6. [Product manager] How should the restaurant guard against fake orders, or customers who refused to pay before?

A. The administrator can block a phone number, and the app refuses orders from it
B. The app warns the administrator when a phone number has an earlier undelivered order, so they can call first
C. Both: a warning, and the option to block
D. Nothing in the first version
X. Other (please specify)

[Answer]: C

## Q7. [Product manager] Can customers cancel an order themselves?

A. No. They call the restaurant, and the administrator cancels it
B. Yes, in the app, until the kitchen has been told
C. Yes, in the app, within a few minutes of ordering
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q8. [Product manager] What should happen if nobody at the restaurant responds to a new order? The sound repeats, but the administrator may be away from the computer.

A. After 5 minutes, the customer's page asks them to call the restaurant
B. After 10 minutes, the app stops taking new orders until someone responds
C. Both of these
D. The repeating sound is enough
X. Other (please specify)

[Answer]: C

## Q9. [Product manager] What will riders use to see their deliveries?

A. Their own smartphones with internet
B. Phones provided by the restaurant
C. Some riders have no smartphone, so they need another way
D. Not known yet
X. Other (please specify)

[Answer]: A

## Q10. [Product manager] How should a rider find out about a new delivery?

A. The administrator tells them in person or by phone, and the delivery also appears in their list
B. A notification on their phone, even when the page is closed. Free to send, but it does not work reliably on every phone
C. A text message. This adds a cost for each message and needs sender registration
D. Both A and B
X. Other (please specify)

[Answer]: A

## Q11. [Product manager] How should the administrator and riders sign in?

A. Each person has their own username and password
B. Each person has their own phone number and PIN
C. Riders share one sign-in, and the administrator has another
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q12. [Product manager] Who adds and removes riders and other staff? This needs a new screen if the restaurant does it.

A. The administrator, on a new Staff screen in the app
B. The development team, when the restaurant asks
C. Only the restaurant's owner, with a separate kind of access
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q13. [Product manager] How should cash handed over by riders be tracked?

A. The app shows each rider's cash total for the day, and the handover happens outside the app
B. The app shows the total, and the administrator also marks it as received
C. Entirely outside the app
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q14. [Product manager] Which orders count toward the goal of 50 in the first month?

A. Only orders that were delivered and paid
B. All orders placed, except test orders
C. All orders placed, except cancelled and test orders
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q15. [Product manager] How long should customers' names, phone numbers and addresses be kept after an order is finished?

A. 30 days
B. 90 days
C. 1 year
D. Not known yet. Check with an adviser or accountant first
X. Other (please specify)

[Answer]: B

## Q16. [Product manager] About how many delivery orders does the restaurant get in its busiest hour today, from all channels?

A. Fewer than 10
B. 10 to 30
C. More than 30
D. Not known yet
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- Till: no connection in the first version, so orders are entered in the till by hand. This replaces the earlier plan (Q1)
- Delivery area: the administrator lists the PIN codes served, and customers enter theirs (Q2)
- Price: free delivery, a minimum order set by the administrator, and menu prices that include all taxes (Q3, Q4)
- Customer absent or refuses to pay: the rider calls, waits 10 minutes, then marks the order as not delivered with a reason and brings the food back (Q5)
- Fake orders: the administrator is warned about a number with an earlier undelivered order, and can block a number (Q6)
- Cancelling: customers call the restaurant, and only the administrator cancels (Q7)
- No response to a new order: after 5 minutes the customer is asked to call, and after 10 minutes new orders stop until someone responds (Q8)
- Riders: they use their own phones, the administrator tells them directly about a delivery, and it also appears in their list (Q9, Q10)
- Staff: each person has their own username and password, and the administrator adds and removes people on a new Staff screen (Q11, Q12)
- Cash: the app shows each rider's total for the day, and the handover happens outside the app (Q13)
- Goal: only delivered and paid orders count toward the 50 (Q14)
- Customer details: kept for 90 days after an order is finished (Q15)
- Busiest hour today: fewer than 10 delivery orders (Q16)

**Defaults suggested by the product manager, not asked**

- A blocked phone number is kept until it is unblocked, even after 90 days. Order records stay after 90 days without the customer's details
- "I have seen it" covers one order at a time, and the oldest order is shown first
- The customer's waiting message stays until "On its way", because a rider can be assigned before the food is ready
- A customer can have more than one active order, and the welcome page lists each one
- Customers can order 1 to 20 of each dish
- Speed: pages show their main content within 3 seconds on a 4G phone, and a status change shows within 15 seconds
- Busy times: the app handles 30 orders an hour, three times today's busiest hour
- Reliability: the app works 99.5% of the restaurant's opening hours, measured over 30 days
- Accessibility: WCAG 2.1 level AA, a widely used standard

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
