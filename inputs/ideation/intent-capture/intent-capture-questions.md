# Intent Capture Questions

## Sources

- [desc] Initial description: "I want to build a food delivery app that lets people browse menu items, add items to cart, manage cart and proceed to checkout that allows them to pay in cash when the food gets delivered. While doing so, they should be able to track the status of their order"
- [scope] Workflow-selected scope: `feature`.

## Q1. [Product owner] Whose food does the app sell?

Your description mentions menu items but not whose menu it is. This decides whether customers see one menu or choose a restaurant first.

A. One restaurant or kitchen, with a single menu
B. One brand with several branches
C. A marketplace of many independent restaurants
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] What main problem should the app solve?

This becomes the problem statement that later decisions are checked against.

A. Customers have no easy way to order online today (for example, they phone or walk in)
B. Orders already come through third-party delivery apps, and the business wants its own channel
C. Customers without cards or online payment are left out, so cash on delivery is the main draw
D. Not yet defined
X. Other (please specify)

[Answer]: C, A

## Q3. [Product owner] Who are the main customers?

This shapes the ordering experience and who we design for first.

A. The general public in a local delivery area
B. A closed group, such as a campus, office or housing community
C. Existing regulars of a restaurant that is already operating
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q4. [Product owner] Why build this now?

The reason affects how much to build first and how quickly it matters.

A. A new business or product idea to launch
B. An existing business wants to grow or cut costs
C. A learning, practice or portfolio project
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Q5. [Product owner] How will you know the first version is a success?

Pick what matters most. If you have a target number and date, add it in your own words.

A. Customers can complete an order from menu to cash payment without help
B. A target number of orders or repeat customers
C. Fewer phone orders, order mistakes or "where is my order?" calls
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Q6. [Product owner] Besides customers, who needs to use the first version? (select all that apply)

Order tracking only works if someone updates each order's status, so this decides whether staff need screens too.

A. Restaurant or kitchen staff, to accept orders and update their status
B. Delivery riders, to mark orders as picked up, delivered and paid in cash
C. An administrator, to manage the menu, prices and orders
D. None: customers only, with statuses simulated or updated behind the scenes
E. Not yet defined
X. Other (please specify)

[Answer]: B, C

## Q7. [Product owner] What should this first version leave out? (select all that apply)

You already chose the feature workflow. This is only about what the product itself should not do yet.

A. Online or card payment (cash on delivery only)
B. Live map tracking of the rider (order status steps only)
C. Ratings, reviews, promotions and loyalty rewards
D. Scheduled or advance orders
E. None: nothing is ruled out yet
X. Other (please specify)

[Answer]: A, B, C, D

## Q8. [Product owner] Who decides scope and priorities, and does anyone need regular updates?

This identifies who approves each step and whether progress reports are needed.

A. I decide alone, and no regular updates are needed
B. I decide, with input from teammates or stakeholders (please name their roles)
C. Someone else decides, or a group decides together (please name their roles)
D. Not identified
X. Other (please specify)

[Answer]: X. We will discuss this in the team formation step

## Q9. [Product owner] What order volume would count as success?

You chose order volume as the main measure of success (Q5). It needs a number and a date before anyone can check it, or a plan for setting them.

A. I have a target number and date (please give them)
B. Measure today's orders first, then set a target
C. Track the share of regulars who order through the app, with the target set later
D. Not yet defined
X. Other (please specify)

[Answer]: A. 50 app orders in the first month of launch

## Q10. [Product owner] Who accepts an order and updates it before the rider picks it up?

You chose riders and an administrator but not kitchen staff (Q6). Riders can only update an order from pickup onwards, so someone else has to cover "accepted" and "being prepared".

A. The administrator does it, on the kitchen's behalf
B. Nobody: orders are accepted automatically, and customers see no kitchen steps
C. Kitchen staff should have their own access after all
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- Food: one restaurant with a single menu (Q1)
- Problem: customers who prefer cash are left out, and there is no easy way to order online today (Q2)
- Main customers: existing regulars of the restaurant (Q3)
- Why now: an existing business wants to grow or cut costs (Q4)
- Success: order volume, with a target of 50 app orders in the first month of launch (Q5, Q9)
- Other users: delivery riders and an administrator (Q6)
- Order acceptance: automatic, and customers see no kitchen steps (Q10)
- Left out of the first version: online or card payment, live map tracking of the rider, ratings, reviews, promotions and loyalty rewards, and scheduled or advance orders (Q7)
- Who decides scope and priorities, and who needs updates: to be discussed in the team formation step (Q8)

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct

## Assumption Confirmation

- Open question: how the kitchen learns about a new order. Orders are accepted automatically and kitchen staff have no access of their own, so another way is needed. To be settled in Requirements Analysis. [assumption]

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: A. Accept assumptions
