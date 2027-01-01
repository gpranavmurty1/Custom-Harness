# Rules: U1 First Order

The rules U1 follows, whichever screen or person asks. They come from `requirements.md`, `stories.md`, `contract-summary.md`, `components.md`, `unit-of-work.md` and the answers in `functional-design-questions.md` (Q numbers). What the app remembers is in `entities.md`. The order in which things happen is in `functional-spec.md`.

**For readers who are not developers:** the grey block is the exact version. The table at the end gives each rule in one line.

Later units add buttons and checks, but they do not change these rules. Where a rule covers something whose button comes later, U1 builds and tests the rule without the button.

## Source of Truth

```yaml
rules:
  # Group 1: signing in, and who may do what
  - id: BR1.1
    statement: Every staff request needs a valid sign-in
    category: authorization
    appliesTo: [SignIn, StaffMember]
    trigger: Any request from a staff page, except signing in
    logic: >
      IF the sign-in exists, has not reached endsAt, has not ended early, and its person has not been removed
      THEN the request goes on to BR1.8 ELSE it is refused. An answer may be reused for 1 minute at most.
    violation: Refuse with SIGNED_OUT. Nothing is read or changed
    source: [FR10.1, FR10.2, NFR7, UC4]
  - id: BR1.2
    statement: The right username and password open the pages for that person's role
    category: authorization
    appliesTo: [StaffMember, SignIn]
    trigger: Someone presses "Sign in"
    logic: >
      IF no limit is active (BR1.4, BR1.5), the username belongs to someone who has not been removed, and the
      password matches THEN start a SignIn, and open Orders for an administrator or My deliveries for a rider.
      Capital letters and spaces around the username do not matter. The password is compared exactly.
    violation: BR1.3
    source: [FR10.1]
  - id: BR1.3
    statement: One message covers every wrong sign-in
    category: policy
    appliesTo: [StaffMember]
    trigger: The username or password is wrong, or the person has been removed
    logic: >
      IF anything is wrong THEN say "That username or password is not right", and count one wrong try for the
      device and one for the username, whether or not the username exists. The answer takes about as long in
      every case.
    violation: Not applicable
    source: [FR10.5]
  - id: BR1.4
    statement: A device waits 15 minutes after 5 wrong tries in 15 minutes
    category: constraint
    appliesTo: [SignInLimit]
    trigger: A wrong try, and every later try
    logic: >
      IF the device's fifth wrong try falls within 15 minutes of its first THEN waitUntil is 15 minutes later.
      Until then every try is refused without checking the password, is not counted, and does not lengthen the
      wait. At waitUntil exactly, tries are allowed again and counting starts from zero. A right sign-in does
      not clear earlier wrong tries. They stop counting after 15 minutes. Each try takes its place in the count
      before the password is checked, and gives it back if the password is right. However many tries arrive at
      the same moment, no more than 5 passwords are ever checked.
    violation: Refuse with TOO_MANY_TRIES and the time from which to try again
    source: [FR10.5]
  - id: BR1.5
    statement: A username waits 15 minutes after 20 wrong tries in an hour, on any device
    category: constraint
    appliesTo: [SignInLimit]
    trigger: A wrong try, and every later try
    logic: >
      As BR1.4, with 20 tries in 60 minutes, counted for the username, and never more than 20 passwords
      checked. It works the same way for a username that does not exist. People who are already signed in are not affected.
    violation: Refuse with the same TOO_MANY_TRIES message as BR1.4, so nobody learns which limit was reached
    source: [FR10.5, MC6]
  - id: BR1.6
    statement: A sign-in ends at the first 5 am that is at least 12 hours after it started
    category: calculation
    appliesTo: [SignIn]
    trigger: A sign-in starts
    logic: >
      endsAt is the earliest 5 am, India time, that is not before startedAt plus 12 hours. 9 am on Monday gives
      5 am on Tuesday. 5 pm on Monday gives 5 am on Tuesday. 6 pm on Monday gives 5 am on Wednesday. Using the
      app does not lengthen it.
    violation: Not applicable
    source: [FR10.6, Q3]
  - id: BR1.7
    statement: Signing out, a new password or removal ends sign-ins early
    category: policy
    appliesTo: [SignIn]
    trigger: Someone signs out, is removed, or their password is set again
    logic: >
      IF a person signs out THEN only that device's sign-in ends. IF they are removed or their password is set
      again THEN all their sign-ins end. Within 1 minute, every request that uses an ended sign-in is refused.
    violation: Refuse with SIGNED_OUT
    source: [FR10.2, FR10.4, UC4]
  - id: BR1.8
    statement: Each block checks the person's role itself
    category: authorization
    appliesTo: [StaffMember, Order]
    trigger: Any staff request, after BR1.1
    logic: >
      IF the role is administrator THEN everything is allowed except picking up an order. IF the role is rider
      THEN only their own deliveries are allowed (BR1.9, BR1.10). Ordering accepts assigning, changing rider,
      picking up, delivering, failing, undoing, correcting and cancelling only from Delivery. The page never
      decides.
    violation: Refuse with NOT_ALLOWED
    source: [FR7.1, FR10.1, NFR7]
  - id: BR1.9
    statement: Delivery decides whether an order is, or was, a rider's
    category: authorization
    appliesTo: [DeliveryAssignment]
    trigger: A rider asks to see or change an order
    logic: >
      Delivery looks at this rider's latest assignment for the order. IF it has not ended THEN the order is
      theirs now. IF it has ended THEN the order was theirs, and BR4.9 or BR4.10 says what they see. IF there
      is none THEN it was never theirs. Staff confirms only the person and the role.
    violation: >
      Never theirs, or an unknown number: refuse with NOT_ALLOWED and the same message in both cases.
      No longer theirs: refuse any change with ALREADY_CHANGED, and say what happened (BR4.10)
    source: [FR7.1, NFR7, contract finding R-03]
  - id: BR1.10
    statement: Customer details are shown only to the people who need them
    category: authorization
    appliesTo: [CustomerDetails]
    trigger: Any request that would show an order
    logic: >
      IF the reader is an administrator THEN show all details that are still stored. IF the reader is the rider
      who has the order now THEN show them. IF the reader holds the order's valid viewing key THEN show the
      address, and never the name or mobile number. Otherwise show none.
    violation: The details are left out of the answer, not only hidden on the page
    source: [FR7.3, NFR7]
  - id: BR1.11
    statement: The development team creates the first staff
    category: policy
    appliesTo: [StaffMember]
    trigger: The app is set up for the first time
    logic: >
      Written steps create one administrator and two riders. A username must be 3 to 40 characters and unique,
      including those of removed people. A password must have at least 8 characters. Passwords are never
      written in the code or in the written steps.
    violation: Nobody is created, and the steps say what is wrong
    source: [FR10.1, NFR8]

  # Group 2: placing an order
  - id: BR2.1
    statement: An order is saved completely or not at all, and is confirmed only after that
    category: constraint
    appliesTo: [Order, OrderLine, CustomerDetails, OrderEvent]
    trigger: Placing an order
    logic: >
      The order, its lines, customer details and first history line are saved as one change. IF that change is
      safely stored THEN give the order number and viewing key. IF anything fails THEN save nothing.
    violation: No order number is given. The customer is told that nothing is confirmed, and can try again
    source: [FR3.7, NFR5]
  - id: BR2.2
    statement: Order numbers count up from 1001 and are never reused
    category: calculation
    appliesTo: [Order]
    trigger: Saving an order
    logic: >
      The number is higher than every number given before. A gap is allowed when saving fails. Two orders placed
      at the same moment get different numbers.
    violation: The order is not saved
    source: [FR3.7, Q1]
  - id: BR2.3
    statement: The same checkout key always gives the same order
    category: constraint
    appliesTo: [Order, PendingCheckout]
    trigger: Placing an order
    logic: >
      IF an order with this checkoutKey exists THEN give its number and viewing key again, and run no checks,
      whatever else was sent. IF a request arrives while another with the same key is still being handled THEN
      it waits for the first to end. IF the first saved an order THEN both get it. IF the first was refused
      THEN the second is checked afresh. While the phone waits for a clear answer (BR2.9), the form is locked
      and only the same request can be sent again.
    violation: Not applicable
    source: [FR3.6]
  - id: BR2.4
    statement: Names and prices come from the menu when the order is saved
    category: calculation
    appliesTo: [OrderLine, Order]
    trigger: Placing an order
    logic: >
      Ordering asks Menu for each dish's name, price and whether it can be ordered. IF a dish is unknown or
      cannot be ordered THEN refuse. Otherwise copy the name and price onto the line. total is the sum of
      unitPrice x quantity. Nothing is added for delivery or tax. Names and prices sent by the phone are never
      used.
    violation: Refuse with DISH_UNAVAILABLE and name the dish
    source: [FR2.2, FR3.5, FR4.3, contract finding R-01]
  - id: BR2.5
    statement: An order needs at least one dish and complete details
    category: validation
    appliesTo: [OrderLine, CustomerDetails]
    trigger: Placing an order
    logic: >
      Spaces around each text are removed first. A leading +91 is removed from the mobile number, as is a
      leading 0 when 11 digits remain, and all spaces. Then: at least one line; each quantity a whole number
      from 1 to 20, after adding up lines for the same dish; name and address not empty; mobile number exactly
      10 digits; PIN code exactly 6 digits; no text longer than its limit in entities.md.
    violation: Refuse with DETAILS_INVALID for each field that is wrong, all at once. Everything typed is kept
    source: [FR2.1, FR3.1, FR3.2]
  - id: BR2.6
    statement: Later units can add checks, and every check runs
    category: policy
    appliesTo: [Order]
    trigger: Placing an order with a new checkout key
    logic: >
      Run BR2.4, BR2.5 and every added check, and return all refusals together. IF a check cannot give an
      answer THEN the order is not saved. In U1 no check compares the total that the customer saw or asks for
      consent. U4 adds both.
    violation: Refuse with every reason found
    source: [FR3.5]
  - id: BR2.7
    statement: A viewing key opens one order, until 5 am after it finishes
    category: authorization
    appliesTo: [Order]
    trigger: Opening an order's status page
    logic: >
      IF the key belongs to this order number, and the order is active or finished in the current business day
      THEN show it ELSE refuse. The key is sent separately and is never part of a web address.
    violation: Refuse with NOT_FOUND, with the same message for a wrong number, a wrong key and an ended key
    source: [NFR7, UC7]
  - id: BR2.8
    statement: A business day runs from 5 am to 5 am, India time
    category: calculation
    appliesTo: [Order, DeliveryAssignment]
    trigger: Any question about "today"
    logic: >
      A moment from 5:00 am up to, but not including, the next 5:00 am belongs to the date on which that period
      began. 1 am on 2 March belongs to 1 March. The app's own clock decides, never the phone's.
    violation: Not applicable
    source: [FR8.1, contract C9]
  - id: BR2.9
    statement: Only a clear answer lets the phone forget a waiting order
    category: constraint
    appliesTo: [PendingCheckout]
    trigger: The phone receives something, or nothing, after "Place order"
    logic: >
      There are two clear answers. Either an order number and viewing key arrived, or Ordering refused after
      looking up the checkout key, with one of its own refusal codes. IF the answer is clear THEN remove the
      waiting order, and unlock the form after a refusal. IF it is anything else, such as RELOAD_NEEDED, a
      fault, an answer that the page does not understand or no answer, THEN keep the waiting order, its key
      and the lock. The phone forgets a waiting order when the business day ends. The full list is in W2 of
      functional-spec.md.
    violation: Not applicable
    source: [FR3.6, NFR5]

  # Group 3: moving an order
  - id: BR3.1
    statement: Only the listed moves are possible
    category: constraint
    appliesTo: [Order]
    trigger: Any request to move an order
    logic: >
      IF the action, the current step and the person's role match a row of "Allowed Moves" in functional-spec.md
      THEN go on ELSE refuse.
    violation: Refuse with NOT_ALLOWED. Nothing changes
    source: [FR6.1, FR6.3, FR7.4, FR7.5]
  - id: BR3.2
    statement: The first saved change counts
    category: constraint
    appliesTo: [Order]
    trigger: Any request to move an order
    logic: >
      Each request names the step it expects. IF the order is at that step when the change is saved THEN go on
      ELSE refuse. Of two changes at the same moment, exactly one is saved.
    violation: Refuse with ALREADY_CHANGED and the latest state, as far as this person may see it
    source: [ADR-002, MC12]
  - id: BR3.3
    statement: Repeating a staff request never acts twice
    category: constraint
    appliesTo: [ChangeReceipt]
    trigger: Any staff request that changes an order
    logic: >
      IF a receipt exists for this requestKey, person and content THEN give the same result again and change
      nothing. This is checked before BR3.2. IF a request arrives while another with the same key is still being
      handled THEN it waits for the first to end, and then gets the same result, or is checked afresh if the
      first was refused. IF the key was used for something else THEN refuse. Receipts are
      saved together with the change. A refused request leaves no receipt, so repeating it is checked afresh.
    violation: A key used for something else is refused with DETAILS_INVALID
    source: [FR7.7, CC5]
  - id: BR3.4
    statement: '"Kitchen told" also marks the order as seen, and cannot be undone'
    category: policy
    appliesTo: [Order]
    trigger: The administrator presses "Kitchen told"
    logic: >
      Set the step to kitchenTold and toldKitchen to yes. IF seenAt is empty THEN set it to the same time. No
      move leads back to placed.
    violation: Not applicable
    source: [FR6.1, DC2, Q4]
  - id: BR3.5
    statement: An order goes to one available rider, after the kitchen has been told
    category: constraint
    appliesTo: [Order, DeliveryAssignment, RiderHold]
    trigger: The administrator assigns a rider
    logic: >
      IF the step is kitchenTold, and the person chosen is a rider who has not been removed THEN hold the
      rider, start an assignment and set the step to riderAssigned. A rider may have any number of orders.
    violation: Refuse with NOT_ALLOWED before the kitchen is told, or RIDER_UNAVAILABLE for a removed rider
    source: [FR6.3, ADR-005]
  - id: BR3.6
    statement: Only the rider who has the order can pick it up
    category: authorization
    appliesTo: [DeliveryAssignment, Order]
    trigger: '"I have picked it up"'
    logic: >
      IF the order is this rider's now (BR1.9) and its step is riderAssigned THEN set pickedUpAt and the step
      to onItsWay.
    violation: As BR1.9 or BR3.1
    source: [FR7.4]
  - id: BR3.7
    statement: Delivering needs the exact cash amount to be confirmed
    category: validation
    appliesTo: [DeliveryAssignment, Order, RiderHold]
    trigger: '"Yes, collected"'
    logic: >
      IF the step is onItsWay and the confirmed amount equals the order's total THEN set the step to delivered,
      record cashCollected, end the assignment with "delivered", and release the rider. Delivery compares the
      amount with the total that Ordering gives it, because Delivery records the cash.
    violation: Refuse with NOT_ALLOWED before pickup, or DETAILS_INVALID for a different amount
    source: [FR7.5]
  - id: BR3.8
    statement: Every change goes into the history
    category: policy
    appliesTo: [OrderEvent]
    trigger: Any move, any mark that changes, and any removal of customer details
    logic: >
      Add one line with what happened, the person and the time, in the same saved change. Setting a mark to
      the value it already has adds no line. A line never contains a customer's details or a typed reason.
    violation: IF the line cannot be saved THEN the change is not saved either
    source: [ADR-006, DC4, contract finding R-04]
  - id: BR3.9
    statement: A change that involves several blocks is saved completely or not at all
    category: constraint
    appliesTo: [Order, DeliveryAssignment, RiderHold, OrderEvent, ChangeReceipt]
    trigger: Assigning, changing rider, picking up, delivering, failing, undoing, correcting or cancelling
    logic: IF Ordering, Delivery and Staff have all accepted THEN save everything as one change ELSE save nothing
    violation: The caller gets the refusal from the block that refused
    source: [ADR-004]
  - id: BR3.10
    statement: finishedAt records when an order reached its result
    category: calculation
    appliesTo: [Order]
    trigger: An order becomes delivered, not delivered or cancelled, or its result is undone or corrected
    logic: >
      Set finishedAt when the order finishes. Undoing on the same business day clears it. Correcting a result
      from an earlier business day leaves it as it was.
    violation: Not applicable
    source: [contract C2]
  - id: BR3.11
    statement: '"Not delivered" needs one of three reasons, and records no cash'
    category: validation
    appliesTo: [Order, DeliveryAssignment, RiderHold]
    trigger: The action failDelivery
    logic: >
      IF the step is onItsWay and the reason is customerAbsent, refusedToPay or problemOnOurSide THEN set the
      step to notDelivered and keep the reason. Delivery ends the assignment with "notDelivered" and no cash,
      and the rider is released.
    violation: Refuse with DETAILS_INVALID when the reason is missing or unknown, or NOT_ALLOWED at another step
    source: [FR7.6, contract C2]
  - id: BR3.12
    statement: Cancelling needs a reason
    category: validation
    appliesTo: [Order, DeliveryAssignment, RiderHold]
    trigger: The action cancel
    logic: >
      IF the order is active and the reason has 1 to 200 characters after removing spaces around it THEN set the
      step to cancelled and keep the reason on the order. If there is a rider, Delivery ends the assignment with
      "cancelled" and the rider is released.
    violation: Refuse with DETAILS_INVALID for the reason, or NOT_ALLOWED when the order is finished
    source: [FR6.5, contract C2]
  - id: BR3.13
    statement: Changing the rider names both riders
    category: validation
    appliesTo: [Order, DeliveryAssignment, RiderHold]
    trigger: The action changeRider
    logic: >
      The request names the rider being replaced and the new one. IF the step is riderAssigned or onItsWay, the
      first is still the order's rider, and the new one is another rider who has not been removed THEN end the
      first assignment with "givenToAnother", start one for the new rider, and hold the new rider in place of
      the first. The step stays the same. If it is onItsWay, the new assignment counts as picked up at once.
    violation: >
      Refuse with ALREADY_CHANGED and the current rider when the first is no longer the rider,
      RIDER_UNAVAILABLE when the new one was removed, or DETAILS_INVALID when both are the same person
    source: [FR6.4, MC3, MC12, contract C2]
  - id: BR3.14
    statement: A result can be undone only on the business day in which the order finished
    category: constraint
    appliesTo: [Order, DeliveryAssignment, RiderHold]
    trigger: The action undoResult
    logic: >
      IF the order was delivered or not delivered in the current business day, and a rider who has not been
      removed is available for it THEN set the step to onItsWay, clear finishedAt and the reason, and start a
      new assignment that counts as picked up. The rider is the last one, unless the administrator chose
      another. The cash of the ended assignment no longer counts, because only the latest one does.
    violation: Refuse with NOT_ALLOWED on a later business day, or RIDER_UNAVAILABLE until another rider is chosen
    source: [FR6.6, MC4, contract C2]
  - id: BR3.15
    statement: A result from an earlier business day can be changed until the customer's details are removed
    category: constraint
    appliesTo: [Order, CustomerDetails]
    trigger: The action correctEarlierResult
    logic: >
      IF the order was delivered or not delivered on an earlier business day, the new result is the other one,
      and CustomerDetails still exist THEN change the step and keep finishedAt. Changing to notDelivered needs a
      reason, as in BR3.11. Changing to delivered clears the reason. Nobody is held, and nothing returns to a
      rider's list.
    violation: >
      Refuse with DETAILS_REMOVED when the details are gone, NOT_ALLOWED in the current business day, or
      DETAILS_INVALID when the reason is missing
    source: [UC1, UC3, contract C2]

  # Group 4: what people see
  - id: BR4.1
    statement: Customers see four steps in words, with the time of each
    category: policy
    appliesTo: [Order, OrderEvent]
    trigger: The status page opens or refreshes
    logic: >
      placed and kitchenTold show "Order placed". riderAssigned shows "Rider assigned", onItsWay shows "On its
      way", and delivered shows "Delivered". Each finished step shows the time it last happened. A step that
      was undone shows no time. The rider's name, "seen" and "Kitchen told" are never shown to customers.
    violation: Not applicable
    source: [FR4.1]
  - id: BR4.2
    statement: Until the order is on its way, a message says that preparation is not shown
    category: policy
    appliesTo: [Order]
    trigger: The status page opens or refreshes
    logic: IF the step is placed, kitchenTold or riderAssigned THEN show the message
    violation: Not applicable
    source: [FR4.4]
  - id: BR4.3
    statement: The status page shows the order number, and the order as it was at checkout
    category: policy
    appliesTo: [Order, OrderLine, CustomerDetails]
    trigger: The status page opens or refreshes
    logic: >
      Show the order number at the top, at every step, so that the customer can read it out on the phone. Show
      the copied dishes, prices and total, and the address. IF the order is active THEN show the cash to
      have ready. The button that calls the restaurant always shows.
    violation: Not applicable
    source: [FR4.3, MC8]
  - id: BR4.4
    statement: Without a connection, the last known state stays and says how old it is
    category: policy
    appliesTo: [Order]
    trigger: An open page cannot refresh for 30 seconds
    logic: >
      Keep what was last shown, with "Last updated at" and the time, and say that it may be out of date. Keep
      trying. Remove the message once a refresh works. An older answer never replaces a newer one.
    violation: Not applicable
    source: [AC2.1.4, NFR2]
  - id: BR4.5
    statement: Cancelled and not delivered are shown in plain words
    category: policy
    appliesTo: [Order]
    trigger: The status page opens or refreshes
    logic: >
      IF cancelled THEN show "Cancelled. You owe nothing" instead of the steps. IF notDelivered THEN show "Not
      delivered. Please call the restaurant". Never show the reason.
    violation: Not applicable
    source: [FR4.2, CC4]
  - id: BR4.6
    statement: Open pages show changes within 15 seconds
    category: constraint
    appliesTo: [Order, DeliveryAssignment]
    trigger: A change is saved while a page is open
    logic: >
      The status page, the order list, an open order, My deliveries and Delivery details refresh by themselves,
      without moving the reader's place or clearing anything being typed or chosen.
    violation: BR4.4
    source: [NFR2, FR7.2]
  - id: BR4.7
    statement: A rider's list has three parts, oldest order first
    category: policy
    appliesTo: [DeliveryAssignment]
    trigger: My deliveries opens or refreshes
    logic: >
      "On the way" has the rider's orders that are onItsWay. "To pick up" has those that are riderAssigned.
      "Finished today" has those that ended for this rider in the current business day as delivered or not
      delivered. Active orders stay, however old they are. Within each part, sort by placedAt, then by order
      number.
    violation: Not applicable
    source: [FR7.1, FR7.2, Q2]
  - id: BR4.8
    statement: A rider sees everything needed for an active delivery
    category: policy
    appliesTo: [CustomerDetails, OrderLine, Order]
    trigger: The rider opens an order that is theirs now
    logic: >
      Show the customer's name, address, PIN code and landmark, the dishes and the cash to collect, a button
      that calls the customer, and one that opens directions in the phone's own maps app.
    violation: Not applicable
    source: [FR7.3]
  - id: BR4.9
    statement: After an order finishes, its rider sees only the result
    category: authorization
    appliesTo: [DeliveryAssignment, Order]
    trigger: The rider's own order is delivered or not delivered
    logic: >
      IF it ended in the current business day THEN show the order number, result, time and cash amount, which is
      zero when it was not delivered. After 5 am, show nothing.
    violation: After 5 am, as an order that was never theirs (BR1.9)
    source: [AC4.1.4, Q2]
  - id: BR4.10
    statement: A rider who lost an order learns what happened, and nothing more
    category: authorization
    appliesTo: [DeliveryAssignment]
    trigger: The rider opens, or tries to change, an order that was cancelled or given to someone else
    logic: >
      IF it ended for them in the current business day THEN show the order number, the time, and "Order 1040 was
      cancelled. If you have taken cash, call the restaurant" or "Order 1040 was given to someone else". The
      other rider is never named. IF the order comes back to them THEN it is theirs again.
    violation: After 5 am, as an order that was never theirs (BR1.9)
    source: [FR7.1, contract finding R-03]
  - id: BR4.11
    statement: The administrator sees active orders and those finished today
    category: policy
    appliesTo: [Order]
    trigger: The plain order list opens or refreshes
    logic: >
      List every active order, however old, then those finished in the current business day. Sort active orders
      by placedAt, oldest first, and finished ones by finishedAt, newest first. The list never shows customer
      details. Each active order shows its next action.
    violation: Not applicable
    source: [FR6.1, FR6.3, NFR7]
  - id: BR4.12
    statement: Nothing looks saved until it is saved
    category: policy
    appliesTo: [Order, ChangeReceipt, PendingCheckout]
    trigger: Any button that saves
    logic: >
      The button shows that it is working and cannot be pressed twice. IF there is no answer within 10 seconds,
      or no connection, THEN say that it is not confirmed as saved and offer "Try again", which sends the same
      key. Staff pages also refresh the order, which shows whether the change was in fact saved.
    violation: Not applicable
    source: [FR3.6, FR7.7, CC5]
  - id: BR4.13
    statement: A page that is too old is told to reload
    category: policy
    appliesTo: [SignIn, PendingCheckout]
    trigger: Any request from a page
    logic: >
      Every request states the page's version. IF the app no longer supports that version THEN refuse before
      anything else is checked. The page says "This page is out of date" with a "Reload" button. This answer
      says nothing about whether an earlier try was saved, so a waiting order and its key stay on the phone
      (BR2.9) and are sent again after reloading.
    violation: Refuse with RELOAD_NEEDED
    source: [contract finding R-06]
  - id: BR4.14
    statement: When a sign-in ends, the screen says so
    category: policy
    appliesTo: [SignIn]
    trigger: A staff page receives SIGNED_OUT
    logic: >
      Remove customer details from the screen at once and show the sign-in page with "Your sign-in has ended".
      After signing in, go back to the same page if the role allows it. A press that was refused is never sent
      again by itself.
    violation: Not applicable
    source: [FR10.6]
  - id: BR4.15
    statement: The test version says that it is one
    category: policy
    appliesTo: [CustomerDetails]
    trigger: Any page opens
    logic: >
      Show "Test version. Do not enter real details" at the top of every page. It goes only when both approvers
      agree that real customers may use the app.
    violation: Not applicable
    source: [unit-of-work U1]

  # Group 5: protecting information
  - id: BR5.1
    statement: Customer details, keys and passwords are protected
    category: constraint
    appliesTo: [CustomerDetails, Order, SignIn, StaffMember]
    trigger: Storing or sending any of them
    logic: >
      Everything sent over the internet is encrypted. Customer details, checkout keys and viewing keys are
      encrypted when stored. Passwords are stored so that nobody can read them, including the development team.
    violation: The app does not start without its protection settings
    source: [NFR8]
  - id: BR5.2
    statement: Personal details and secrets never appear where they can leak
    category: constraint
    appliesTo: [CustomerDetails, Order, SignIn, StaffMember]
    trigger: Writing an error record, a message or a web address
    logic: >
      Never include a name, mobile number, address, landmark, PIN code, typed reason, password, key or sign-in.
      Order numbers and staffIds may be included. Opening directions sends the address to the rider's maps app,
      only when the rider asks.
    violation: A test searches error records and web addresses for them, and fails if any is found
    source: [NFR6, NFR7]
  - id: BR5.3
    statement: Typed text is only ever shown as text
    category: validation
    appliesTo: [CustomerDetails, Order]
    trigger: Showing anything that a person typed
    logic: IF the text contains characters with a special meaning to a browser THEN show them as ordinary characters
    violation: Not applicable
    source: [NFR8]
```

## Rules at a Glance

| Rule | In one line | Source |
|---|---|---|
| BR1.1 | Every staff request needs a valid sign-in, checked at least once a minute | FR10.1, FR10.2, UC4 |
| BR1.2 | The right username and password open that person's pages | FR10.1 |
| BR1.3 | One message covers every wrong sign-in | FR10.5 |
| BR1.4 | 5 wrong tries in 15 minutes: the device waits 15 minutes | FR10.5 |
| BR1.5 | 20 wrong tries in an hour: the username waits 15 minutes | FR10.5, MC6 |
| BR1.6 | A sign-in ends at the first 5 am after at least 12 hours | FR10.6, Q3 |
| BR1.7 | Signing out, a new password or removal ends sign-ins early | FR10.2, FR10.4 |
| BR1.8 | Each block checks the role itself | NFR7 |
| BR1.9 | Delivery decides whether an order is or was a rider's | FR7.1, R-03 |
| BR1.10 | Customer details go only to those who need them | NFR7 |
| BR1.11 | The development team creates the first staff | FR10.1 |
| BR2.1 | An order is saved completely, then confirmed | FR3.7, NFR5 |
| BR2.2 | Order numbers count up from 1001 | FR3.7, Q1 |
| BR2.3 | One checkout makes one order, however often it is sent | FR3.6 |
| BR2.4 | Names and prices come from the menu, not the phone | FR3.5, R-01 |
| BR2.5 | At least one dish, and complete details | FR3.1, FR3.2 |
| BR2.6 | Later units add checks, and all of them run | FR3.5 |
| BR2.7 | A viewing key opens one order, until 5 am after it finishes | NFR7 |
| BR2.8 | A business day runs from 5 am to 5 am | C9 |
| BR2.9 | Only a clear answer lets the phone forget a waiting order | FR3.6, NFR5 |
| BR3.1 | Only the listed moves are possible | FR6.1, FR6.3 |
| BR3.2 | The first saved change counts | ADR-002 |
| BR3.3 | Repeating a staff request never acts twice | FR7.7 |
| BR3.4 | "Kitchen told" also means seen, and cannot be undone | FR6.1, Q4 |
| BR3.5 | One available rider, after the kitchen has been told | FR6.3 |
| BR3.6 | Only the rider who has the order can pick it up | FR7.4 |
| BR3.7 | Delivering needs the exact cash amount to be confirmed | FR7.5 |
| BR3.8 | Every change goes into the history | ADR-006, R-04 |
| BR3.9 | A change across blocks is saved completely or not at all | ADR-004 |
| BR3.10 | When the finishing time is set, cleared and kept | C2 |
| BR3.11 | "Not delivered" needs one of three reasons, and records no cash | FR7.6 |
| BR3.12 | Cancelling needs a reason | FR6.5 |
| BR3.13 | Changing the rider names both riders | FR6.4, MC12 |
| BR3.14 | A result can be undone only on the same business day | FR6.6 |
| BR3.15 | An earlier day's result can be changed until the details are removed | UC1, UC3 |
| BR4.1 | Customers see four steps with times | FR4.1 |
| BR4.2 | A message says that preparation is not shown | FR4.4 |
| BR4.3 | The order number always shows. Dishes, address and cash stay as at checkout | FR3.7, FR4.3 |
| BR4.4 | Without a connection, the page says how old it is | AC2.1.4 |
| BR4.5 | Plain messages for cancelled and not delivered | FR4.2, CC4 |
| BR4.6 | Open pages show changes within 15 seconds | NFR2 |
| BR4.7 | A rider's list: on the way, to pick up, finished today | FR7.1, Q2 |
| BR4.8 | Everything a rider needs for an active delivery | FR7.3 |
| BR4.9 | After it finishes, the rider sees only the result, until 5 am | AC4.1.4, Q2 |
| BR4.10 | A rider who lost an order learns what happened, and nothing more | R-03 |
| BR4.11 | The administrator's plain list | FR6.1 |
| BR4.12 | Nothing looks saved until it is | FR7.7 |
| BR4.13 | An old page is told to reload | R-06 |
| BR4.14 | The screen says when a sign-in has ended | FR10.6 |
| BR4.15 | The test version says so on every page | U1 |
| BR5.1 | Details, keys and passwords are protected | NFR8 |
| BR5.2 | Nothing personal in errors or web addresses | NFR6, NFR7 |
| BR5.3 | Typed text is only ever shown as text | NFR8 |

R numbers are open findings from the contracts review. The text length limits, the 30 seconds in BR4.4 for customers' pages, and the 7 days for receipts are the architect's choices.
