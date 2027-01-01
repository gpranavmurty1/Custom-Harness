# Screens: U1 First Order

The parts of each screen that U1 builds, what they need, and how they behave. The look comes from `design-system-mapping.md`, and the general behaviour from `interaction-spec.md`. What happens behind the screens is in `functional-spec.md`, and the rules (BR numbers) are in `rules.md`. Stories (US) are in `stories.md`.

U1's screens are plain on purpose. Later units add to the places marked here, as agreed in C6 of `contract-summary.md`. An empty place shows nothing.

## Pages

| Page | Who | From the mockups | What later units do |
|---|---|---|---|
| Welcome | Customer | Plain C1 | U3, U4 and U5 add to it |
| Menu and order form | Customer | Plain C2 and C4 | U2 replaces the menu. U4 replaces the form |
| Order status | Customer | C5 | U5 adds to it |
| Staff sign-in | Staff | S1 | None |
| Orders | Administrator | Plain A1 | U6 replaces it |
| Order details | Administrator | Plain A2 | U6 replaces it. U7 and U8 add to it |
| My deliveries | Rider | R1 | U7 and U8 add to it |
| Delivery details | Rider | R2 | U7 adds to it |

## Component Hierarchy

```text
CustomerFrame
  TestVersionNotice, ReloadNotice
  WelcomePage
    places: openingStatus, myOrders, licenceNumber, privacyLink
  MenuPage
    DishList > DishRow (name, description, price, quantity)
    OrderForm > TextField (five), OrderTotal, PlaceOrderButton
    PendingOrderNotice
    places: dishControls, cartBar, orderingOffNotice
  OrderStatusPage
    OrderNumberHeading
    OrderSteps or ResultMessage
    CashCard, PreparationNote, OrderLines, AddressCard, CallButton
    ConnectionNotice
    places: resultCard, pleaseCall

StaffFrame
  TestVersionNotice, ReloadNotice, ConnectionNotice, StaffMenu (with "Sign out")
  places: newOrderBanner, orderingStatus
  SignInPage
  OrdersPage > OrderRow
  OrderDetailsPage
    OrderSummary, CustomerCard, KitchenToldButton, RiderChooser
    places: history, tillMark, warning, blockNumber, riderAndResult, cancel, testMark
  MyDeliveriesPage > DeliveryCard
    places: cashTotal, takenAwayNotice
  DeliveryDetailsPage
    CustomerCard, CallButton, DirectionsButton, OrderLines, CashCard
    PickedUpButton or DeliveredButton > ConfirmCashPopup
    ResultOnlyCard
    places: notDelivered
```

## What Each Part Needs and Remembers

"Needs" comes from the app or the page around it. "Remembers" lasts only while the page is open, unless it says otherwise.

| Part | Needs | Remembers | Behaviour |
|---|---|---|---|
| TestVersionNotice | Nothing | Nothing | "Test version. Do not enter real details", always at the top (BR4.15) |
| ReloadNotice | Whether RELOAD_NEEDED was received | Nothing | "This page is out of date" and "Reload" (BR4.13) |
| ConnectionNotice | Time of the last successful refresh | Nothing | After 30 seconds without one: "Last updated at 7:42 pm. This may be out of date" (BR4.4) |
| WelcomePage | Restaurant name | Nothing | A button to the menu |
| DishRow | One dish | Quantity, 0 to 20 | Minus is off at 0 and plus is off at 20. A dish that cannot be ordered has no controls |
| OrderForm | Dishes and quantities | What was typed. On the phone: PendingCheckout | See "Order Form" below |
| PendingOrderNotice | PendingCheckout from the phone | Nothing | The unclear-order message and "Try again" |
| OrderNumberHeading | Order number | Nothing | "Order 1040" at the top of the status page, at every step (BR4.3) |
| OrderSteps | Current step, and finished steps with times | The last step read aloud | A numbered list. The current step is marked in words, and a new one is read aloud |
| ResultMessage | cancelled or notDelivered | Nothing | Plain words in place of the steps (BR4.5) |
| CashCard | Total, and whether the order is active | Nothing | "Have ₹340 ready in cash", or for the rider "Collect ₹340" |
| CallButton | A phone number and whose it is | Nothing | Starts a call. Its name says who, such as "Call the restaurant" |
| SignInPage | Why it opened, and which page to return to | Username. Never the password | See "Sign-in Form" below |
| OrderRow | One entry of the order list, with its next action | Whether it is saving | "Kitchen told" acts here. "Assign rider" opens the order at the rider part |
| RiderChooser | Riders, and whether the kitchen was told | The rider chosen | A refresh never clears the choice. If the chosen rider can no longer be picked, it says so |
| DeliveryCard | One entry of the deliveries list | Nothing | Active: amount and address. Finished: number, result, time and cash |
| ConfirmCashPopup | The order's total | Whether it is saving | "Did you collect ₹340?" with "Go back" and "Yes, collected" |
| DirectionsButton | The address | Nothing | Opens the phone's maps app, only when pressed |

## Forms

### Order Form

| Field | Needed? | Check while typing or on leaving the field | Message |
|---|---|---|---|
| Quantities | At least one dish | Whole number, 0 to 20 | "Choose at least one dish" |
| Name | Yes | Not empty, up to 100 letters | "Enter your name" |
| Mobile number | Yes | 10 digits, after removing spaces, a leading +91 or 0 | "Enter a 10-digit mobile number" |
| Address | Yes | Not empty, up to 300 letters | "Enter your address" |
| PIN code | Yes | 6 digits | "Enter a 6-digit PIN code" |
| Landmark | No | Up to 100 letters | "Use up to 100 letters" |

- "Place order" can always be pressed, except while sending. With mistakes, it shows every message and moves to the first one.
- The app makes the same checks again (BR2.5). Its messages appear next to the same fields.
- The total on the page is for information. The app works out the real one (BR2.4).

| State | What shows |
|---|---|
| Being filled in | The form |
| Sending | "Placing your order". Nothing can be changed or pressed |
| Refused | The reasons. Everything typed is still there |
| No clear answer, a fault, or an answer that the page does not understand | "We are not sure your order went through. Try again: we will not make a second order." The form is locked, with "Try again" and "Call the restaurant" |
| The page is out of date | ReloadNotice. After reloading, the message above shows, because the order is still waiting |
| Placed | The status page opens. "Back" goes to an empty menu page, not to the filled-in form |

U1's form has no consent box, because no real details are used. It sends `consent` as "no", and `consentGivenAt` stays empty. U4 adds the box and the check.

### Sign-in Form

| Field | Check | Message |
|---|---|---|
| Username | Not empty | "Enter your username" |
| Password | Not empty. "Show" makes it readable | "Enter your password" |

| Answer from the app | What shows |
|---|---|
| Right | Orders or My deliveries, or the page the person came from |
| Wrong | "That username or password is not right". The username stays, and the password is cleared |
| Too many tries | "Too many tries. Try again at 7:57 pm". It never says which limit was reached |
| Opened because a sign-in ended | "Your sign-in has ended. Sign in again" above the form |

## Interaction Flows

| Flow | On the screen | Workflow |
|---|---|---|
| Order | Welcome, then menu and form, then status | W2, W3 |
| Tell the kitchen | Press on the row or in the order. It then offers "Assign rider" | W4 |
| Assign | Choose a rider and press "Assign rider". The rider's name replaces the chooser | W5 |
| Pick up | Press once. "Delivered and paid" then replaces the button | W6 |
| Deliver | Press, confirm the amount, and see the result only | W7 |
| Someone acted first | A message says what changed, and the page shows the latest version | W8 |

There is no confirmation before "Kitchen told" (Q4), "Assign rider" or "I have picked it up".

## Requests Each Page Uses

Every request also carries the page's version. The fields are in "What the Shared Answers Contain" in `functional-spec.md`.

| Page | Request | When |
|---|---|---|
| Every customer page | `GET /api/restaurant` | On opening |
| Menu and order form | `GET /api/menu` | On opening |
| Menu and order form | `POST /api/orders` | "Place order" and "Try again" |
| Order status | `GET /api/orders/{orderNumber}`, with the viewing key in the header | On opening, and to refresh |
| Every staff page | `GET /api/staff/me` | On opening |
| Staff sign-in, menu bar | `POST /api/staff/sign-in`, `POST /api/staff/sign-out` | On pressing |
| Orders | `GET /api/staff/orders` | On opening, and to refresh |
| Order details, Delivery details | `GET /api/staff/orders/{orderNumber}` | On opening, and to refresh |
| Order details | `GET /api/staff/riders` | When the rider part shows |
| Orders, Order details, Delivery details | `POST /api/staff/orders/{orderNumber}/actions` | On pressing |
| My deliveries | `GET /api/staff/deliveries` | On opening, and to refresh |

How pages refresh is decided in NFR Design. If that adds another way to receive changes, the fields stay the same.

## Loading, Empty and Error

| Page | Loading | Empty | Error |
|---|---|---|---|
| Menu and order form | Outline of the page | Not possible in U1 | "We could not load the menu. Try again" |
| Order status | Outline of the page | Not possible | "We cannot show this order. It may have finished on an earlier day, or the link may be wrong", with a button to the welcome page |
| Orders | Outline of rows | "No orders yet today" | "We could not load the orders. Try again" |
| Order details | Outline of the page | Not possible | "We could not find this order", with a button to Orders |
| My deliveries | Outline of cards | "No deliveries right now" | "We could not load your deliveries. Try again" |
| Delivery details | Outline of the page | Not possible | "You cannot open this order", with a button to My deliveries |

## Accessibility

Every page meets WCAG 2.1 level AA (NFR10). In U1, check especially that:

- everything works with a keyboard alone, and the place of the keyboard is always visible
- a refresh never moves the keyboard's place, and only real changes are read aloud
- a pop-up keeps the keyboard inside it, closes with Escape, and returns to the button that opened it
- each button names its order, such as "Kitchen told, order 1043"
- a step, an error or a result is never shown by colour alone
- the status page and rider pages work at 320 pixels wide without scrolling sideways

## Showing Times and Money

- Times look like "7:42 pm". If it was not today, the date comes first: "24 December, 7:42 pm". They are always in India time.
- Money looks like "₹340", with a comma from one thousand: "₹1,250". There are never decimals.
