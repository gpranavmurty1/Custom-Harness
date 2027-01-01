# Components: Food Delivery App

The main building blocks of the app, what each is responsible for, and which one owns each piece of information. It is based on `requirements.md`, `stories.md`, `team-practices.md`, the changes listed in `mockups.md` (MC numbers), and the answers in `domain-design-questions.md` (Q numbers). The reasons behind the main choices are in `decisions.md`.

**In short:** seven building blocks. Two are websites, one for customers and one for staff. Five hold the rules: **Menu**, **RestaurantSettings**, **Ordering**, **Delivery** and **Staff**. Ordering is the heart of the app, because it alone decides which step an order is at.

This document does not decide how the blocks are hosted, or which programming tools are used. Later steps do that.

## Component Catalogue

This block is the source for every table below it.

```yaml
components:
  - name: CustomerWebsite
    summary: The pages that customers use on their phones
    behaviour: >
      Shows whether customers can order, the menu, the cart, checkout and an order's progress.
      Keeps the cart and the numbers of this phone's orders on the phone itself, never on a server.
      The cart is emptied when the business day ends. A finished order leaves the welcome page, except that a
      cancelled or not delivered order stays until the business day ends. Prices and totals shown are for
      information only: Ordering checks everything again. Sends one checkout key for each checkout, and sends
      the same key when it tries again. Never holds staff information.
    responsibilities:
      - Customer screens C1 to C6 and all their states
      - The cart, and the list of orders placed on this phone
      - Clear messages for errors, loading and a lost connection
    depends_on:
      - component: Menu
        interaction: Shows dishes, prices and what is sold out
        style: sync
      - component: RestaurantSettings
        interaction: Shows opening hours, the minimum order and the restaurant's own details
        style: sync
      - component: Ordering
        interaction: Asks whether ordering is possible, checks the cart, places an order, shows and finds orders
        style: sync
    dependents: []
    entities:
      - name: Cart
        identifier: phoneKey
        attributes: [phoneKey, dishes, quantities, businessDay]
        references:
          - entity: Dish
            owned_by: Menu
            relationship: each line of a Cart names one Dish
      - name: RememberedOrder
        identifier: orderNumber
        attributes: [orderNumber, viewingKey]
        references:
          - entity: Order
            owned_by: Ordering
            relationship: each RememberedOrder points to one Order placed on this phone

  - name: StaffWebsite
    summary: The pages that administrators and riders use
    behaviour: >
      Shows administrators screens A1 to A8 and riders screens R1 to R3, after sign-in. Passes the signed-in
      person along with every request, and each block checks for itself that the person may do it, so hiding a
      button is never the only protection. Shows the new order banner and repeats the sound until Ordering says
      that no new order is waiting. Warns when sound is blocked or the connection has been lost for 30 seconds.
      Sends every cancellation through Delivery. Opens directions in the rider's own maps app.
    responsibilities:
      - Administrator, rider and sign-in screens, and all their states
      - The new order banner, sound and warnings
      - Showing people what changed when someone else acted first
    depends_on:
      - component: Menu
        interaction: Adds, edits and removes dishes, and marks them as sold out
        style: sync
      - component: RestaurantSettings
        interaction: Changes hours, PIN codes and the minimum order, and pauses or restarts ordering
        style: sync
      - component: Ordering
        interaction: Lists and finds orders, marks them as seen, told to the kitchen, in the till or a test, blocks numbers and counts successful orders
        style: sync
      - component: Delivery
        interaction: Assigns and changes riders, records pickups and results, undoes results, cancels orders and shows cash totals
        style: sync
      - component: Staff
        interaction: Signs people in, and adds, removes and resets passwords
        style: sync
    dependents: []
    external_dependencies:
      - name: Maps app on the rider's phone
        kind: third-party-api
        purpose: Directions to the customer's address, opened only when the rider asks
    entities: []

  - name: Menu
    summary: The dishes, their prices and photos, and whether they are on sale
    behaviour: >
      A dish needs a name, a group and a price above zero, in whole rupees. A photo can be up to 5 MB.
      A sold-out dish stays visible but cannot be ordered. A dish taken off the menu is hidden from customers,
      and is kept so that past orders still make sense. Only an administrator can change anything.
    responsibilities:
      - Dishes, groups, prices, descriptions and photos
      - Sold out, back on, and taken off the menu
      - Giving the current price and availability of any dish
    depends_on: []
    dependents:
      - component: CustomerWebsite
        interaction: Shows dishes, prices and what is sold out
      - component: StaffWebsite
        interaction: Adds, edits and removes dishes, and marks them as sold out
      - component: Ordering
        interaction: Checks each dish's current price and availability
    external_dependencies:
      - name: App database
        kind: database
        purpose: Keeps dishes and groups
      - name: Photo storage
        kind: object-store
        purpose: Keeps dish photos
    entities:
      - name: Dish
        identifier: dishId
        attributes: [dishId, name, description, price, photo, soldOut, onMenu, dishGroupId]
      - name: DishGroup
        identifier: dishGroupId
        attributes: [dishGroupId, name, position]

  - name: RestaurantSettings
    summary: When, where and on what terms the restaurant takes orders
    behaviour: >
      Opening hours are set for each day, in India time, and may run past midnight. Orders are allowed from the
      opening time until just before the closing time. A PIN code has exactly 6 digits. The minimum order is a
      whole number of rupees, and zero means none. A pause set by an administrator stays until an administrator
      ends it. Decides which business day a moment belongs to: from 5 am to 5 am. Only an administrator can
      change anything. Changes apply from the next order.
    responsibilities:
      - Opening hours, and the next opening or closing time
      - PIN codes served, and the minimum order
      - The administrator's own pause
      - The business day rule
      - The restaurant's name, phone number and licence number
    depends_on: []
    dependents:
      - component: CustomerWebsite
        interaction: Shows opening hours, the minimum order and the restaurant's own details
      - component: StaffWebsite
        interaction: Changes hours, PIN codes and the minimum order, and pauses or restarts ordering
      - component: Ordering
        interaction: Checks hours, pause, PIN code and minimum order, and finds the business day
      - component: Delivery
        interaction: Finds the business day for cash totals
    external_dependencies:
      - name: App database
        kind: database
        purpose: Keeps the settings
    entities:
      - name: OpeningHours
        identifier: weekday
        attributes: [weekday, isOpen, opensAt, closesAt]
      - name: ServedPinCode
        identifier: pinCode
        attributes: [pinCode]
      - name: OrderingTerms
        identifier: restaurantId
        attributes: [restaurantId, minimumOrder, pausedByAdministrator]
      - name: RestaurantProfile
        identifier: restaurantId
        attributes: [restaurantId, name, phoneNumber, licenceNumber]

  - name: Ordering
    summary: Every order from checkout to its final step, and the rules for each change
    behaviour: >
      The only block that changes an order's step. Each request says which step it expects the order to be at. If
      the order has moved on, nothing changes and the caller is told the current step, so the first action
      saved counts. Placing an order checks opening hours, both kinds of pause, dishes, prices, minimum, PIN
      code, consent and blocked numbers together, and saves the whole order or nothing. The same checkout key
      always returns the same order, so trying again never creates a second one. Dishes, prices and total are
      copied onto the order and never change afterwards.
      Marking the kitchen as told also marks the order as seen. A rider can be assigned only after that.
      If an order has not been seen for 5 minutes, its customer is asked to call. After 10 minutes, new orders
      are refused until every new order has been seen or cancelled. This stop is separate from the
      administrator's pause, and both must be clear before orders restart.
      "Problem on our side" never leads to a warning. The other two reasons warn for 90 days, unless the order
      was a test or was corrected. Finding an order needs its number and mobile number, and a device waits 15
      minutes after 5 wrong tries in 15 minutes. Customers never learn that a number is blocked.
      Customer details and any typed cancellation reason are erased 90 days after an order finishes.
      Every change is added to the order's history with the person and the time.
    responsibilities:
      - Whether customers can order right now, and why not
      - Checking a cart and placing an order once
      - The order's step, its history, and the seen, kitchen, till and test marks
      - Finding orders, by number or date for administrators, and by number and mobile number for customers
      - Warnings and blocked numbers
      - Erasing customer details after 90 days
      - Counting delivered and paid orders between two dates
    depends_on:
      - component: Menu
        interaction: Checks each dish's current price and availability
        style: sync
      - component: RestaurantSettings
        interaction: Checks hours, pause, PIN code and minimum order, and finds the business day
        style: sync
    dependents:
      - component: CustomerWebsite
        interaction: Asks whether ordering is possible, checks the cart, places an order, shows and finds orders
      - component: StaffWebsite
        interaction: Lists and finds orders, marks them as seen, told to the kitchen, in the till or a test, blocks numbers and counts successful orders
      - component: Delivery
        interaction: Asks for an order to move to its next step, and reads what the rider needs
    external_dependencies:
      - name: App database
        kind: database
        purpose: Keeps orders, their history and blocked numbers
    entities:
      - name: Order
        identifier: orderNumber
        attributes: [orderNumber, checkoutKey, viewingKey, step, total, placedAt, seenAt, finishedAt, toldKitchen, enteredInTill, isTest, notDeliveredReason, cancellationReason]
      - name: OrderLine
        identifier: orderLineId
        attributes: [orderLineId, orderNumber, dishName, unitPrice, quantity]
        references:
          - entity: Dish
            owned_by: Menu
            relationship: each OrderLine was made from one Dish, and keeps its own copy of the name and price
      - name: CustomerDetails
        identifier: orderNumber
        attributes: [orderNumber, name, mobileNumber, address, pinCode, landmark, consentGivenAt]
      - name: OrderEvent
        identifier: orderEventId
        attributes: [orderEventId, orderNumber, whatHappened, happenedAt, doneBy]
        references:
          - entity: StaffMember
            owned_by: Staff
            relationship: each OrderEvent done by staff names one StaffMember
      - name: BlockedNumber
        identifier: mobileNumber
        attributes: [mobileNumber, blockedAt, blockedBy]
        references:
          - entity: StaffMember
            owned_by: Staff
            relationship: each BlockedNumber names the StaffMember who blocked it
      - name: OrderSearchLimit
        identifier: deviceKey
        attributes: [deviceKey, wrongTries, waitUntil]

  - name: Delivery
    summary: Who is delivering each order, what happened at the door, and the cash collected
    behaviour: >
      Gives an order to one rider at a time, and only to a rider who can still sign in. The administrator can
      change the rider at any time until the order is finished, including after pickup. A rider sees only their
      own deliveries, and stops seeing the customer's details as soon as the order is finished or given to
      someone else. Only the assigned rider can record a pickup. The assigned rider or an administrator can
      record "delivered and paid" or "not delivered". The cash counts toward the rider who has the order at
      that moment. "Not delivered" needs one of three reasons: customer absent, refused to pay, or problem on
      our side. Undoing a result needs a rider who can still sign in, so another must be chosen if the first
      has been removed. Every cancellation comes through here, with or without a rider, so that the rider is
      released. A change is complete only when Delivery, Ordering and Staff have all accepted it. If one
      refuses, none of it is saved.
    responsibilities:
      - Which rider has which order
      - Pickup, delivered and paid, not delivered, undo and cancel
      - Each rider's own list of deliveries
      - Cash totals for each rider and business day, worked out from paid deliveries and leaving out tests
    depends_on:
      - component: Ordering
        interaction: Asks for an order to move to its next step, and reads what the rider needs
        style: sync
      - component: Staff
        interaction: Checks that a rider can take an order, and holds or releases them
        style: sync
      - component: RestaurantSettings
        interaction: Finds the business day for cash totals
        style: sync
    dependents:
      - component: StaffWebsite
        interaction: Assigns and changes riders, records pickups and results, undoes results, cancels orders and shows cash totals
    external_dependencies:
      - name: App database
        kind: database
        purpose: Keeps assignments and cash collected
    entities:
      - name: DeliveryAssignment
        identifier: assignmentId
        attributes: [assignmentId, orderNumber, riderId, assignedAt, pickedUpAt, endedAt, cashCollected]
        references:
          - entity: Order
            owned_by: Ordering
            relationship: each DeliveryAssignment is for one Order. An Order given to another rider has more than one, and only the latest is current
          - entity: StaffMember
            owned_by: Staff
            relationship: each DeliveryAssignment names one rider

  - name: Staff
    summary: Who works here, what they may do, and how they sign in
    behaviour: >
      Each sign-in has one role, administrator or rider. Usernames are unique and never used again. Passwords
      have at least 8 characters, and are stored so that nobody can read them. A device waits 15 minutes after
      5 wrong tries in 15 minutes. A username waits 15 minutes after 20 wrong tries in an hour, on any device.
      Messages never say whether a username exists. A sign-in lasts at least 12 hours. A new password ends the
      old one at once, along with that person's other sign-ins. Removing someone ends their access within 1
      minute, and their name is kept for past orders. The last administrator, or a rider who is held by an
      unfinished order, cannot be removed. Only an administrator can manage staff. The development team creates
      the first administrator, and can reset the only one.
    responsibilities:
      - Staff names, roles and passwords
      - Signing in and out, and limits on wrong tries
      - Confirming who is signed in and which role they have
      - Refusing to remove someone who is still needed
    depends_on: []
    dependents:
      - component: StaffWebsite
        interaction: Signs people in, and adds, removes and resets passwords
      - component: Delivery
        interaction: Checks that a rider can take an order, and holds or releases them
    external_dependencies:
      - name: App database
        kind: database
        purpose: Keeps staff and sign-ins
    entities:
      - name: StaffMember
        identifier: staffId
        attributes: [staffId, username, role, protectedPassword, removedAt]
      - name: SignIn
        identifier: signInId
        attributes: [signInId, staffId, startedAt, endsAt]
      - name: RiderHold
        identifier: orderNumber
        attributes: [orderNumber, staffId]
        references:
          - entity: Order
            owned_by: Ordering
            relationship: each RiderHold is for one unfinished Order
      - name: SignInLimit
        identifier: limitKey
        attributes: [limitKey, wrongTries, waitUntil]
```

## Component Diagram

An arrow means "asks".

```mermaid
graph TD
  CustomerWebsite -->|dishes and prices| Menu
  CustomerWebsite -->|hours and minimum order| RestaurantSettings
  CustomerWebsite -->|place and follow orders| Ordering
  StaffWebsite -->|manage dishes| Menu
  StaffWebsite -->|manage hours, area and pause| RestaurantSettings
  StaffWebsite -->|see and mark orders| Ordering
  StaffWebsite -->|riders, results, cancel, cash| Delivery
  StaffWebsite -->|sign in and manage staff| Staff
  Ordering -->|check dishes and prices| Menu
  Ordering -->|check hours, area and minimum| RestaurantSettings
  Delivery -->|move an order to its next step| Ordering
  Delivery -->|check and hold a rider| Staff
  Delivery -->|business day| RestaurantSettings
```

The same in words:

```text
CustomerWebsite    asks  Menu, RestaurantSettings, Ordering
StaffWebsite       asks  Menu, RestaurantSettings, Ordering, Delivery, Staff
Delivery           asks  Ordering, Staff, RestaurantSettings
Ordering           asks  Menu, RestaurantSettings
Menu, RestaurantSettings and Staff ask nobody
```

No two blocks depend on each other in a circle.

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| CustomerWebsite | Customers' pages | Menu, RestaurantSettings, Ordering | None | Cart, RememberedOrder |
| StaffWebsite | Administrators' and riders' pages | Menu, RestaurantSettings, Ordering, Delivery, Staff | None | None |
| Menu | Dishes, prices and photos | None | CustomerWebsite, StaffWebsite, Ordering | Dish, DishGroup |
| RestaurantSettings | When, where and on what terms orders are taken | None | CustomerWebsite, StaffWebsite, Ordering, Delivery | OpeningHours, ServedPinCode, OrderingTerms, RestaurantProfile |
| Ordering | Orders from checkout to the final step | Menu, RestaurantSettings | CustomerWebsite, StaffWebsite, Delivery | Order, OrderLine, CustomerDetails, OrderEvent, BlockedNumber, OrderSearchLimit |
| Delivery | Riders' orders, results and cash | Ordering, Staff, RestaurantSettings | StaffWebsite | DeliveryAssignment |
| Staff | People, roles and sign-in | None | StaffWebsite, Delivery | StaffMember, SignIn, RiderHold, SignInLimit |

## Entity Ownership

An entity is a kind of thing the app remembers. Each has exactly one owner. Other blocks have to ask the owner to change it.

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| Cart | CustomerWebsite | phoneKey | dishes, quantities, businessDay | Dish |
| RememberedOrder | CustomerWebsite | orderNumber | viewingKey | Order |
| Dish | Menu | dishId | name, description, price, photo, soldOut, onMenu, dishGroupId | None |
| DishGroup | Menu | dishGroupId | name, position | None |
| OpeningHours | RestaurantSettings | weekday | isOpen, opensAt, closesAt | None |
| ServedPinCode | RestaurantSettings | pinCode | None | None |
| OrderingTerms | RestaurantSettings | restaurantId | minimumOrder, pausedByAdministrator | None |
| RestaurantProfile | RestaurantSettings | restaurantId | name, phoneNumber, licenceNumber | None |
| Order | Ordering | orderNumber | checkoutKey, viewingKey, step, total, placedAt, seenAt, finishedAt, toldKitchen, enteredInTill, isTest, notDeliveredReason, cancellationReason | None |
| OrderLine | Ordering | orderLineId | orderNumber, dishName, unitPrice, quantity | Dish |
| CustomerDetails | Ordering | orderNumber | name, mobileNumber, address, pinCode, landmark, consentGivenAt | None |
| OrderEvent | Ordering | orderEventId | orderNumber, whatHappened, happenedAt, doneBy | StaffMember |
| BlockedNumber | Ordering | mobileNumber | blockedAt, blockedBy | StaffMember |
| OrderSearchLimit | Ordering | deviceKey | wrongTries, waitUntil | None |
| DeliveryAssignment | Delivery | assignmentId | orderNumber, riderId, assignedAt, pickedUpAt, endedAt, cashCollected | Order, StaffMember |
| StaffMember | Staff | staffId | username, role, protectedPassword, removedAt | None |
| SignIn | Staff | signInId | staffId, startedAt, endsAt | None |
| RiderHold | Staff | orderNumber | staffId | Order |
| SignInLimit | Staff | limitKey | wrongTries, waitUntil | None |

**Worth knowing**

- **CustomerDetails is separate from Order**, so personal details can be erased after 90 days while the order stays.
- **The viewing key** is a long secret that lets the phone that ordered open its order without typing anything. An order number alone never opens an order.
- **RiderHold** marks a rider as busy with an unfinished order. This is how Staff knows that a rider cannot be removed yet.

## External Dependencies

These are things the app uses, not parts the team builds.

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| StaffWebsite | Maps app on the rider's phone | third-party-api | Directions, only when the rider asks |
| Menu | App database | database | Dishes and groups |
| Menu | Photo storage | object-store | Dish photos |
| RestaurantSettings | App database | database | Settings |
| Ordering | App database | database | Orders, history and blocked numbers |
| Delivery | App database | database | Assignments and cash |
| Staff | App database | database | Staff and sign-ins |

"App database" can be one database, with each block using only its own part. Which one to use is decided later, within about ₹1,000 a month (NFR13).

Pressing "Directions" sends the customer's address to the rider's maps app. The privacy notice should say so.

## How an Order Moves Through the Blocks

| Moment | What happens | Who decides |
|---|---|---|
| Customer places an order | CustomerWebsite asks Ordering, which checks Menu and RestaurantSettings, then saves the order once | Ordering |
| Administrator tells the kitchen | StaffWebsite asks Ordering. The order also counts as seen | Ordering |
| Administrator assigns a rider | StaffWebsite asks Delivery, which holds the rider in Staff and asks Ordering for "Rider assigned" | All three must accept |
| Rider picks up | Delivery checks that it is still their order, then asks Ordering for "On its way" | Delivery, then Ordering |
| Rider delivers | Delivery asks Ordering for "Delivered", records the cash and releases the rider | All three must accept |
| Administrator cancels | Delivery asks Ordering to cancel, and releases the rider if there is one | Ordering, then Staff |
| Two people act at once | The first change saved counts. The second person is told the current step | Ordering for steps, Delivery for riders |

## Rationale

| Component | Why it is separate |
|---|---|
| CustomerWebsite | Different people, devices and speed needs from the staff pages. It keeps its information on the phone |
| StaffWebsite | Needs sign-in, sound and warnings. One website serves both roles, because they share sign-in and most of the same order information |
| Menu | Changes when the food changes. Useful without any orders |
| RestaurantSettings | Changes rarely. Several blocks need the same answer about hours and the business day |
| Ordering | One place for the riskiest rules: no lost orders, no doubles, one true step |
| Delivery | Different people and rules: riders, cash and who may see an address |
| Staff | Passwords and access need the most care, so they stay in one small block |

### The Options Considered

| Option | For | Against | Easy to change later? |
|---|---|---|---|
| **By job, five blocks and two websites** (chosen, Q7) | Each block has a clear purpose, and three developers can work side by side | Assigning and delivering involve three blocks that must agree | Yes, blocks can be joined |
| Delivery joined to Ordering | Fewer blocks that must agree | Ordering is already the largest, and would also hold cash and access to addresses | Splitting it later is harder |
| More, smaller blocks | Each is very simple | Too many connections for one restaurant and a small team | Yes, but it costs effort now |

**Alternatives rejected:** joining Delivery to Ordering, and splitting into more blocks, for the reasons in the table.

## What This Changes in Earlier Documents

Where this list differs from an earlier document, **this list counts**.

| Change | Affects | Source |
|---|---|---|
| Administrators can find any order by its number or date. A mistake can be corrected at any time, not only until 5 am | A1 and A2, US3.6, AC2.6.2 | Q1 |
| "Kitchen told" also marks an order as seen | FR5.1, US3.1, US3.3 | Q2 |
| "Problem on our side" is a third reason for "Not delivered", and never leads to a warning | FR7.6, FR6.7, AC4.4.2, AC3.8.2, R3 | Q3 |
| The administrator sees each order's history, with the person and time | A2, adds to US3.3 | Q4 |
| Pausing shows "Ordering is paused" and a "Start taking orders" button. If an unseen order also stopped it, the app says that this order must be seen first | Every administrator screen, AC3.2.3, AC5.4.2 | Summary |

Correcting an old order changes that earlier day's cash total and the count of successful orders. The history shows who changed it and when.

### Added Checks

| Check | Given, when, then | Story |
|---|---|---|
| DC1 | Given an order finished last week, when the administrator searches by its number or date, then it opens. After 90 days it shows "Details removed" | US3.3 |
| DC2 | Given a new order has not been seen, when I press "Kitchen told", then its sound stops and the customer's "please call" message goes away | US3.1 |
| DC3 | Given an order failed because of "Problem on our side", when the same number orders again, then there is no warning | US3.8 |
| DC4 | Given three people have acted on an order, when the administrator opens it, then each step shows the person and the time | US3.3 |
| DC5 | Given ordering is paused and an order has gone unseen for 10 minutes, when I press "Start taking orders", then orders stay stopped until that order is seen, and the screen says so | US5.4 |

## For Later Steps

| Point | Settle in |
|---|---|
| **Ordering, Delivery and Staff must be able to save one change together, or not at all.** Hosting them as one program with one database is the simplest way | Units Generation |
| How open pages get fresh information within 15 seconds | NFR Design |
| How a device is recognised for the limits on wrong tries | NFR Design |
| Alerts when ordering stops working (NFR6), backups, and erasing details from backups | NFR Requirements |
| Whether tax rules need details kept for longer than 90 days | Product owner, before NFR Requirements |
| The lead developer has not commented on this division | Lead developer, before the next step |
