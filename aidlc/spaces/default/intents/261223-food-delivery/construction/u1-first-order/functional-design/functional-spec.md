# How It Works: U1 First Order

What happens, step by step, when one order goes from a customer to "Delivered and paid". This document decides the order of events and the steps an order can be at. The rules (BR numbers) are in `rules.md`, what the app remembers is in `entities.md`, and the screens are in `frontend-components.md`.

It follows `unit-of-work.md`, `unit-of-work-story-map.md`, `stories.md`, `requirements.md`, `components.md`, `contract-summary.md` and the answers in `functional-design-questions.md` (Q numbers).

**In short**

- One customer, one administrator and one rider can take a made-up order from start to finish.
- Every step an order can ever be at is built now, including those whose buttons come later.
- Trying again never makes a second order or records a delivery twice.
- This design closes seven of the nine open findings from the contracts review: R-01 to R-06 and R-09. R-07 and R-08 stay open for the product owner, before U5 and U6 are designed.

## Stories in This Unit

| Story in `stories.md` | What U1 builds | Left for |
|---|---|---|
| US5.6 Sign in | All of it | None |
| US1.8 Place one order | One order, confirmed at once and never lost | U4: every reason for refusal |
| US2.1 See my order's progress | All of it | None |
| US3.4 Give an order to a rider | Giving it to the first rider | U7: changing the rider |
| US4.1 See my deliveries | All of it | None |
| US4.2 Mark an order as picked up | All of it | None |
| US4.3 Mark an order as delivered and paid | All of it | None |

## The Steps of an Order

This section is the source of truth for order steps.

```mermaid
stateDiagram-v2
    [*] --> placed: placeOrder
    placed --> kitchenTold: tellKitchen
    kitchenTold --> riderAssigned: assignRider
    riderAssigned --> riderAssigned: changeRider
    riderAssigned --> onItsWay: pickUp
    onItsWay --> onItsWay: changeRider
    onItsWay --> delivered: deliver
    onItsWay --> notDelivered: failDelivery
    delivered --> onItsWay: undoResult, same business day
    notDelivered --> onItsWay: undoResult, same business day
    delivered --> notDelivered: correctEarlierResult, earlier business day
    notDelivered --> delivered: correctEarlierResult, earlier business day
    placed --> cancelled: cancel
    kitchenTold --> cancelled: cancel
    riderAssigned --> cancelled: cancel
    onItsWay --> cancelled: cancel
    cancelled --> [*]
```

The same in words: placed, then kitchen told, then rider assigned, then on its way, then delivered or not delivered. Any order that is not finished can be cancelled. A cancelled order never comes back.

### Allowed Moves

| Action | From | To | Who | Button in |
|---|---|---|---|---|
| placeOrder | None | placed | Customer | U1 |
| tellKitchen | placed | kitchenTold, and seen | Administrator | U1 |
| assignRider | kitchenTold | riderAssigned | Administrator | U1 |
| pickUp | riderAssigned | onItsWay | The rider who has the order | U1 |
| deliver | onItsWay | delivered | The rider who has the order. An administrator too | U1 for the rider, U7 for the administrator |
| changeRider | riderAssigned, onItsWay | The same step | Administrator | U7 |
| failDelivery | onItsWay | notDelivered | The rider who has the order, or an administrator | U7 |
| undoResult | delivered, notDelivered, finished in the current business day | onItsWay | Administrator | U7 |
| correctEarlierResult | delivered, notDelivered, finished on an earlier business day | The other result | Administrator | U7 |
| cancel | placed, kitchenTold, riderAssigned, onItsWay | cancelled | Administrator | U7 |

Every other combination is refused (BR3.1). What each of the last five moves needs is in BR3.11 to BR3.15.

### Who Builds Which Part

| Part | Unit |
|---|---|
| Ordering's part of every move in the table: steps, reasons, refusals, finishing time, history and receipts | U1, with tests |
| Delivery's and Staff's part of `assignRider`, `pickUp`, and `deliver` by the rider | U1 |
| Delivery's part of the last five moves, and of `deliver` by an administrator: assignments, cash, and asking Staff to hold or release | U7 |
| `holdRider`, `releaseRider`, `holdsOf` and `listRiders` in Staff | U1 |
| `setMark` for all three marks, `readOrder`, and `listOrders` with every filter in C2 | U1. The screens and buttons come with U6 and U8 |
| `removeDetails` | U1 builds and tests it. U6 runs it 90 days after an order finishes |

Until U7 is built, no page can ask for the moves that belong to it. U1's tests ask Ordering for them directly.

### Other Things With Steps

| Thing | Steps |
|---|---|
| A rider's assignment | Given, then picked up, then ended because the order was delivered, not delivered, cancelled or given to another rider. Undoing a result starts a new assignment |
| A staff sign-in | Active, then ended: at its end time, by signing out, by removal or by a new password. It never becomes active again |
| A device or username after wrong tries | Open, then waiting for 15 minutes, then open again with the count at zero |
| A checkout on the customer's phone | Being filled in, then sent and waiting. A saved order clears it. A refusal goes back to being filled in. No clear answer keeps it waiting, with "Try again" |

## Workflows

### W1. Sign In

1. The person opens the staff website. Without a valid sign-in, every staff address shows Staff sign-in.
2. They type a username and password and press "Sign in".
3. Staff checks both limits first (BR1.4, BR1.5). If either is active, it refuses without checking the password.
4. Staff checks the username and password (BR1.2). If anything is wrong, it counts the try and shows one message (BR1.3).
5. If they are right, Staff starts a sign-in and works out when it ends (BR1.6).
6. The page opens Orders for an administrator, or My deliveries for a rider. If the person was sent here from another page that their role may open, they go back to it.

**Signing out** ends that device's sign-in and shows the sign-in page. Without a connection, the page says that signing out did not work and offers "Try again".

**When a sign-in ends by itself**, the next refresh is refused, and BR4.14 applies.

### W2. Place an Order

1. The customer opens the menu page and sees the fixed dishes with their prices.
2. They choose quantities, type their details and press "Place order". The page makes a checkout key.
3. The page keeps the key and what is being sent on the phone (PendingCheckout), then sends it.
4. Ordering looks for an order with that key. If there is one, go to step 9.
5. Ordering tidies and checks the details (BR2.5), and asks Menu about each dish (BR2.4). Checks that later units add run too (BR2.6).
6. If anything is refused, Ordering saves nothing and gives every reason together. The page unlocks, shows each message, and keeps everything typed. The next try uses the same key.
7. Ordering gives the next order number (BR2.2) and makes a viewing key.
8. Ordering saves the order, its lines, the customer's details and the history line "placed" as one change (BR2.1).
9. Ordering answers with the order number and viewing key.
10. The page remembers both on the phone, removes the pending checkout, and opens the status page, which shows "Order placed" and the order number.

**What each answer means (BR2.9)**

| Answer | Could an order have been saved? | Waiting order on the phone | Form |
|---|---|---|---|
| An order number and viewing key, for a new or an earlier try | Yes, and this is it | Removed | Replaced by the status page |
| Refused by Ordering, with DISH_UNAVAILABLE, DETAILS_INVALID or a code that a later unit adds to "Place order" in C5 | No. The key was looked up first | Removed. The open page keeps the same key for the next try | Unlocked, with everything typed |
| RELOAD_NEEDED | Perhaps, by an earlier try. The key was not looked up | Kept | Locked. After "Reload", the page offers "Try again" |
| A fault in the app, or an answer that the page does not understand | Perhaps | Kept | Locked, with "Try again" |
| No answer within 10 seconds, or no connection | Perhaps | Kept | Locked, with "Try again" |

| If this goes wrong | What happens |
|---|---|
| The app stops before step 8 is stored | Nothing was saved. The page gets no answer, and "Try again" starts from step 3 with the same key |
| The app stops after step 8, before step 9 | The order is safe. "Try again" finds it at step 4 |
| The customer presses twice, or two requests arrive together | Exactly one order is saved, and both get the same answer |
| No answer within 10 seconds | "We are not sure your order went through. Try again: we will not make a second order." The form is locked until there is a clear answer |
| The customer closes the page while waiting | On the next visit the menu page shows the same message and "Try again" |
| The customer never tries again | The pending checkout stays on the phone until 5 am and is then removed. A saved order still reaches the restaurant |
| A dish cannot be ordered | DISH_UNAVAILABLE names the dish |

### W3. Follow an Order

1. The status page sends the order number and viewing key.
2. Ordering checks the key (BR2.7) and gives only what a customer may see (BR1.10, BR4.1 to BR4.5).
3. The page refreshes by itself (BR4.6). When the step changes, the new step is read aloud by screen readers.
4. If refreshing fails for 30 seconds, the page says how old its information is, and keeps trying (BR4.4).
5. Once the order is finished, the page keeps showing the result while it is open. After the next 5 am the key stops working. The page then says "We cannot show this order. It may have finished on an earlier day, or the link may be wrong", with a button to the welcome page. A wrong number, a wrong key and an ended key all give this same message (BR2.7).

### W4. Tell the Kitchen

1. A new order appears in the administrator's list by itself, with "Kitchen told" as its next action.
2. The administrator tells the kitchen in person, then presses "Kitchen told".
3. Staff confirms the person and role. The request names the step "placed".
4. Ordering moves the order, marks it as seen, and adds the history line "kitchenTold", all in one change (BR3.4, BR3.8). It adds no separate "seen" line.
5. The order's next action becomes "Assign rider". The customer sees no change.

### W5. Give the Order to a Rider

1. The administrator opens the order. Before the kitchen has been told, the rider part says "Tell the kitchen first" and has nothing to choose.
2. The page lists the riders who can be chosen. If there are none, it says so.
3. The administrator chooses a rider and presses "Assign rider".
4. Delivery leads one change (BR3.9): Staff holds the rider, Delivery starts the assignment, and Ordering moves the order and adds the history line with the rider.
5. If any of them refuses, nothing is saved.
6. The order appears in the rider's list by itself, and the customer sees "Rider assigned".
7. The administrator also tells the rider directly, outside the app.

### W6. Pick Up

1. The rider opens the order from "To pick up" and sees the details (BR4.8).
2. They press "I have picked it up".
3. Delivery checks that the order is theirs now (BR1.9), records the time, and asks Ordering for "On its way", in one change.
4. The order moves to "On the way", and the customer sees "On its way".

### W7. Deliver and Collect the Cash

1. The rider presses "Delivered and paid". Before pickup, this button is not there.
2. The page asks "Did you collect ₹340?" with "Go back" and "Yes, collected". Nothing is saved yet.
3. After "Yes, collected", the request carries the amount shown.
4. In one change (BR3.7, BR3.9): Ordering moves the order to delivered, Delivery records the cash and ends the assignment, and Staff releases the rider.
5. The customer's details leave the rider's screen. The order appears under "Finished today" (BR4.9).
6. The customer sees "Delivered".

If the customer pays a different amount, the rider goes back and calls the restaurant. The app does not record part payments.

### W8. How Every Staff Change Is Handled

W4 to W7, and every change that later units add, go through the same checks in this order:

1. Is the page's version still supported? (BR4.13)
2. Who is asking, and is their sign-in valid? (BR1.1)
3. May this role do this? (BR1.8)
4. For a rider: is this order theirs? (BR1.9)
5. Was this request already carried out? If so, give the same result (BR3.3).
6. Is the order at the expected step? (BR3.2)
7. Is this move allowed? (BR3.1)
8. Do the rules of this action pass?
9. Save the change, its history line and its receipt together (BR3.8, BR3.9).

One exception: if check 4 finds that the order **was** this rider's but no longer is, check 5 comes before the refusal. Delivery asks Ordering whether this request was already carried out, with `findReceipt` (see "Looking Up a Receipt" below). A rider whose connection dropped while confirming a delivery then hears that it was saved, and not that the order has gone.

| If this goes wrong | What the person sees |
|---|---|
| Someone else acted first | What the order's step is now, and the refreshed order |
| No answer in 10 seconds, or no connection | "Not confirmed. Check your connection and try again." The page refreshes the order, so a change that was in fact saved shows |
| The rider was removed a moment ago | "This rider can no longer sign in. Choose another" |
| The app has an unexpected fault | The same as no answer, because the change may have been saved just before the fault. "Try again" uses the same key. The fault is recorded without personal details (BR5.2) |
| The same person presses twice, or tries again while the first press is still being saved | The second waits for the first and gets the same result. They are never told that someone else acted first (BR3.3) |

### W9. When a Rider No Longer Has an Order

This closes contract finding R-03. U1 builds the answers. U7 adds the red card on My deliveries.

| What happened | Until 5 am, the rider sees | If they press a button |
|---|---|---|
| They delivered it, or marked it as not delivered | Number, result, time and cash | The buttons are gone |
| An administrator recorded the result for them | The same | ALREADY_CHANGED, with the result |
| It was cancelled | "Order 1040 was cancelled. If you have taken cash, call the restaurant" | ALREADY_CHANGED, with the same words |
| It was given to someone else | "Order 1040 was given to someone else" | ALREADY_CHANGED, with the same words |
| It came back to them | It is theirs again, with all details | It works as usual |

After 5 am, and for an order that was never theirs, they see "You cannot open this order". The message is the same for a number that does not exist.

## The Data, Drawn

This view comes from `entities.md`, which counts if the two ever differ.

```mermaid
erDiagram
    DishGroup ||--o{ Dish : contains
    Dish ||--o{ OrderLine : "copied into"
    Order ||--|{ OrderLine : has
    Order ||--o| CustomerDetails : "delivered to"
    Order ||--|{ OrderEvent : "has history"
    Order ||--o{ ChangeReceipt : "remembers changes"
    Order ||--o{ DeliveryAssignment : "given to"
    Order ||--o| RiderHold : holds
    Order ||--o| RememberedOrder : "opened from phone"
    StaffMember ||--o{ DeliveryAssignment : delivers
    StaffMember ||--o{ RiderHold : "held by"
    StaffMember ||--o{ SignIn : "signs in"
```

The same in words: a group contains dishes, and each order line is copied from a dish. An order has lines, customer details, a history, receipts, assignments and at most one hold. A staff member has sign-ins, assignments and holds. RestaurantProfile, SignInLimit and PendingCheckout stand alone.

## Rules Summary

This view comes from `rules.md`, which counts if the two ever differ.

| Group | Rules | What they protect |
|---|---|---|
| 1. Signing in and access | BR1.1 to BR1.11 | Only the right people see and change orders |
| 2. Placing an order | BR2.1 to BR2.9 | One complete order, at the right price |
| 3. Moving an order | BR3.1 to BR3.15 | One true step, one record of the cash, and a full history |
| 4. What people see | BR4.1 to BR4.15 | Clear, current and honest screens |
| 5. Protecting information | BR5.1 to BR5.3 | Customers' details and passwords |

## Contracts Completed Here

These settle the findings that `contract-summary.md` left open for U1. **Where this section and that document differ, this section counts.** The rule for changing a contract applies: the pull request needs the agreement of every developer whose unit is named.

### How Orders Get Names and Prices (R-01)

- Contract C7, `currentDishes`, stays as written. **U1 builds it first**, answering from its fixed dishes. U2 then takes it over, as U3 does with the business day (C9).
- **Ordering uses it too**, each time an order is saved (BR2.4). It asks for `name`, `price` and `canOrder`.
- The check "The dish can be ordered" in C5 is therefore part of U1. U2 does not add a check. It gives true answers through C7.
- U1 also builds the first version of `/api/menu`, which U2 takes over, and of `/api/restaurant`, which U3 takes over.

### What the Shared Answers Contain (R-02)

Each unit adds its own fields and never renames another's. A page ignores fields it does not know. A field marked "optional" may be left out.

```yaml
sharedAnswers:
  restaurant:            # GET /api/restaurant
    name: {type: text, unit: U1}
    phoneNumber: {type: text, unit: U1}
    businessDayEndsAt: {type: time, unit: U1}
    canOrder: {type: yes or no, unit: U3}
    whyNot: {type: "closed or paused", unit: U3, optional: true}
    nextOpensAt: {type: time, unit: U3, optional: true}
    closesAt: {type: time, unit: U3, optional: true}
    minimumOrder: {type: money, unit: U3}
    licenceNumber: {type: text, unit: U3, optional: true}
  menu:                  # GET /api/menu
    groups:
      dishGroupId: {type: text, unit: U1}
      name: {type: text, unit: U1}
      dishes:            # in the order to show them
        dishId: {type: text, unit: U1}
        name: {type: text, unit: U1}
        description: {type: text, unit: U1, optional: true}
        price: {type: money, unit: U1}
        canOrder: {type: yes or no, unit: U1}
        soldOut: {type: yes or no, unit: U2}
        photoAddress: {type: text, unit: U2, optional: true}
  customerOrder:         # GET /api/orders/{orderNumber}. The fields are those of CustomerOrder in C11
    allFieldsExceptAskToCall: {unit: U1}
    askToCall: {type: yes or no, unit: U5, untilThen: U1 always sends no}
  staffMe:               # GET /api/staff/me, and the answer to signing in
    username: {type: text, unit: U1}
    role: {type: administrator or rider, unit: U1}
    endsAt: {type: time, unit: U1}
  riders:                # GET /api/staff/riders
    list:
      staffId: {type: text, unit: U1}
      username: {type: text, unit: U1}
  staffOrderList:        # GET /api/staff/orders. Never any customer details
    asOf: {type: time, unit: U1}
    orders:
      orderNumber: {type: text, unit: U1}
      step: {type: OrderStep, unit: U1}
      placedAt: {type: time, unit: U1}
      finishedAt: {type: time, unit: U1, optional: true}
      total: {type: money, unit: U1}
      itemCount: {type: whole number, unit: U1}
      riderName: {type: text, unit: U1, optional: true}
      nextAction: {type: "tellKitchen, assignRider or none", unit: U1}
      seen: {type: yes or no, unit: U6}
      enteredInTill: {type: yes or no, unit: U6}
      warning: {type: "reason and date of an earlier failed order", unit: U6, optional: true}
      isTest: {type: yes or no, unit: U8}
  staffOrder:            # GET /api/staff/orders/{orderNumber}, for an administrator
    asOf: {type: time, unit: U1}
    orderNumber: {type: text, unit: U1}
    step: {type: OrderStep, unit: U1}
    placedAt: {type: time, unit: U1}
    finishedAt: {type: time, unit: U1, optional: true}
    lines: {type: "list of dishName, unitPrice and quantity", unit: U1}
    total: {type: money, unit: U1}
    customer: {type: "name, mobileNumber, address, pinCode and landmark", unit: U1, optional: true}
    rider: {type: "staffId and username", unit: U1, optional: true}
    allowedActions: {type: list of actions this person may take now, unit: U1}
    detailsRemoved: {type: yes or no, unit: U6}
    history: {type: "list of OrderEvent, with names in place of staffIds", unit: U6}
    enteredInTill: {type: yes or no, unit: U6}
    warning: {type: "reason and date of an earlier failed order", unit: U6, optional: true}
    numberBlocked: {type: yes or no, unit: U6}
    notDeliveredReason: {type: NotDeliveredReason, unit: U7, optional: true}
    cancellationReason: {type: text, unit: U7, optional: true}
    isTest: {type: yes or no, unit: U8}
  riderOrder:            # the same address, for a rider, and each entry in riderDeliveries
    orderNumber: {type: text, unit: U1}
    state: {type: "toPickUp, onTheWay, delivered, notDelivered, cancelled or givenToAnother", unit: U1}
    step: {type: OrderStep, unit: U1, optional: true}         # only while the order is theirs
    placedAt: {type: time, unit: U1, optional: true}          # only while the order is theirs
    lines: {type: "list of dishName and quantity", unit: U1, optional: true}  # only while theirs
    total: {type: money, unit: U1, optional: true}            # only while theirs. The cash to collect
    customer: {type: "name, mobileNumber, address, pinCode and landmark", unit: U1, optional: true}  # only while theirs
    endedAt: {type: time, unit: U1, optional: true}           # only after it ended for them
    cash: {type: money, unit: U1, optional: true}             # only for delivered and notDelivered
    allowedActions: {type: list of actions this rider may take now, unit: U1}
  riderDeliveries:       # GET /api/staff/deliveries
    asOf: {type: time, unit: U1}
    active: {type: list of riderOrder, unit: U1}
    finishedToday: {type: list of riderOrder, unit: U1}
    takenAway: {type: "list of riderOrder, cancelled or given to another today", unit: U7}
    cashTotal: {type: money, unit: U8}
  actionDone:            # POST /api/staff/orders/{orderNumber}/actions
    order: {type: "staffOrder or riderOrder, whichever this person may see", unit: U1}
```

`GET /api/staff/me` is a new request. A page needs it to know who is signed in when it is opened again.

Answers used by one unit only are listed in that unit's own design: the cart check (U4), the dish list (U2), settings (U3), staff, reports (U8), new orders and blocked numbers (U6).

### Who Decides What a Rider May See (R-03)

- `mayDo` in C3 answers only for the person's role. Its `orderNumber` input is **dropped**, because Staff cannot know who had an order.
- Delivery decides the rest from its own assignments (BR1.9). Every request from a rider about an order goes to Delivery first, which then asks Ordering.
- W9 lists what the rider is told.
- When the answer to a rider is ALREADY_CHANGED, `currentOrder` is the `riderOrder` above. It never names another rider.

### What Goes Into the History (R-04)

- `setMark` in C2 adds one history line whenever the mark changes, and none when it does not.
- C2 gains one operation, which U6 uses to remove details after 90 days:

```yaml
removeDetails:
  input: {orderNumber: text}
  does: removes CustomerDetails and any cancellationReason, and adds the history line detailsRemoved, done by "app"
  again: a second time changes nothing and adds no line
  refuses: [NOT_ALLOWED]   # the order is still active
```

### Looking Up a Receipt

C2 gains one more operation. Delivery uses it before it refuses a rider who no longer has an order (W8).

```yaml
findReceipt:
  input: {requestKey: text, by: Person, contentFingerprint: text}
  output: the saved result, or nothing
  waits: while a request with the same key is still being handled
  usedBy: Delivery only
```

`moveOrder` and `correctEarlierResult` in C2 may also refuse with DETAILS_INVALID, a code that C1 already has. They use it when a reason is missing or wrong, when both riders are the same person, or when a `requestKey` was used for something else (BR3.3, BR3.11 to BR3.15).

### Which Requests Carry a Key (R-05)

| Request | Key? | Why |
|---|---|---|
| Place an order | Yes, `checkoutKey` | A second order would be made |
| Any action on an order | Yes, `requestKey` | Already in C12 |
| Add a dish (U2), add a person (U8) | **Yes, `requestKey` is added** | A second one would be made |
| Change a dish, photo, settings, pause, password or blocked number | No | Sending the same values again gives the same result |
| Take a dish off the menu, remove a person | No | The second time finds it already done and says that it is done |
| Sign in, sign out | No | A second sign-in does no harm, and signing out twice is the same as once |

The rule "each request that changes something carries its own key" in the contracts now means the requests marked "Yes".

For staff requests, only saved changes are remembered. A refusal saved nothing, so the same request is checked afresh.

### Old Pages and Ended Sign-ins (R-06)

| Situation | How the app knows | The answer |
|---|---|---|
| The page is too old | Every request states the page's version in the header `X-Page-Version`. The app knows the oldest version it supports | 409 with RELOAD_NEEDED, before any other check |
| The sign-in has ended | C3 `whoIsAsking` | 401 with SIGNED_OUT, on every staff request except signing in |

A release raises the oldest supported version only when it changes or removes something that pages use.

### Missing From the Change List (R-09)

"Change result" for an earlier business day also changes these places. The contract's wording counts in all of them.

| Place | What it says now | What counts |
|---|---|---|
| FR6.6 in `requirements.md` | "Not delivered yet" always returns the order to "On its way" | Only on the same business day |
| Pop-up table in `interaction-spec.md` | One pop-up, "Not delivered yet" | A second one, "Change result", for earlier days |
| "Order Steps" table in `interaction-spec.md` | Any result can go back to "On its way" | Only on the same business day |
| "Finished" row of A2 in `mockups.md` | "Not delivered yet" undoes a mistake | "Change result" for earlier days |
| MC4 in `mockups.md` | Another rider must be chosen if the first was removed | Only on the same business day. For an earlier day nobody has to be chosen |

## Other Changes to Earlier Documents

| Change | Affects | Source |
|---|---|---|
| My deliveries also has "Finished today", with number, result, time and cash | R1 in `mockups.md` | Q2 |
| A sign-in ends at the first 5 am after at least 12 hours | FR10.6, AC5.6.4 (still met) | Q3 |
| The menu page keeps an order that is waiting for an answer, even if it is closed | C2 and C4 in `mockups.md` | BR2.3 |
| The message for an unclear order says "we will not make a second order" instead of "you will not be charged or sent food twice", because the app never charges anyone | C4 in `mockups.md` | Wording, in line with U7's note on "charged" |
| C5's check "The dish can be ordered" is built by U1 | C5 in `contract-summary.md` | R-01 |

## Where the Code Goes

The app's code goes in a folder called `food-delivery-app` at the top of this repository (agreed in the summary). Its inner layout is decided when the code is planned.

## Checks That Prove It

Besides the stories' own checks, U1 must pass these:

| Check | Given, when, then | Rules |
|---|---|---|
| UC4 | Given someone was removed or their password was reset, when 1 minute has passed, then every request they make is refused, in every block | BR1.1, BR1.7 |
| CC4 | Given only U1 is built, when an order is cancelled or not delivered, then the customer's page says so in plain words | BR4.5 |
| CC5 | Given a request took more than 10 seconds, when I press "Try again", then the action happens once at most | BR2.3, BR3.3 |
| MC6 | Given 20 wrong passwords for one username in an hour from several devices, when anyone tries it again, then it must wait 15 minutes | BR1.5 |
| MC8 | Given my order is active, when I see its status page, then it shows the cash to have ready and a button to call | BR4.3 |
| FD1 | Given the app stops just after an order is saved and before the phone hears of it, when I try again, then I see that same order | BR2.1, BR2.3 |
| FD2 | Given an order was cancelled or given to another rider, when the first rider presses a button, then nothing changes and they are told what happened | BR4.10 |
| FD3 | Given a rider's own order is delivered, when they open it before 5 am, then they see the number, result, time and cash, and nothing about the customer. After 5 am they see nothing | BR4.9 |
| FD4 | Given I sign in at 6 pm on Monday, when it is 4:59 am on Wednesday, then I am still signed in, and at 5 am I am not | BR1.6 |
| FD5 | Given a phone sends its own dish name or price, when the order is saved, then the menu's name and price are used | BR2.4 |
| FD6 | Given a page is older than the app supports, when it sends anything, then it is told to reload, and a waiting checkout can still be sent | BR4.13 |
| FD7 | Given two people act on one order at the same moment, when both are saved, then exactly one change counts and there is one history line for it | BR3.2, BR3.8 |
| FD8 | Given 50 wrong passwords are sent at the same moment from one device, when they are handled, then at most 5 are checked, and the device must wait | BR1.4 |
| FD9 | Given my order may have been saved and the app then answers with a fault or "reload", when I try again, then I see that same order, and there is only one | BR2.9 |
| FD10 | Given my order is placed, when its page opens, then I see its number, and I still see it when it is delivered or cancelled | BR4.3 |
| FD11 | Given an order was not delivered with no reason, cancelled with no reason, or corrected after its details were removed, when Ordering is asked for it, then it refuses and nothing changes | BR3.11, BR3.12, BR3.15 |

The whole-unit test runs one order from "Place order" to "Delivered and paid" against the real program and database.

## Decided Later

| Point | Where |
|---|---|
| How open pages get fresh information, how a device is recognised, and how sign-ins are protected from other websites | NFR Design |
| Which protection is used for stored details, keys and passwords | NFR Design |
| R-07: how long a key from "Find my order" works | Product owner, before U5 is designed |
| R-08: whether a new order restarts a silenced sound | Product owner, before U6 is designed |
| The senior designer has not seen the screens | Senior designer, before the screens are built |
