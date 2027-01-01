# Contracts: Food Delivery App

A contract is a written agreement between two units of work: what one can ask the other for, what it gets back, and what happens when something goes wrong. This document holds every contract in the app. It follows `unit-of-work.md`, `unit-of-work-dependency.md`, `components.md`, `requirements.md` and the answers in `contract-design-questions.md` (Q numbers).

**For readers who are not developers:** the tables say what is agreed. The grey blocks say the same thing exactly, for the developers.

**In short:** 12 contracts. Ten are inside the program. Two are between the program and the web pages that people open. No other business or system can use any of them.

## Contracts at a Glance

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C1 | U1 | U2 to U8 | Shared list of words and shapes | U1 |
| C2 | U1 | U5, U6, U7, U8 | Direct request inside the program: moving and marking orders | U1 |
| C3 | U1 | Every unit with staff screens | Direct request: who is asking, and may they? | U1 |
| C4 | U1 | U7, U8 | Direct request: holding and releasing a rider | U1 |
| C5 | U1 | U2, U3, U4, U6 | Direct request: checks before an order is saved | U1 |
| C6 | U1 | U3, U4, U5, U6, U7, U8 | Shared pages that later units add to | U1 |
| C7 | U2 | U4 | Direct request: current dishes and prices | U2 |
| C8 | U3 | U4, U6 | Direct request: can customers order, and why not? | U3 |
| C9 | U1, taken over by U3 | U4, U5, U6, U7, U8 | Direct request: which business day? | U3 |
| C10 | U7 | U8 | Direct request: delivery results and cash | U7 |
| C11 | U1 to U5 | Customers' web pages | Requests over the internet | The unit marked on each request |
| C12 | U1 to U3 and U6 to U8 | Staff web pages | Requests over the internet | The unit marked on each request |

## Rules for Every Contract

| Topic | Rule |
|---|---|
| Money | Whole rupees |
| Times | Date and time in India, always with the +05:30 offset |
| Refusals | A short code for the program, and a message that can be shown to people as it is |
| Trying again | Each request that changes something carries its own key. The same key always gives the first answer again and never acts twice |
| No answer | Web pages wait 10 seconds, then say that nothing is confirmed and offer "Try again" with the same key |
| Changes that involve several blocks | Saved completely, or not at all (ADR-004) |
| Requests inside the program | Answered at once, in the same program. If one fails, the whole change is dropped and the caller is told |
| Personal details | Never in a web address, in an error message or in the error records (NFR6, NFR7) |
| Protection | Every internet request is encrypted (NFR8). Customers' details are encrypted when stored |

## C1: Shared Words

**U1 provides it, and every unit uses it.** One list, so that no unit invents its own (units finding R-04).

```yaml
sharedSchema:
  owner: u1-first-order
  OrderStep:
    enum: [placed, kitchenTold, riderAssigned, onItsWay, delivered, notDelivered, cancelled]
    active: [placed, kitchenTold, riderAssigned, onItsWay]
    finished: [delivered, notDelivered, cancelled]
  CustomerSees:
    placed: Order placed
    kitchenTold: Order placed
    riderAssigned: Rider assigned
    onItsWay: On its way
    delivered: Delivered
    notDelivered: Not delivered
    cancelled: Cancelled
  NotDeliveredReason:
    enum: [customerAbsent, refusedToPay, problemOnOurSide]
    leadsToWarning: [customerAbsent, refusedToPay]
  OrderMarks:
    seenAt: time the order was seen, or empty
    enteredInTill: yes or no
    isTest: yes or no
  OrderEvent:
    fields:
      orderNumber: the order
      whatHappened: one of the kinds below
      happenedAt: date and time
      doneBy: staffId, or "customer", or "app"
      fromRiderId: only for riderChanged
      toRiderId: only for riderAssigned and riderChanged
      oldResult: only for resultUndone and resultCorrected
      newResult: only for resultCorrected
    whatHappened:
      enum: [placed, seen, kitchenTold, riderAssigned, riderChanged, pickedUp, delivered, notDelivered,
             cancelled, resultUndone, resultCorrected, tillMarkChanged, testMarkChanged, detailsRemoved]
    never: changed or deleted, or given any customer's details
  Person:
    fields: {staffId: text, username: text, role: administrator or rider}
  Refusal:
    fields:
      code: one of the refusal codes
      message: words that can be shown to people
      currentOrder: the latest step and rider, when someone else acted first
```

### Refusal Codes

| Code | Meaning | Shown to customers? |
|---|---|---|
| CLOSED | The restaurant is closed. The message gives the next opening time | Yes |
| PAUSED | Ordering is paused, by the administrator or because an order was not seen | Yes, without saying which |
| DISH_UNAVAILABLE | A dish is sold out or off the menu | Yes |
| PRICE_CHANGED | The total has changed since the customer saw it | Yes |
| BELOW_MINIMUM | The total is below the minimum order | Yes |
| PIN_NOT_SERVED | The PIN code is not on the list | Yes |
| CONSENT_MISSING | The consent box is not ticked | Yes |
| DETAILS_INVALID | A detail is missing or wrong. The answer names each field | Yes |
| PLEASE_CALL | The order cannot be taken in the app. Used for a blocked number, and never says so | Yes |
| NOT_FOUND | No such order, or the details do not match. Never says which | Yes |
| TOO_MANY_TRIES | Wait 15 minutes | Yes |
| ALREADY_CHANGED | Someone else acted first. The latest state is included | Staff only |
| NOT_ALLOWED | This person may not do this, or the order is not at a step that allows it | Staff only |
| RIDER_UNAVAILABLE | The rider has been removed | Staff only |
| STILL_NEEDED | This person cannot be removed yet. The message says what to do first | Staff only |
| DETAILS_REMOVED | The customer's details are gone, so the result can no longer be corrected | Staff only |
| SIGNED_OUT | The sign-in has ended or is no longer valid | Staff only |
| RELOAD_NEEDED | The page is older than the app and must be reloaded | Yes |

## C2: Moving and Marking Orders

**U1 provides it. U5, U6, U7 and U8 use it.** Only this contract can change an order (ADR-002). U1 builds every move, including the ones whose buttons come later.

```yaml
inProcess:
  owner: u1-first-order
  block: Ordering
  operations:
    moveOrder:
      input:
        orderNumber: text
        action: [tellKitchen, assignRider, changeRider, pickUp, deliver, failDelivery, undoResult, cancel]
        expectedStep: OrderStep
        by: Person
        requestKey: text
        details: what the action needs, such as notDeliveredReason, cancellationReason or the rider
      output: {order: the new state, event: OrderEvent}
      refuses: [ALREADY_CHANGED, NOT_ALLOWED, DETAILS_REMOVED]
      alsoDoes: adds one OrderEvent in the same saved change
    correctEarlierResult:
      usedFor: an order that finished on an earlier business day
      input:
        orderNumber: text
        expectedStep: delivered or notDelivered
        newResult: delivered or notDelivered, different from expectedStep
        notDeliveredReason: needed when newResult is notDelivered
        by: Person, an administrator
        requestKey: text
      output: {order: the new state, event: OrderEvent}
      keeps: finishedAt, so that the original business day and the 90 days do not change
      refuses: [ALREADY_CHANGED, NOT_ALLOWED, DETAILS_REMOVED]
    setMark:
      input: {orderNumber: text, mark: seen or enteredInTill or isTest, value: yes or no, by: Person}
      note: seen can be set but never removed. Setting a mark twice changes nothing
      refuses: [NOT_ALLOWED]
    readOrder:
      input: {orderNumber: text, by: Person or viewing key}
      output: the order, its lines, history and marks, and only the customer details this reader may see
      refuses: [NOT_FOUND, NOT_ALLOWED]
    listOrders:
      input: {steps: list, businessDay: date, orderNumber: text, notSeenOnly: yes or no}
      output: list of orders
```

**Allowed moves**

| Action | From | To | Who may ask |
|---|---|---|---|
| tellKitchen | placed | kitchenTold, and marked as seen | Administrator |
| assignRider | kitchenTold | riderAssigned | Administrator |
| changeRider | riderAssigned, onItsWay | The same step | Administrator |
| pickUp | riderAssigned | onItsWay | The assigned rider |
| deliver | onItsWay | delivered | The assigned rider, or an administrator |
| failDelivery | onItsWay | notDelivered | The assigned rider, or an administrator |
| undoResult | delivered, notDelivered, on the same business day | onItsWay | Administrator |
| correctEarlierResult | delivered, notDelivered, on an earlier business day | The other result | Administrator |
| cancel | Any active step | cancelled | Administrator |

**The staff pages never call these moves directly when a rider or cash is involved.** They ask Delivery, which calls them together with C4. In U1, Delivery has `assignRider`, `pickUp` and `deliver`. U7 adds the rest.

**Changing the rider** also names the rider being replaced. If that is no longer the rider, the answer is ALREADY_CHANGED with the current one.

## C3: Who Is Asking, and May They?

**U1 provides it, and every staff request uses it.** This closes the security gap found in the design review (design finding R-01).

```yaml
inProcess:
  owner: u1-first-order
  block: Staff
  operations:
    whoIsAsking:
      input: {signIn: the sign-in sent with the request}
      output: Person
      refuses: [SIGNED_OUT]
      checks: the sign-in has not ended, the person has not been removed, the password has not been reset since
      freshness: an answer may be reused for 1 minute at most
    mayDo:
      input: {person: Person, action: text, orderNumber: only when it concerns one order}
      output: yes, or a refusal
      refuses: [NOT_ALLOWED]
    endSignIns:
      input: {staffId: text}
      output: done
      usedBy: u8-staff-and-totals, when someone is removed or their password is reset
```

**The rule for every unit:** Menu, RestaurantSettings, Ordering, Delivery and Staff each call `whoIsAsking` and `mayDo` before a staff request reads or changes anything. The web page's word is never enough. This adds "asks Staff" to Menu, RestaurantSettings and Ordering in `components.md`. Staff asks nobody, so there is still no circle.

| Role | May do |
|---|---|
| Administrator | Everything except picking up an order |
| Rider | See and act on orders assigned to them, and see their own cash total |

## C4: Holding a Rider

**U1 provides it. U7 and U8 use it** (ADR-005).

```yaml
inProcess:
  owner: u1-first-order
  block: Staff
  operations:
    holdRider:
      input: {riderId: text, orderNumber: text}
      output: held
      refuses: [RIDER_UNAVAILABLE]
      note: an order has one hold at most. Holding again for another rider replaces the first
    releaseRider:
      input: {orderNumber: text}
      output: released, also when there was no hold
    holdsOf:
      input: {staffId: text}
      output: list of order numbers
      usedBy: u8-staff-and-totals, before removing someone
    listRiders:
      input: {}
      output: riders who can still sign in
```

| When | Rider |
|---|---|
| An order is assigned, or its result is undone on the same day | Held |
| The rider is changed | The new rider is held, and the first is released |
| An order is delivered, not delivered or cancelled | Released |
| A result from an earlier day is corrected | Nobody is held, so it works even if the rider has left |

## C5: Checks Before an Order Is Saved

**U1 provides the place. U2, U3, U4 and U6 each add checks.**

```yaml
inProcess:
  owner: u1-first-order
  block: Ordering
  operations:
    addOrderCheck:
      input: {name: text, check: a rule that is given the cart, details and time, and answers with refusals}
      note: every check runs each time, and all refusals come back together
    placeOrder:
      input:
        checkoutKey: made once for each checkout, on the customer's phone
        lines: [{dishId: text, quantity: 1 to 20}]
        totalSeen: the total the customer saw
        customer: {name: text, mobileNumber: 10 digits, address: text, pinCode: 6 digits, landmark: optional}
        consentGivenAt: date and time, set by the app when the ticked order arrives
      output: {orderNumber: text, viewingKey: text}
      refuses: [CLOSED, PAUSED, DISH_UNAVAILABLE, PRICE_CHANGED, BELOW_MINIMUM, PIN_NOT_SERVED,
                CONSENT_MISSING, DETAILS_INVALID, PLEASE_CALL]
      promise: once an order number is given, the complete order is saved (NFR5)
      sameKeyAgain: gives the first order number again, and runs no checks
```

| Check | Added by |
|---|---|
| The dish can be ordered | U2 |
| Open, not paused, PIN code served, minimum reached | U3 |
| Total unchanged, consent given, every field valid | U4 |
| Number not blocked, and no order left unseen for 10 minutes | U6 |

Until a unit adds its check, that rule does not apply. That is why U1 is never used with real customers.

## C6: Pages That Later Units Add To

**U1 provides plain versions. Later units add to them** (Q2). This settles units findings R-01 to R-03.

```yaml
sharedPages:
  owner: u1-first-order
  welcome:
    plainVersion: restaurant name and a button to the menu
    places: [openingStatus, licenceNumber, myOrders, privacyLink]
  menu:
    plainVersion: a few fixed dishes in a plain form
    places: [dishControls, cartBar, orderingOffNotice]
  orderStatus:
    plainVersion: the four steps, cash, call button, and plain "Cancelled" and "Not delivered" messages
    places: [resultCard, pleaseCall]
  staffFrame:
    plainVersion: menu bar with "Sign out"
    places: [newOrderBanner, orderingStatus]
  orderDetails:
    plainVersion: the order, "Kitchen told" and "Assign rider"
    places: [history, tillMark, warning, blockNumber, riderAndResult, cancel, testMark]
  riderDeliveries:
    plainVersion: my active deliveries
    places: [cashTotal, takenAwayNotice]
  riderDelivery:
    plainVersion: details, "I have picked it up" and "Delivered and paid"
    places: [notDelivered]
  freshInformation:
    promise: an open page shows a change within 15 seconds, without moving the reader's place (NFR2)
    note: how it does this is decided in NFR Design
```

| Page | Place | Filled by |
|---|---|---|
| Welcome | Opening status, licence number | U3 |
| Welcome | My orders | U5 |
| Welcome | Privacy link | U4 |
| Menu | Layout, groups and photos. U2 replaces the plain form and keeps the places | U2 |
| Menu | "Add", minus, count and plus, "View cart" bar, closed or paused notice | U4 |
| Order status | Full result cards, "please call" | U5 |
| Every administrator page | New order banner and sound | U6 |
| Every administrator page | Ordering status, "Pause" and "Start taking orders" | U3, with U6 adding "stopped by an unseen order" |
| Order details | History, till mark, warning, block this number | U6 |
| Order details | Change rider, results, cancel | U7 |
| Order details | Test mark | U8 |
| My deliveries | Cash total | U8 |
| My deliveries | Cancelled or given to someone else | U7 |
| Delivery details | "Not delivered" | U7 |

An empty place shows nothing. A unit can therefore be built and tested before the others.

## C7: Current Dishes and Prices

**U2 provides it. U4 uses it.**

```yaml
inProcess:
  owner: u2-menu
  block: Menu
  operations:
    currentDishes:
      input: {dishIds: list}
      output: [{dishId: text, name: text, price: whole rupees, canOrder: yes or no}]
      note: a dish that is unknown or off the menu comes back with canOrder no, and never as an error
```

## C8: Can Customers Order?

**U3 provides it. U4 and U6 use it.**

```yaml
inProcess:
  owner: u3-hours-and-area
  block: RestaurantSettings and Ordering
  operations:
    canOrder:
      input: {at: date and time}
      output:
        allowed: yes or no
        reasons: [closed, pausedByAdministrator, stoppedByUnseenOrder]
        nextChange: next opening or closing time
      note: allowed is yes only when there are no reasons
    addReason:
      input: {name: text, check: a rule that answers yes or no}
      usedBy: u6-order-handling, for stoppedByUnseenOrder
    setPause:
      input: {paused: yes or no, by: Person}
      note: ends only the administrator's own pause, never stoppedByUnseenOrder
    orderingTerms:
      input: {}
      output: {minimumOrder: whole rupees, pinCodesServed: list}
```

Customers see closed or paused, and never why it is paused. Administrators see every reason.

## C9: Which Business Day?

**U1 builds it, because its viewing key needs it. U3 then owns it. U4 to U8 use it.** The request never changes when it moves.

```yaml
inProcess:
  owner: u3-hours-and-area
  builtFirstBy: u1-first-order
  block: RestaurantSettings
  operations:
    businessDayOf:
      input: {at: date and time}
      output: {businessDay: date, endsAt: date and time}
      rule: from 5 am to 5 am, India time. 1 am on 2 March belongs to 1 March
```

## C10: Delivery Results and Cash

**U7 provides it. U8 uses it.**

```yaml
inProcess:
  owner: u7-delivery-changes
  block: Delivery
  operations:
    paidDeliveries:
      input: {fromBusinessDay: date, toBusinessDay: date, riderId: optional}
      output: [{orderNumber: text, riderId: text, riderName: text, businessDay: date, cash: whole rupees}]
      rules:
        - includes only orders whose result is delivered now
        - leaves out test orders
        - businessDay is the day the order first finished, or finished again after a same-day undo
        - riderId is the rider who has the order when it is delivered
```

| Correction | Cash | Rider | Day |
|---|---|---|---|
| Undone on the same day, then delivered again | Counts once, when delivered again | Whoever has it then | The same day |
| Earlier day: delivered to not delivered | Removed | None | Leaves the original day |
| Earlier day: not delivered to delivered (Q3) | The order's total | The last rider who had it, even if since removed | The original day |

Every total and count comes from this list, so they always agree. U8 stores no totals.

## C11: Requests From Customers' Pages

**Used by customers' phones.** No sign-in is needed. An order is opened by its viewing key, or by its order number and mobile number together.

```yaml
openapi: 3.0.3
info: {title: Customer pages, version: 1.0.0}
paths:
  /api/restaurant:
    get:
      summary: Name, phone, licence number, whether customers can order, and when the business day ends
      x-unit: u3-hours-and-area
      responses:
        '200': {description: Restaurant information}
  /api/menu:
    get:
      summary: Groups and dishes on the menu, with prices, photos and sold out
      x-unit: u2-menu
      responses:
        '200': {description: The menu}
  /api/cart/check:
    post:
      summary: Checks a cart without ordering. Gives current prices, the total and every problem
      x-unit: u4-cart-and-checkout
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [lines]
              properties:
                lines: {$ref: '#/components/schemas/Lines'}
                pinCode: {type: string}
      responses:
        '200': {description: Current lines, total and a list of problems, which may be empty}
  /api/orders:
    post:
      summary: Places one order
      x-unit: u1-first-order
      x-extended-by: u4-cart-and-checkout
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/PlaceOrder'}
      responses:
        '201':
          description: The order is saved
          content:
            application/json:
              schema: {$ref: '#/components/schemas/PlacedOrder'}
        '200': {description: The same checkout key was used before. The first order is given again}
        '409': {$ref: '#/components/responses/Refused'}
        '422': {$ref: '#/components/responses/Refused'}
  /api/orders/{orderNumber}:
    get:
      summary: One order's progress, for the person who placed it
      x-unit: u1-first-order
      x-extended-by: u5-order-tracking
      parameters:
        - {name: orderNumber, in: path, required: true, schema: {type: string}}
        - {name: X-Viewing-Key, in: header, required: true, schema: {type: string}}
      responses:
        '200':
          description: The order as the customer sees it
          content:
            application/json:
              schema: {$ref: '#/components/schemas/CustomerOrder'}
        '404': {$ref: '#/components/responses/Refused'}
  /api/orders/find:
    post:
      summary: Finds an order by its number and mobile number, and gives a new viewing key
      x-unit: u5-order-tracking
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [orderNumber, mobileNumber]
              properties:
                orderNumber: {type: string}
                mobileNumber: {type: string, pattern: '^[0-9]{10}$'}
      responses:
        '200':
          description: Found
          content:
            application/json:
              schema: {$ref: '#/components/schemas/PlacedOrder'}
        '404': {$ref: '#/components/responses/Refused'}
        '429': {$ref: '#/components/responses/Refused'}
components:
  responses:
    Refused:
      description: Nothing was saved
      content:
        application/json:
          schema: {$ref: '#/components/schemas/Refusals'}
  schemas:
    Lines:
      type: array
      minItems: 1
      items:
        type: object
        required: [dishId, quantity]
        properties:
          dishId: {type: string}
          quantity: {type: integer, minimum: 1, maximum: 20}
    PlaceOrder:
      type: object
      required: [checkoutKey, lines, totalSeen, customer, consent]
      properties:
        checkoutKey: {type: string}
        lines: {$ref: '#/components/schemas/Lines'}
        totalSeen: {type: integer}
        consent: {type: boolean}
        customer:
          type: object
          required: [name, mobileNumber, address, pinCode]
          properties:
            name: {type: string}
            mobileNumber: {type: string, pattern: '^[0-9]{10}$'}
            address: {type: string}
            pinCode: {type: string, pattern: '^[0-9]{6}$'}
            landmark: {type: string}
    PlacedOrder:
      type: object
      required: [orderNumber, viewingKey]
      properties:
        orderNumber: {type: string}
        viewingKey: {type: string}
    CustomerOrder:
      type: object
      required: [orderNumber, step, finishedSteps, lines, total, askToCall, asOf]
      properties:
        orderNumber: {type: string}
        step: {type: string, enum: [placed, riderAssigned, onItsWay, delivered, notDelivered, cancelled]}
        finishedSteps:
          type: array
          items:
            type: object
            properties:
              step: {type: string}
              at: {type: string, format: date-time}
        lines:
          type: array
          items:
            type: object
            properties:
              dishName: {type: string}
              unitPrice: {type: integer}
              quantity: {type: integer}
        total: {type: integer}
        address: {type: string}
        askToCall: {type: boolean, description: The order has not been seen for 5 minutes}
        asOf: {type: string, format: date-time}
    Refusals:
      type: object
      required: [refusals]
      properties:
        refusals:
          type: array
          minItems: 1
          items:
            type: object
            required: [code, message]
            properties:
              code: {type: string}
              message: {type: string}
              field: {type: string}
              dishId: {type: string}
```

**How long a viewing key works**

| Key from | Works until |
|---|---|
| Placing the order | The end of the business day in which the order finished |
| "Find my order" | 12 hours later (a proposal) |

The key travels with the request and is never part of a web address that could be shared or recorded.

## C12: Requests From Staff Pages

**Used by administrators and riders after they sign in.** Every request except signing in goes through C3 first.

```yaml
openapi: 3.0.3
info: {title: Staff pages, version: 1.0.0}
security:
  - signIn: []
paths:
  /api/staff/sign-in:
    post:
      summary: Signs in, and says which role the person has
      x-unit: u1-first-order
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [username, password]
              properties:
                username: {type: string}
                password: {type: string, format: password}
      responses:
        '200': {description: Signed in for at least 12 hours}
        '401': {$ref: '#/components/responses/Refused'}
        '429': {$ref: '#/components/responses/Refused'}
  /api/staff/sign-out:
    post:
      summary: Ends this sign-in
      x-unit: u1-first-order
      responses:
        '204': {description: Signed out}
  /api/staff/riders:
    get:
      summary: Riders who can be given an order
      x-unit: u1-first-order
      x-role: administrator
      responses:
        '200': {description: List of riders}
  /api/staff/orders:
    get:
      summary: Orders in progress and finished today, or a search by order number or date
      x-unit: u1-first-order
      x-extended-by: u6-order-handling
      x-role: administrator
      parameters:
        - {name: orderNumber, in: query, schema: {type: string}}
        - {name: businessDay, in: query, schema: {type: string, format: date}}
      responses:
        '200': {description: List of orders with their next action}
  /api/staff/orders/{orderNumber}:
    get:
      summary: One order. A rider sees only their own, and no customer details once it is finished
      x-unit: u1-first-order
      x-extended-by: u6-order-handling
      x-role: administrator or assigned rider
      parameters:
        - {$ref: '#/components/parameters/OrderNumber'}
      responses:
        '200': {description: The order}
        '403': {$ref: '#/components/responses/Refused'}
        '404': {$ref: '#/components/responses/Refused'}
  /api/staff/orders/{orderNumber}/actions:
    post:
      summary: Does one thing to an order
      x-unit: u1-first-order
      x-extended-by: u6-order-handling, u7-delivery-changes, u8-staff-and-totals
      x-role: depends on the action
      parameters:
        - {$ref: '#/components/parameters/OrderNumber'}
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/OrderAction'}
      responses:
        '200': {description: Done. Gives the order's new state}
        '403': {$ref: '#/components/responses/Refused'}
        '409': {$ref: '#/components/responses/Refused'}
        '422': {$ref: '#/components/responses/Refused'}
  /api/staff/deliveries:
    get:
      summary: The signed-in rider's own deliveries, and their cash total for the business day
      x-unit: u1-first-order
      x-extended-by: u7-delivery-changes, u8-staff-and-totals
      x-role: rider
      responses:
        '200': {description: List of deliveries and today's cash total}
  /api/staff/new-orders:
    get:
      summary: The oldest unseen order, how many others are waiting, and whether ordering has stopped
      x-unit: u6-order-handling
      x-role: administrator
      responses:
        '200': {description: What the banner shows}
  /api/staff/blocked-numbers:
    get:
      summary: Blocked numbers, with dates
      x-unit: u6-order-handling
      x-role: administrator
      responses:
        '200': {description: List of blocked numbers}
    post:
      summary: Blocks or unblocks a number. The number is in the request, never in the address
      x-unit: u6-order-handling
      x-role: administrator
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [mobileNumber, blocked]
              properties:
                mobileNumber: {type: string, pattern: '^[0-9]{10}$'}
                blocked: {type: boolean}
      responses:
        '200': {description: Saved}
        '422': {$ref: '#/components/responses/Refused'}
  /api/staff/dishes:
    get:
      summary: Every dish, including sold out
      x-unit: u2-menu
      x-role: administrator
      responses:
        '200': {description: List of dishes and groups}
    post:
      summary: Adds a dish
      x-unit: u2-menu
      x-role: administrator
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/Dish'}
      responses:
        '201': {description: Saved}
        '422': {$ref: '#/components/responses/Refused'}
  /api/staff/dishes/{dishId}:
    put:
      summary: Saves changes to a dish, including sold out and back on
      x-unit: u2-menu
      x-role: administrator
      parameters:
        - {$ref: '#/components/parameters/DishId'}
      requestBody:
        required: true
        content:
          application/json:
            schema: {$ref: '#/components/schemas/Dish'}
      responses:
        '200': {description: Saved}
        '422': {$ref: '#/components/responses/Refused'}
    delete:
      summary: Takes a dish off the menu. Past orders keep it
      x-unit: u2-menu
      x-role: administrator
      parameters:
        - {$ref: '#/components/parameters/DishId'}
      responses:
        '204': {description: Off the menu}
  /api/staff/dishes/{dishId}/photo:
    put:
      summary: Saves a photo of up to 5 MB
      x-unit: u2-menu
      x-role: administrator
      parameters:
        - {$ref: '#/components/parameters/DishId'}
      requestBody:
        required: true
        content:
          image/*:
            schema: {type: string, format: binary}
      responses:
        '200': {description: Saved}
        '413': {$ref: '#/components/responses/Refused'}
  /api/staff/settings:
    get:
      summary: Opening hours, PIN codes, minimum order and pause
      x-unit: u3-hours-and-area
      x-role: administrator
      responses:
        '200': {description: Settings, and every reason why customers cannot order}
    put:
      summary: Saves opening hours, PIN codes and the minimum order
      x-unit: u3-hours-and-area
      x-role: administrator
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [openingHours, pinCodes, minimumOrder]
              properties:
                openingHours:
                  type: array
                  minItems: 7
                  maxItems: 7
                  items:
                    type: object
                    required: [weekday, isOpen]
                    properties:
                      weekday: {type: string}
                      isOpen: {type: boolean}
                      opensAt: {type: string}
                      closesAt: {type: string}
                pinCodes:
                  type: array
                  items: {type: string, pattern: '^[0-9]{6}$'}
                minimumOrder: {type: integer, minimum: 0}
      responses:
        '200': {description: Saved}
        '422': {$ref: '#/components/responses/Refused'}
  /api/staff/pause:
    put:
      summary: Pauses or restarts ordering
      x-unit: u3-hours-and-area
      x-role: administrator
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [paused]
              properties:
                paused: {type: boolean}
      responses:
        '200': {description: Saved. Lists any reason that still stops ordering}
  /api/staff/members:
    get:
      summary: Everyone who can sign in
      x-unit: u8-staff-and-totals
      x-role: administrator
      responses:
        '200': {description: List of staff, without passwords}
    post:
      summary: Adds a person
      x-unit: u8-staff-and-totals
      x-role: administrator
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [username, role, password]
              properties:
                username: {type: string}
                role: {type: string, enum: [administrator, rider]}
                password: {type: string, format: password, minLength: 8}
      responses:
        '201': {description: Added}
        '422': {$ref: '#/components/responses/Refused'}
  /api/staff/members/{staffId}:
    delete:
      summary: Removes a person's access within 1 minute
      x-unit: u8-staff-and-totals
      x-role: administrator
      parameters:
        - {$ref: '#/components/parameters/StaffId'}
      responses:
        '204': {description: Removed}
        '409': {$ref: '#/components/responses/Refused'}
  /api/staff/members/{staffId}/password:
    put:
      summary: Sets a new password. The old one and all other sign-ins stop
      x-unit: u8-staff-and-totals
      x-role: administrator
      parameters:
        - {$ref: '#/components/parameters/StaffId'}
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [password]
              properties:
                password: {type: string, format: password, minLength: 8}
      responses:
        '204': {description: Saved}
        '422': {$ref: '#/components/responses/Refused'}
  /api/staff/reports/cash:
    get:
      summary: Each rider's cash total and number of paid deliveries for one business day
      x-unit: u8-staff-and-totals
      x-role: administrator
      parameters:
        - {name: businessDay, in: query, required: true, schema: {type: string, format: date}}
      responses:
        '200': {description: One line for each rider}
  /api/staff/reports/order-count:
    get:
      summary: Delivered and paid orders between two business days, both included
      x-unit: u8-staff-and-totals
      x-role: administrator
      parameters:
        - {name: from, in: query, required: true, schema: {type: string, format: date}}
        - {name: to, in: query, required: true, schema: {type: string, format: date}}
      responses:
        '200': {description: The count}
components:
  securitySchemes:
    signIn: {type: apiKey, in: cookie, name: staff_sign_in}
  parameters:
    OrderNumber: {name: orderNumber, in: path, required: true, schema: {type: string}}
    DishId: {name: dishId, in: path, required: true, schema: {type: string}}
    StaffId: {name: staffId, in: path, required: true, schema: {type: string}}
  responses:
    Refused:
      description: Nothing was saved
      content:
        application/json:
          schema:
            type: object
            required: [refusals]
            properties:
              refusals:
                type: array
                minItems: 1
                items:
                  type: object
                  required: [code, message]
                  properties:
                    code: {type: string}
                    message: {type: string}
                    field: {type: string}
              currentOrder: {type: object, description: Only with ALREADY_CHANGED}
  schemas:
    OrderAction:
      type: object
      required: [action, requestKey]
      properties:
        action:
          type: string
          enum: [seen, tellKitchen, assignRider, changeRider, pickUp, deliver, failDelivery,
                 undoResult, correctEarlierResult, cancel, setTillMark, setTestMark]
        requestKey: {type: string}
        expectedStep: {type: string, description: Needed for every action except seen and the two marks}
        riderId: {type: string, description: 'assignRider, changeRider, and undoResult when the rider was removed'}
        expectedRiderId: {type: string, description: changeRider only}
        cashConfirmed: {type: integer, description: deliver only. Must equal the order's total}
        notDeliveredReason: {type: string, enum: [customerAbsent, refusedToPay, problemOnOurSide]}
        cancellationReason: {type: string, description: cancel only}
        newResult: {type: string, enum: [delivered, notDelivered]}
        value: {type: boolean, description: setTillMark and setTestMark only}
    Dish:
      type: object
      required: [name, dishGroup, price, soldOut]
      properties:
        name: {type: string}
        dishGroup: {type: string}
        price: {type: integer, minimum: 1}
        description: {type: string}
        soldOut: {type: boolean}
```

**Which unit adds each action**

| Action | Unit | Who |
|---|---|---|
| tellKitchen, assignRider | U1 | Administrator |
| pickUp | U1 | Assigned rider |
| deliver | U1 for the rider, U7 for the administrator | Both |
| seen, setTillMark | U6 | Administrator |
| changeRider, undoResult, correctEarlierResult, cancel | U7 | Administrator |
| failDelivery | U7 | Both |
| setTestMark | U8 | Administrator |

## Contract Ownership Rules

1. The owner in the first table writes the contract, keeps it up to date and tests it.
2. **Changing or removing something** needs the agreement of the owner and of every developer whose unit uses it, on the pull request (Q1). The pull request changes this document and the code together.
3. **Adding something** needs no agreement beyond the usual pull request approval. Units ignore information they do not know.
4. New words in C1, such as another failure reason, count as a change, because every unit that lists them must handle them.
5. The provider has a test for each contract, and each user has a test for how it uses it. Both run on every pull request.
6. The web pages and the program are released together. A page left open from before a release still works if only additions were made. Otherwise it is told RELOAD_NEEDED.

## What This Changes in Earlier Documents

Where this list differs from an earlier document, **this list counts**.

| Change | Affects | Settles |
|---|---|---|
| U1 also builds a plain welcome page, and plain "Cancelled" and "Not delivered" messages on the status page | U1 and the screen table in `unit-of-work.md` | Units findings R-01 and R-02 |
| U4 builds the menu's "Add", minus, count and plus, the "View cart" bar, the closed or paused notice, and the privacy link | U2, U3 and U4, and the row for C2 in the screen table | Units finding R-03 |
| U1 defines the failure reasons, marks and history kinds for every unit | U1 | Units finding R-04 |
| "Back on its way" applies only on the same business day | AC3.6.1, AC3.6.2, and the "Not delivered yet" pop-up | Units finding R-05 |
| U6 adds "Quiet for 1 minute" next to the new order banner | FR5.1, AC3.1.1, AC3.1.2 | Units finding R-06, mockups finding R-09 |
| Menu, RestaurantSettings and Ordering also ask Staff | `components.md`: diagram and tables | Design finding R-01 |

The number of units, and which units need which, stay the same. U2, U3, U5 and U7 can be built in parallel after U1.

**Correcting an order from an earlier day.** The button says "Change result" instead of "Not delivered yet". The pop-up says: "Change order 1040 from 24 December to Not delivered? ₹275 will leave Rider A's total for that day." In the other direction, it says: "Change order 1040 from 24 December to Delivered and paid? ₹275 will be added to Rider A's total for that day." The buttons are "Go back" and "Change result".

**Quiet for 1 minute.** It silences the sound on that one computer. The banner stays, and the 5 and 10 minute limits carry on. If another order arrives in that minute, the sound starts again, so that no order goes unnoticed. That last point is the architect's suggestion.

### Added Checks

| Check | Given, when, then | Unit | Source |
|---|---|---|---|
| CC1 | Given an order was marked as not delivered on an earlier day, when the administrator changes it to delivered and paid, then the cash is added to the last rider's total for the original day, and today's totals stay the same | U7, U8 | Q3 |
| CC2 | Given a new order's sound is playing, when I press "Quiet for 1 minute", then the sound stops and the banner stays. If the order is still unseen after 1 minute, the sound returns | U6 | Q4 |
| CC3 | Given the sound is quiet, when another order arrives, then the sound starts again | U6 | Suggestion |
| CC4 | Given only U1 is built, when an order is cancelled or not delivered, then the customer's page says so in plain words | U1 | Q2 |
| CC5 | Given a request took more than 10 seconds, when I press "Try again", then the action happens once at most | U1 | Summary |
| CC6 | Given the restaurant is closed or ordering is paused, when I open the menu, then there are no "Add" buttons, and a notice says why | U4 | Q2, AC1.1.2, AC1.1.3 |

## Open Questions

| Contract | Question | Blocks |
|---|---|---|
| C6 | How do open pages get fresh information within 15 seconds? | U1. Decided in NFR Design |
| C11 | How is a device recognised, so that wrong tries can be counted? | U1, U5. Decided in NFR Design |
| C12 | How are staff sign-ins protected against misuse from other websites? | U1. Decided in NFR Design |
| C11 | Is 12 hours right for a key from "Find my order"? | U5. Product owner and lead developer |
| C5 | The wording of the privacy notice | Real customers using U4. Product owner |
| All | The lead developer has not reviewed these contracts | U1. Lead developer |
