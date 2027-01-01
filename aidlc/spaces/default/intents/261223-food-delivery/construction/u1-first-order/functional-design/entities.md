# What the App Remembers: U1 First Order

This document lists everything U1 stores, and which block owns it. It follows `components.md`, `contract-summary.md`, `unit-of-work.md`, `unit-of-work-story-map.md`, `stories.md`, `requirements.md` and the answers in `functional-design-questions.md` (Q numbers). The rules (BR numbers) are in `rules.md`, and what happens step by step is in `functional-spec.md`.

**For readers who are not developers:** the grey block is the exact version. The table after it says the same thing in words.

## Source of Truth

Types are logical. Developers choose the matching types of their tools. "Time" always means date and time with the +05:30 offset. "Money" is whole rupees.

```yaml
entities:
  - name: Dish
    owner: Menu
    description: Something customers can order. U1 has four fixed, made-up dishes. U2 takes this over
    attributes:
      - {name: dishId, type: text, required: true, unique: true}
      - {name: dishGroupId, type: text, required: true, references: DishGroup}
      - {name: name, type: text, required: true}
      - {name: description, type: text, required: false}
      - {name: price, type: money, required: true, min: 1}
      - {name: soldOut, type: yes or no, required: true, default: no}
      - {name: onMenu, type: yes or no, required: true, default: yes}
    constraints:
      - Photos are added by U2

  - name: DishGroup
    owner: Menu
    description: A heading on the menu
    attributes:
      - {name: dishGroupId, type: text, required: true, unique: true}
      - {name: name, type: text, required: true}
      - {name: position, type: whole number, required: true, min: 1}

  - name: RestaurantProfile
    owner: RestaurantSettings
    description: The restaurant's name and phone number, set by the development team in U1
    attributes:
      - {name: restaurantId, type: text, required: true, unique: true}
      - {name: name, type: text, required: true}
      - {name: phoneNumber, type: text, required: true, constraints: "10 digits. In the test version, the number of a team member who has agreed to it"}
    constraints:
      - There is exactly one

  - name: Order
    owner: Ordering
    description: One order, from checkout to its final step
    attributes:
      - {name: orderNumber, type: text, required: true, unique: true, constraints: "Digits only. Counts up from 1001 (Q1). Never reused"}
      - {name: checkoutKey, type: secret text, required: true, unique: true, constraints: "Made on the customer's phone. Cannot be guessed"}
      - {name: viewingKey, type: secret text, required: true, unique: true, constraints: "Made by the app. Cannot be guessed"}
      - {name: step, type: choice, required: true, default: placed, allowed: [placed, kitchenTold, riderAssigned, onItsWay, delivered, notDelivered, cancelled]}
      - {name: total, type: money, required: true, min: 1, constraints: "Equals the sum of unitPrice x quantity over its lines. Never changes"}
      - {name: placedAt, type: time, required: true}
      - {name: seenAt, type: time, required: false, constraints: "Set once and never removed"}
      - {name: finishedAt, type: time, required: false, constraints: "Set only while the step is delivered, notDelivered or cancelled"}
      - {name: toldKitchen, type: yes or no, required: true, default: no}
      - {name: enteredInTill, type: yes or no, required: true, default: no}
      - {name: isTest, type: yes or no, required: true, default: no}
      - {name: notDeliveredReason, type: choice, required: false, allowed: [customerAbsent, refusedToPay, problemOnOurSide]}
      - {name: cancellationReason, type: text, required: false, max: 200, constraints: "Erased together with CustomerDetails"}
    constraints:
      - notDeliveredReason is present exactly when the step is notDelivered
      - cancellationReason is present only when the step is cancelled
      - Only Ordering changes the step (ADR-002)

  - name: OrderLine
    owner: Ordering
    description: One dish in an order, copied from the menu when the order was placed
    attributes:
      - {name: orderLineId, type: text, required: true, unique: true}
      - {name: orderNumber, type: text, required: true, references: Order}
      - {name: dishId, type: text, required: true, references: Dish}
      - {name: dishName, type: text, required: true, constraints: Copied. Never changes}
      - {name: unitPrice, type: money, required: true, min: 1, constraints: Copied. Never changes}
      - {name: quantity, type: whole number, required: true, min: 1, max: 20}
    constraints:
      - An order has at least one line, and at most one line for each dish

  - name: CustomerDetails
    owner: Ordering
    description: Who ordered, and where to deliver. Kept apart from the order so that it can be erased
    attributes:
      - {name: orderNumber, type: text, required: true, unique: true, references: Order}
      - {name: name, type: text, required: true, max: 100}
      - {name: mobileNumber, type: text, required: true, constraints: Exactly 10 digits}
      - {name: address, type: text, required: true, max: 300}
      - {name: pinCode, type: text, required: true, constraints: Exactly 6 digits}
      - {name: landmark, type: text, required: false, max: 100}
      - {name: consentGivenAt, type: time, required: false, constraints: "Empty in U1, which has no consent box. Always required once U4 adds the box"}
    constraints:
      - Encrypted when stored (BR5.1)

  - name: OrderEvent
    owner: Ordering
    description: One line of an order's history
    attributes:
      - {name: orderEventId, type: text, required: true, unique: true}
      - {name: orderNumber, type: text, required: true, references: Order}
      - {name: whatHappened, type: choice, required: true, allowed: [placed, seen, kitchenTold, riderAssigned, riderChanged, pickedUp, delivered, notDelivered, cancelled, resultUndone, resultCorrected, tillMarkChanged, testMarkChanged, detailsRemoved]}
      - {name: happenedAt, type: time, required: true}
      - {name: position, type: whole number, required: true, min: 1, constraints: "Counts up within one order, so that lines with the same time stay in order"}
      - {name: doneBy, type: text, required: true, references: StaffMember, constraints: "A staffId, or the word customer, or the word app"}
      - {name: fromRiderId, type: text, required: false, references: StaffMember, constraints: "riderChanged, and resultUndone when another rider was chosen"}
      - {name: toRiderId, type: text, required: false, references: StaffMember, constraints: "riderAssigned and riderChanged, and resultUndone when another rider was chosen"}
      - {name: oldResult, type: choice, required: false, allowed: [delivered, notDelivered], constraints: resultUndone and resultCorrected}
      - {name: newResult, type: choice, required: false, allowed: [delivered, notDelivered], constraints: resultCorrected only}
      - {name: newValue, type: yes or no, required: false, constraints: tillMarkChanged and testMarkChanged only}
    constraints:
      - Never changed or deleted
      - Never contains a customer's details or a typed reason

  - name: ChangeReceipt
    owner: Ordering
    description: Remembers that a staff request was carried out, so that repeating it does nothing twice
    attributes:
      - {name: requestKey, type: text, required: true, unique: true, constraints: "Made by the staff page for each press"}
      - {name: staffId, type: text, required: true, references: StaffMember}
      - {name: orderNumber, type: text, required: true, references: Order}
      - {name: action, type: text, required: true}
      - {name: contentFingerprint, type: text, required: true, constraints: "Shows whether a repeated request asks for the same thing"}
      - {name: stepAfter, type: choice, required: true, allowed: [placed, kitchenTold, riderAssigned, onItsWay, delivered, notDelivered, cancelled]}
      - {name: savedAt, type: time, required: true}
    constraints:
      - Kept for at least 7 days
      - Never contains a customer's details

  - name: DeliveryAssignment
    owner: Delivery
    description: One rider having one order, from being given it until it ends for them
    attributes:
      - {name: assignmentId, type: text, required: true, unique: true}
      - {name: orderNumber, type: text, required: true, references: Order}
      - {name: riderId, type: text, required: true, references: StaffMember}
      - {name: assignedAt, type: time, required: true}
      - {name: pickedUpAt, type: time, required: false}
      - {name: endedAt, type: time, required: false}
      - {name: endedBecause, type: choice, required: false, allowed: [delivered, notDelivered, cancelled, givenToAnother]}
      - {name: cashCollected, type: money, required: false, constraints: "Present only when endedBecause is delivered. Equals the order's total"}
    constraints:
      - An order has at most one assignment that has not ended
      - The current assignment is the one with the latest assignedAt
      - endedAt and endedBecause are both present, or both empty
      - Never deleted, so that Delivery always knows who had an order (contract finding R-03)

  - name: StaffMember
    owner: Staff
    description: A person who can sign in
    attributes:
      - {name: staffId, type: text, required: true, unique: true}
      - {name: username, type: text, required: true, unique: true, min: 3, max: 40, constraints: "Compared without capital letters or spaces around it. Never used again, even after removal"}
      - {name: role, type: choice, required: true, allowed: [administrator, rider]}
      - {name: protectedPassword, type: protected text, required: true, constraints: "Stored so that nobody can read it. The password has at least 8 characters"}
      - {name: passwordSetAt, type: time, required: true}
      - {name: removedAt, type: time, required: false}

  - name: SignIn
    owner: Staff
    description: One person signed in on one device
    attributes:
      - {name: signInId, type: secret text, required: true, unique: true, constraints: Cannot be guessed}
      - {name: staffId, type: text, required: true, references: StaffMember}
      - {name: startedAt, type: time, required: true}
      - {name: endsAt, type: time, required: true, constraints: "The first 5 am that is at least 12 hours after startedAt (Q3)"}
      - {name: endedEarlyAt, type: time, required: false, constraints: "Signed out, removed, or password changed"}
    constraints:
      - A person may have several at once

  - name: SignInLimit
    owner: Staff
    description: Counts wrong sign-in tries for one device or one username
    attributes:
      - {name: limitKey, type: text, required: true, unique: true}
      - {name: kind, type: choice, required: true, allowed: [device, username]}
      - {name: wrongTryTimes, type: list of times, required: true, default: empty, constraints: "Only those still inside the counting time are kept"}
      - {name: waitUntil, type: time, required: false}

  - name: RiderHold
    owner: Staff
    description: Shows that a rider is needed for an unfinished order (ADR-005)
    attributes:
      - {name: orderNumber, type: text, required: true, unique: true, references: Order}
      - {name: staffId, type: text, required: true, references: StaffMember}
      - {name: heldAt, type: time, required: true}
    constraints:
      - Exists exactly while the order's current assignment has not ended

  - name: PendingCheckout
    owner: CustomerWebsite
    description: An order that was sent, but has no clear answer yet. Kept only on the customer's phone
    attributes:
      - {name: checkoutKey, type: secret text, required: true, unique: true}
      - {name: whatWasSent, type: "the lines, total and customer details", required: true}
      - {name: sentAt, type: time, required: true}
    constraints:
      - At most one on each phone
      - Removed only by a clear answer (BR2.9), or when the business day ends. Every other answer keeps it
      - Never sent anywhere except to place the order

  - name: RememberedOrder
    owner: CustomerWebsite
    description: An order placed on this phone, so that its status page can be opened again
    attributes:
      - {name: orderNumber, type: text, required: true, unique: true, references: Order}
      - {name: viewingKey, type: secret text, required: true}
    constraints:
      - Kept only on the customer's phone

relationships:
  - {from: DishGroup, to: Dish, cardinality: one to many, direction: a group contains dishes}
  - {from: Order, to: OrderLine, cardinality: one to one or more, direction: an order has lines}
  - {from: Dish, to: OrderLine, cardinality: one to many, direction: a line was copied from a dish}
  - {from: Order, to: CustomerDetails, cardinality: one to zero or one, direction: "an order has details, until they are removed"}
  - {from: Order, to: OrderEvent, cardinality: one to one or more, direction: an order has a history}
  - {from: Order, to: ChangeReceipt, cardinality: one to many, direction: an order has receipts for its changes}
  - {from: Order, to: DeliveryAssignment, cardinality: one to many, direction: "an order is given to riders, one at a time"}
  - {from: StaffMember, to: DeliveryAssignment, cardinality: one to many, direction: a rider has deliveries}
  - {from: StaffMember, to: SignIn, cardinality: one to many, direction: a person signs in on devices}
  - {from: StaffMember, to: RiderHold, cardinality: one to many, direction: a rider is held by orders}
  - {from: Order, to: RiderHold, cardinality: one to zero or one, direction: an unfinished order holds its rider}
  - {from: Order, to: RememberedOrder, cardinality: one to zero or one, direction: a phone remembers its order}
```

## In Words

| What | Owner | What it is for |
|---|---|---|
| Dish, DishGroup | Menu | Four made-up dishes in two groups. U2 replaces them with the real menu |
| RestaurantProfile | RestaurantSettings | The name and phone number that customers see |
| Order | Ordering | The order's number, step, total, times and marks |
| OrderLine | Ordering | The dishes, with the names and prices at checkout |
| CustomerDetails | Ordering | Name, mobile number, address, PIN code and landmark. Can be erased without losing the order |
| OrderEvent | Ordering | The history: what happened, who did it and when |
| ChangeReceipt | Ordering | Makes "Try again" safe for staff |
| DeliveryAssignment | Delivery | Which rider has, or had, which order, and the cash collected |
| StaffMember | Staff | Everyone who can sign in |
| SignIn | Staff | Who is signed in, where, and until when |
| SignInLimit | Staff | Counts wrong passwords |
| RiderHold | Staff | Stops a rider from being removed while an order needs them |
| PendingCheckout | CustomerWebsite, on the phone | Makes "Try again" safe for customers, even if the page is closed and opened again. Gone by 5 am at the latest |
| RememberedOrder | CustomerWebsite, on the phone | Opens the order's status page without typing anything |

## What Is New Compared With `components.md`

| Addition | Why |
|---|---|
| ChangeReceipt and PendingCheckout | The contracts promise that trying again never acts twice. Something has to remember the first try |
| `endedBecause` on DeliveryAssignment | Tells a rider whether an order was cancelled or given to someone else (contract finding R-03) |
| `dishId` on OrderLine | Links a line to its dish. The copied name and price still count |
| `position` and `newValue` on OrderEvent | Keeps the history in order, and shows whether a mark was set or removed (R-04) |
| `passwordSetAt`, `endedEarlyAt`, `heldAt`, and the kind and times in SignInLimit | Needed to apply the sign-in rules |

**Left for later units:** opening hours, PIN codes served, the minimum order and pause (U3), the cart (U4), extra viewing keys and search limits for "Find my order" (U5), and blocked numbers (U6).
