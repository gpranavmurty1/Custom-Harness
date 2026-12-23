# Scope Document: Food Delivery App

Built from `intent-statement.md`, `feasibility-assessment.md`, `constraint-register.md` and the confirmed answers in `scope-definition-questions.md`. Sources are shown as I-Q (intent questions), F-Q (feasibility questions), S-Q (scope questions) and C (constraint register).

## Goal

Let one restaurant's regulars order food from their phones, pay in cash on delivery and follow their order. Success is 50 app orders in the first month of launch (I-Q9).

## Smallest Version Worth Launching

A regular opens the website, picks dishes, places a cash order as a guest and sees its status until it arrives. Behind that, the administrator passes the order to the kitchen by hand and assigns a rider, and the rider marks it as picked up, delivered and paid. This works without the till connection (S-Q1).

## In Scope for the First Version

| Area | Included | Source |
|---|---|---|
| Customer | Browse one restaurant's menu on a phone-friendly website | Description, I-Q1, F-Q1 |
| Customer | Add items to a cart, and change or remove them | Description |
| Customer | Check out as a guest with a name, phone number and address, paying cash on delivery | Description, S-Q2 |
| Customer | Track the order's status, including when it is cancelled | Description, S-Q5 |
| Administrator | Manage the menu and prices, and mark items as sold out | I-Q6, S-Q5 |
| Administrator | See new orders, pass them to the kitchen, assign a rider and cancel an order | I-Q6, S-Q1, S-Q4, S-Q5 |
| Administrator | Stop orders outside opening hours, or pause ordering | S-Q5 |
| Administrator | Accept only addresses inside the delivery area | S-Q5 |
| Rider | See assigned orders, and mark them as picked up, delivered and paid in cash | I-Q6, S-Q4 |
| Till | Send each app order to the till automatically. Launch does not wait for this, and it gives way first if time runs short | F-Q9, S-Q1, S-Q7 |
| Existing website | A link from the current website or online menu to the app | F-Q10 |
| Legal | A privacy notice and consent, and the food licence number if it is required | C-10, C-12 |

## Out of Scope for the First Version

| Left out | Source |
|---|---|
| Online or card payment | I-Q7 |
| Live map tracking of the rider | I-Q7 |
| Ratings, reviews, promotions and loyalty rewards | I-Q7 |
| Scheduled or advance orders | I-Q7 |
| Customer accounts | S-Q2 |
| Item choices such as size, spice level or extras. Each variation has to be its own menu item | S-Q3 |
| Notes for the kitchen or rider | S-Q3 |
| Past orders and reordering | S-Q3 |
| Separate access for kitchen staff | I-Q6 |
| Apps from the Apple or Google stores | F-Q1 |

## How an Order Creates Value

This is the value stream, from hunger to payment. The likely wait or weak point in each step shows where to be careful.

| Step | Who | What happens | Likely weak point |
|---|---|---|---|
| 1. Choose | Customer | Opens the link, browses and fills the cart | Regulars must know the website exists |
| 2. Order | Customer | Enters details and places a cash order, which is accepted automatically | Wrong phone number or address |
| 3. Pass on | Administrator, later the till | Gives the order to the kitchen | **The order waits until the administrator notices it** |
| 4. Prepare | Kitchen | Cooks the order, outside the app | The customer sees no progress during this step |
| 5. Assign | Administrator | Assigns a rider | No rider free |
| 6. Deliver | Rider | Picks up, delivers and collects cash | Customer absent or refuses to pay |

## Scope Against Time and Money

- The first version is small enough to be plausible in about 3 months, but this cannot be confirmed until the team is known. The till connection is the agreed first cut (S-Q7).
- The running cost ceiling of about ₹1,000 a month (F-Q11) favours leaving out text messages. How customers and staff are told about changes is to be settled in Requirements Analysis.

## Open Points for Requirements Analysis

- How the administrator is alerted to a new order quickly enough, since every order depends on it.
- Which status steps the customer sees, given that preparation happens outside the app.
- How a guest gets back to their order's status page.
- What happens when a customer is absent or refuses to pay.
- Which orders count toward the target of 50.
