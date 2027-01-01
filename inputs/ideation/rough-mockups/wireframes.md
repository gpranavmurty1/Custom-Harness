# Wireframes: Food Delivery App

Rough sketches of the main screens, for discussion. They show what is on each screen and in what order, not the final look. They follow `intent-statement.md`, `scope-document.md`, `intent-backlog.md` (B numbers) and the confirmed answers in `rough-mockups-questions.md` (M-Q numbers). The order in which people move between screens is in `user-flow.md`.

Dishes, prices, names, times and order numbers are made-up examples.

The same screens are drawn in Figma: [Food Delivery App - Rough Mockups](https://www.figma.com/design/oSGrYyffyTyTBGJsHEMja1). When this was written, anyone with the link could view the file. If the two ever differ, this document is the one that counts for review and approval.

## Screens at a Glance

| Who | Device | Screens |
|---|---|---|
| Customer | Phone | C1 Welcome, C2 Menu, C3 Cart, C4 Checkout, C5 Order status, C6 Find my order |
| Administrator | Computer | A1 Orders, A2 Order details, A3 Menu, A4 Hours and delivery area, A5 Add or edit a dish |
| Rider | Phone (assumed) | R1 My deliveries, R2 Delivery details |
| Administrator and rider | Either | S1 Staff sign-in |

There is no existing branding, so the designer creates a simple look later (M-Q3). All text is in English (M-Q8).

## Customer Screens

### C1. Welcome

The first screen (M-Q1). Supports B-01, B-08 and B-09.

```text
+------------------------------------+
| RESTAURANT NAME                    |
+------------------------------------+
|                                    |
| [ large photo of the food ]        |
|                                    |
| Fresh food, delivered to you       |
| Pay in cash when it arrives        |
|                                    |
| Open now, until 10:30 pm           |
|                                    |
| [       See the menu       ]       |
|                                    |
| Find my order                      |
+------------------------------------+
| Food licence no.   |  Privacy      |
+------------------------------------+
```

- One main button, so regulars reach the menu in a single tap.
- If this phone has an active order, a "Track your order" button appears above "See the menu" (M-Q4).
- The licence number is shown only if it turns out to be required.

**Other states:** closed (shows the next opening time; the menu can be viewed but not ordered from), ordering paused, no connection.

**Accessibility:** h1 is the restaurant name; header, main and footer regions; keyboard starts at "See the menu".

### C2. Menu

Large photos (M-Q2). Supports B-01, B-02 and B-07.

```text
+------------------------------------+
| < Back          Menu               |
+------------------------------------+
| Starters | Mains | Breads | Drinks |
+------------------------------------+
| [                              ]   |
| [         large photo          ]   |
| [                              ]   |
| Paneer Tikka            Rs 220     |
| Grilled cottage cheese             |
|                        [ Add ]     |
+------------------------------------+
| [         large photo          ]   |
| Veg Samosa               Rs 60     |
| Two pieces, with chutney           |
|                      [- 2 +]       |
+------------------------------------+
| [  View cart  3 items  Rs 340  ]   |
+------------------------------------+
```

- "Add" turns into minus, count and plus once a dish is in the cart.
- The cart bar stays at the bottom while scrolling, and is hidden when the cart is empty.
- Each size or variation is its own dish, because item choices are out of scope.

**Other states:** photos loading, a dish with no photo (a plain panel with its name), sold out (greyed, with the words "Sold out" and no "Add"), restaurant closed.

**Accessibility:** h1 is "Menu", h2 for each group and h3 for each dish; header, nav and main regions; keyboard starts at the first group; every photo has a text description.

### C3. Cart

Supports B-02.

```text
+------------------------------------+
| < Menu          Your cart          |
+------------------------------------+
| Paneer Tikka                       |
| Rs 220       [- 1 +]    Rs 220     |
| Remove                             |
+------------------------------------+
| Veg Samosa                         |
| Rs 60        [- 2 +]    Rs 120     |
| Remove                             |
+------------------------------------+
| Items total             Rs 340     |
| Delivery                 to set    |
| Total to pay in cash    Rs 340     |
|                                    |
| [         Check out        ]       |
+------------------------------------+
```

- The cash total is always visible, so customers can have the money ready.
- Whether there is a delivery charge or a minimum order is not decided yet.

**Other states:** empty ("Your cart is empty" with a button to the menu), a dish that has sold out since it was added (marked, and it must be removed to continue), a price that has changed.

**Accessibility:** h1 is "Your cart"; header and main regions; keyboard starts at the first dish; changes to the total are read aloud.

### C4. Checkout

As a guest, paying cash. Supports B-03 and B-08.

```text
+------------------------------------+
| < Cart          Checkout           |
+------------------------------------+
| Your name                          |
| [____________________________]     |
| Phone number                       |
| [____________________________]     |
| Delivery address                   |
| [____________________________]     |
| [____________________________]     |
| Landmark (optional)                |
| [____________________________]     |
+------------------------------------+
| Pay in cash on delivery            |
| Total                   Rs 340     |
+------------------------------------+
| [ ] I agree to my details being    |
|     used to deliver this order.    |
|     Privacy notice                 |
|                                    |
| [       Place order        ]       |
|                                    |
| Need help? Call the restaurant     |
+------------------------------------+
```

- No account is needed. Only details needed for delivery are asked for.
- "Place order" can be pressed once only, so an order is not sent twice.
- Orders are accepted automatically, so the next screen is the order's status.

**Other states:** missing or wrong details (message next to the field, with everything already typed kept), address outside the delivery area (with a "Call the restaurant" button in the message), restaurant closed or paused while the customer was filling in the form, connection lost while sending.

**Accessibility:** h1 is "Checkout"; header and main regions; keyboard starts at "Your name"; every field has a visible label, and errors are given in words as well as colour.

### C5. Order status

Four steps (M-Q5). Supports B-04.

```text
+------------------------------------+
| RESTAURANT NAME                    |
+------------------------------------+
| Order 1042                         |
| Thank you. We have your order.     |
| Please note your order number. You |
| need it to check from another      |
| phone.                             |
+------------------------------------+
| (x) Order placed       7:05 pm     |
| ( ) Rider assigned                 |
| ( ) On its way                     |
| ( ) Delivered                      |
|                                    |
| It can stay at this step while     |
| food is prepared. Call us if you   |
| are worried.                       |
+------------------------------------+
| Have Rs 340 ready in cash          |
+------------------------------------+
| 1 Paneer Tikka, 2 Veg Samosa       |
| To: 12 Example Road                |
+------------------------------------+
| Problem with your order?           |
| [    Call the restaurant   ]       |
+------------------------------------+
```

- The screen updates by itself. No live map is shown.
- The order may stay on "Order placed" for a while, because kitchen steps are not shown. The waiting message explains this without claiming that cooking has started, which the app cannot know. It goes away once a rider is assigned.
- The customer can call, but cannot cancel in the app: only the administrator cancels.

**Other states:** cancelled (replaces the steps, and says that nothing is owed), delivered, no connection (shows the last known status and its time).

**Accessibility:** h1 is the order number; header and main regions; keyboard starts at "Call the restaurant"; new steps are read aloud, and each step is marked in words as well as by symbol.

### C6. Find my order

For another phone, or if this one has forgotten the order (M-Q4). Supports B-04.

```text
+------------------------------------+
| < Back      Find my order          |
+------------------------------------+
| Order number                       |
| [____________________________]     |
| Phone number                       |
| [____________________________]     |
|                                    |
| [        Find order        ]       |
|                                    |
| Cannot find it?                    |
| Call the restaurant                |
+------------------------------------+
```

- Both details are needed, so that nobody can see an order by guessing its number.

**Other states:** no match (one message that does not say which detail was wrong), too many tries.

**Accessibility:** h1 is "Find my order"; header and main regions; keyboard starts at "Order number".

## Administrator Screens

For a computer at the restaurant (M-Q6).

### A1. Orders

The screen that stays open all day. Supports B-05 and B-06.

```text
+--------------------------------------------------------------------------+
| Orders | Menu | Hours and area            Ordering: ON [Pause]  Sign out |
+--------------------------------------------------------------------------+
| !! NEW ORDER 1043   7:31 pm   Rs 460   3 items       [ I have seen it ]  |
+--------------------------------------------------------------------------+
| ! TELL THE KITCHEN                                                       |
| 1043   7:31 pm   Rs 460   Till: not entered     [Kitchen told]   [Open]  |
+--------------------------------------------------------------------------+
| NEEDS A RIDER                                                            |
| 1042   7:05 pm   Rs 340   Till: entered         [Assign rider]   [Open]  |
| 1041   6:58 pm   Rs 510   Till: not entered     [Assign rider]   [Open]  |
+--------------------------------------------------------------------------+
| WITH A RIDER                                                             |
| 1040   6:40 pm   Rs 275   Rider A   On its way                   [Open]  |
| 1039   6:31 pm   Rs 620   Rider B   Assigned                     [Open]  |
+--------------------------------------------------------------------------+
| FINISHED TODAY   12 delivered   1 cancelled                      [Show]  |
+--------------------------------------------------------------------------+
```

- A new order shows a banner at the top and a sound repeats until "I have seen it" is pressed (M-Q7). The banner and the sound follow the administrator onto every administrator screen (A1 to A5).
- The order is already accepted. "I have seen it" only stops the sound. The order then stays under "Tell the kitchen", which stands out, until "Kitchen told" is pressed.
- An order cannot be given a rider until the kitchen has been told, so no order reaches a rider without being cooked.
- Each order also shows whether it has been entered in the till. This is a reminder and does not hold the order up.
- "Open" shows any order, including one already with a rider. "Show" lists today's finished orders, which can be opened too.
- "Pause" stops new orders at once, for example when the kitchen is too busy.

**Other states:** no orders yet, several new orders at once, sound turned off or blocked on the computer (a clear warning), connection lost (a clear warning, because new orders would be missed).

**Accessibility:** h1 is "Orders", h2 for each group; header, nav and main regions; keyboard starts at the newest order's button; a new order is also announced in words, for people who cannot hear the sound.

### A2. Order details

Supports B-05, B-06 and B-10.

```text
+--------------------------------------------------------------------------+
| < Orders              Order 1042              Placed 7:05 pm             |
+--------------------------------------------------------------------------+
| !! NEW ORDER 1043   7:31 pm   Rs 460   3 items       [ I have seen it ]  |
+--------------------------------------------------------------------------+
| 1 x Paneer Tikka        Rs 220     CUSTOMER                              |
| 2 x Veg Samosa          Rs 120     Name:    Example Customer             |
|                                    Phone:   shown here                   |
| Total, in cash          Rs 340     Address: 12 Example Road              |
+--------------------------------------------------------------------------+
| KITCHEN AND TILL     [x] Kitchen told        [x] Entered in the till     |
+--------------------------------------------------------------------------+
| RIDER                [ Choose a rider    v ]    [ Assign ]               |
+--------------------------------------------------------------------------+
|                                                   [ Cancel order ]       |
+--------------------------------------------------------------------------+
```

- "Assign" works only once "Kitchen told" is ticked. Both ticks also show in the list on A1.
- "Entered in the till" goes away once orders reach the till automatically (B-10). Whether "Kitchen told" goes too depends on whether the till passes orders to the kitchen.
- "Cancel order" asks for a reason and a confirmation, and the customer then sees that it is cancelled.
- If a rider marks an order as delivered by mistake, the administrator opens it here and presses "Not delivered yet". The customer's status goes back to "On its way", and the order returns to "On the way" in the rider's list.

**Other states:** no rider free, rider changed after assigning, order already on its way (cancelling needs an extra warning), cancelled, delivered (a "Not delivered yet" button takes the place of "Cancel order").

**Accessibility:** h1 is the order number; header, nav and main regions; keyboard starts at "Choose a rider"; "Cancel order" is kept apart from the other buttons.

### A3. Menu

Supports B-07.

```text
+--------------------------------------------------------------------------+
| Orders | Menu | Hours and area                              [Add a dish] |
+--------------------------------------------------------------------------+
| !! NEW ORDER 1043   7:31 pm   Rs 460   3 items       [ I have seen it ]  |
+--------------------------------------------------------------------------+
| STARTERS                                                                 |
| [photo]  Paneer Tikka     Rs 220    Available   [Sold out]   [Edit]      |
| [photo]  Veg Samosa       Rs 60     SOLD OUT    [Back on]    [Edit]      |
+--------------------------------------------------------------------------+
| MAINS                                                                    |
| [photo]  Dal Makhani      Rs 240    Available   [Sold out]   [Edit]      |
+--------------------------------------------------------------------------+
```

- Marking a dish as sold out takes one press.
- "Add a dish" and "Edit" open A5.

**Other states:** empty menu, a dish without a photo (a reminder to add one), a photo that is too large, unsaved changes.

**Accessibility:** h1 is "Menu", h2 for each group; header, nav and main regions; keyboard starts at "Add a dish"; each button names its dish.

### A4. Hours and Delivery Area

Supports B-08.

```text
+--------------------------------------------------------------------------+
| Orders | Menu | Hours and area                                           |
+--------------------------------------------------------------------------+
| OPENING HOURS                                                            |
| Monday       [x] Open    [11:00 am] to [10:30 pm]                        |
| Tuesday      [ ] Open    Closed                                          |
| Wednesday    [x] Open    [11:00 am] to [10:30 pm]                        |
| (and so on for each day)                                                 |
+--------------------------------------------------------------------------+
| DELIVERY AREA                                                            |
| Areas we deliver to:   [ to be decided ]                                 |
+--------------------------------------------------------------------------+
|                                                           [ Save ]       |
+--------------------------------------------------------------------------+
```

- How an area is described, such as by postcode or by distance, is for Requirements Analysis.

**Other states:** closing time before opening time, unsaved changes, saved.

**Accessibility:** h1 is "Hours and delivery area", h2 for each part; header, nav and main regions; keyboard starts at Monday.

### A5. Add or Edit a Dish

Supports B-07.

```text
+--------------------------------------------------------------------------+
| < Menu                       Edit dish                                   |
+--------------------------------------------------------------------------+
| PHOTO                              Name                                  |
| [                          ]       [ Paneer Tikka                  ]     |
| [       large photo        ]       Description                           |
| [                          ]       [ Grilled cottage cheese        ]     |
| [ Change photo ]                   Price             Group               |
|                                    [ Rs 220 ]        [ Starters  v ]     |
+--------------------------------------------------------------------------+
| [ Take off the menu ]                              [ Cancel ]  [ Save ]  |
+--------------------------------------------------------------------------+
```

- The same screen is used to add a dish. It then starts empty, and "Take off the menu" is not shown.
- "Take off the menu" removes a dish for good and asks for a confirmation. Past orders keep the dish. For a dish that will be back, "Sold out" on A3 is the right choice.

**Other states:** missing name or price, a photo that is too large, unsaved changes, new order banner showing.

**Accessibility:** h1 is "Edit dish" or "Add a dish"; header and main regions; keyboard starts at "Name"; every field has a visible label.

## Rider Screens

Riders are assumed to use a phone. This was not asked, and needs checking.

### R1. My Deliveries

Supports B-06.

```text
+------------------------------------+
| My deliveries         Sign out     |
+------------------------------------+
| TO PICK UP                         |
| Order 1042             Rs 340      |
| 12 Example Road                    |
| [          Open            ]       |
+------------------------------------+
| ON THE WAY                         |
| Order 1040             Rs 275      |
| 5 Test Lane                        |
| [          Open            ]       |
+------------------------------------+
```

- A rider sees only the orders assigned to them.
- How a rider is told about a new delivery is not decided yet.

**Other states:** nothing assigned, a delivery that was cancelled or given to another rider, no connection.

**Accessibility:** h1 is "My deliveries", h2 for each group; header and main regions; keyboard starts at the first "Open".

### R2. Delivery Details

Supports B-06.

```text
+------------------------------------+
| < Back          Order 1042         |
+------------------------------------+
| Example Customer                   |
| 12 Example Road                    |
| Near: Example Park                 |
| [  Call  ]    [ Directions ]       |
+------------------------------------+
| 1 Paneer Tikka, 2 Veg Samosa       |
+------------------------------------+
| COLLECT IN CASH                    |
| Rs 340                             |
+------------------------------------+
| [     I have picked it up    ]     |
|                                    |
| Problem? Call the restaurant       |
+------------------------------------+
```

- There is one large button that changes with each step: "I have picked it up", then "Delivered and paid".
- Pressing the first one shows the customer "On its way". Pressing the second shows "Delivered".
- "Delivered and paid" first asks "Have you collected Rs 340?", to prevent a wrong press. If it still happens, the rider calls the restaurant and the administrator corrects it on A2.

**Other states:** customer absent or refuses to pay (what happens is not decided; for now, the rider calls the restaurant), cancelled on the way, no connection.

**Accessibility:** h1 is the order number; header and main regions; keyboard starts at "Call"; large buttons that are easy to press outdoors.

## Staff Sign-in

### S1. Staff Sign-in

Keeps customer details private to staff.

```text
+------------------------------------+
| Staff sign-in                      |
+------------------------------------+
| Sign-in details                    |
| [____________________________]     |
| [____________________________]     |
|                                    |
| [         Sign in          ]       |
+------------------------------------+
```

- The administrator goes to A1 and riders go to R1. Customers never see this screen.
- How staff sign in is for Requirements Analysis.

**Other states:** wrong details, too many tries, access removed.

**Accessibility:** h1 is "Staff sign-in"; main region; keyboard starts at the first field.

## What Every Screen Needs

- Waiting shows a simple outline of the page, not a blank screen.
- A lost connection is explained in plain words, with a way to try again.
- Text is large enough to read on a phone, with strong contrast.
- Buttons are easy to press with a thumb, and work with a keyboard.
- The suggested accessibility target is WCAG 2.1 level AA, a widely used standard. It is an assumption to confirm.

## Assumptions and Open Points

| Point | Type | Settle in |
|---|---|---|
| Every dish needs a good photo, and nobody is named to take them | Open, and could delay launch | Now, by the product owner |
| Riders use their own phone | Assumption | Requirements Analysis |
| How a rider learns about a new delivery | Open | Requirements Analysis |
| Who adds and removes riders and other staff, and how. No screen is sketched, and it is not in the scope or backlog | Open | Requirements Analysis, by the product owner |
| How riders hand over cash. The app does not track it, because it is not in the scope | Open | Requirements Analysis |
| Delivery charge and minimum order | Open | Requirements Analysis |
| What a rider does if the customer is absent or refuses to pay | Open | Requirements Analysis |
| Whether customers may ask to cancel | Open; only by phone in this sketch | Requirements Analysis |
| How the delivery area is described | Open | Requirements Analysis |
| Large photos may load slowly on a weak connection | Risk | Refined Mockups |
