# User Flow: Food Delivery App

How people move through the screens in `wireframes.md`. It follows `intent-statement.md`, `scope-document.md` and `intent-backlog.md`.

## Customer: From Hunger to Food

The usual path, when nothing goes wrong.

```text
+------------------------------+
| C1 Welcome                   |
+------------------------------+
               |
               v
+------------------------------+
| C2 Menu: add dishes          |
+------------------------------+
               |
               v
+------------------------------+
| C3 Cart: check and change    |
+------------------------------+
               |
               v
+------------------------------+
| C4 Checkout: name, address   |
+------------------------------+
               |
               v
+------------------------------+
| C5 Status: Order placed      |
+------------------------------+
               |
               v
+------------------------------+
| C5 Status: Rider assigned    |
+------------------------------+
               |
               v
+------------------------------+
| C5 Status: On its way        |
+------------------------------+
               |
               v
+------------------------------+
| C5 Status: Delivered         |
+------------------------------+
```

### When Something Goes Wrong

| Where | What happens | What the customer can do |
|---|---|---|
| C1, C2 | Restaurant is closed or paused | View the menu, and see when it opens |
| C2, C3 | A dish has sold out | Remove it and carry on |
| C4 | Address is outside the delivery area | Change the address, or call the restaurant |
| C4 | Connection is lost while ordering | Try again without ordering twice |
| C5 | The restaurant cancels | See that it is cancelled and nothing is owed |
| C5 | Page is closed | Reopen it on the same phone, or use C6 on another |

## Administrator and Rider: From Order to Cash

The last column shows when the customer's status changes.

| Step | Who | Screen | Action | Customer sees |
|---|---|---|---|---|
| 1 | Customer | C4 | Places the order, accepted automatically | Order placed |
| 2 | Administrator | Any administrator screen | Hears the sound and presses "I have seen it" | No change |
| 3 | Administrator | A1 or A2 | Tells the kitchen and presses "Kitchen told", then enters the order in the till | No change |
| 4 | Administrator | A1 or A2 | Assigns a rider, which is possible only after "Kitchen told" | Rider assigned |
| 5 | Rider | R1, R2 | Presses "I have picked it up" | On its way |
| 6 | Rider | R2 | Collects the cash, presses "Delivered and paid" and confirms | Delivered |

Once the till is connected (B-10), the retyping in step 3 goes away.

**The weak point is steps 2 and 3.** If the administrator is away from the computer, the order is not cooked, but the customer still sees "Order placed". On return, the order still stands out under "Tell the kitchen".

If a rider marks an order as delivered by mistake, the rider calls the restaurant and the administrator presses "Not delivered yet" on A2. The customer sees "On its way" again, and the order returns to the rider's list.

## How the Screens Are Organized

```text
Customer website
|
+-- C1 Welcome
|   |
|   +-- C2 Menu
|   |   |
|   |   +-- C3 Cart
|   |       |
|   |       +-- C4 Checkout
|   |           |
|   |           +-- C5 Order status
|   |
|   +-- C6 Find my order
|       |
|       +-- C5 Order status
|
Staff
|
+-- S1 Staff sign-in
    |
    +-- Administrator
    |   |
    |   +-- A1 Orders
    |   |   |
    |   |   +-- A2 Order details
    |   |
    |   +-- A3 Menu
    |   |   |
    |   |   +-- A5 Add or edit a dish
    |   |
    |   +-- A4 Hours and delivery area
    |
    +-- Rider
        |
        +-- R1 My deliveries
            |
            +-- R2 Delivery details
```

## What Matters Most on Each Screen

| Screen | First thing to notice | Main action |
|---|---|---|
| C1 Welcome | The restaurant, and whether it is open | See the menu |
| C2 Menu | Dish photos and prices | Add |
| C3 Cart | Total to pay in cash | Check out |
| C4 Checkout | What to fill in | Place order |
| C5 Order status | The current step | None; call if there is a problem |
| C6 Find my order | The two details needed | Find order |
| A1 Orders | New orders, and orders the kitchen has not been told about | Kitchen told, then Assign rider |
| A2 Order details | What to cook and where it goes | Assign |
| A3 Menu | What is available | Sold out |
| A4 Hours and delivery area | Today's hours | Save |
| A5 Add or edit a dish | Photo, name and price | Save |
| R1 My deliveries | The next delivery | Open |
| R2 Delivery details | Address and cash to collect | Picked up, then delivered |

## Coverage of the Backlog

| Backlog item | Screens |
|---|---|
| B-01 Browse the menu | C1, C2 |
| B-02 Cart | C2, C3 |
| B-03 Checkout | C4 |
| B-04 Track an order | C5, C6 |
| B-05 See, pass on and cancel orders | A1, A2 |
| B-06 Assign riders and deliver | A1, A2, R1, R2 |
| B-07 Manage the menu | A3, A5 |
| B-08 Hours, pausing and delivery area | A1, A4, and the checks in C1, C2 and C4 |
| B-09 Link from the existing website, and licence number | C1. The link itself is on the existing website |
| B-10 Send orders to the till | No new screen; it removes the till tick from A1 and A2 |
