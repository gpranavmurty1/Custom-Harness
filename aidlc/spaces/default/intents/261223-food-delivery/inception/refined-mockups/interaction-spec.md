# Interaction Specification: Food Delivery App

How the screens in `mockups.md` behave. It is written mainly for the developers. It follows `stories.md`, `requirements.md`, `wireframes.md` and `user-flow.md`, and the answers in `refined-mockups-questions.md`. MC numbers are the added checks in `mockups.md`.

## Rules for Every Screen

| Situation | What happens |
|---|---|
| Opening a page | An outline of the page shows at once, then the content |
| Pressing a button that saves | It shows that it is working and cannot be pressed twice. It says "saved" only when the app has confirmed it |
| Saving fails | A message near the button says it was not saved and offers "Try again". Trying again never repeats the action |
| Someone else changed it first | The first change saved counts. The second person sees what changed and the latest version |
| Leaving a form with changes | "Leave without saving?" with "Stay" and "Leave" |
| Fresh information | Open pages update by themselves within 15 seconds (NFR2), without moving the reader's place |
| Moving parts | Under 0.3 seconds, and switched off for people who ask their device for less motion |

### When a Pop-up Is Used

Only to confirm something serious. Everything else has its own page.

| Pop-up | Says | Buttons |
|---|---|---|
| Delivered and paid | Did you collect ₹275? | Go back / Yes, collected |
| Not delivered, by the administrator | Why was it not delivered? (two reasons) | Go back / Save as not delivered |
| Cancel order | Cancel order 1040? A reason is needed | Keep order / Cancel order |
| Cancel an order on its way | As above, with "It is already on its way. Speak to Rider A first" | Keep order / Cancel order |
| Not delivered yet | Move order 1040 back to "On its way"? | Go back / Yes, undo |
| Take off the menu | Customers will no longer see this dish. Past orders keep it | Keep dish / Take off |
| Remove a person | They lose access within 1 minute | Keep / Remove |
| Block a number | This number cannot order until you unblock it | Go back / Block |

## Order Steps

| From | Action | Who | To | Customer sees |
|---|---|---|---|---|
| Cart | Place order | Customer | Placed, not seen | Order placed |
| Placed | I have seen it | Administrator | Placed, seen | No change |
| Placed | Kitchen told | Administrator | Needs a rider | No change |
| Needs a rider | Assign | Administrator | Assigned | Rider assigned |
| Assigned | Change rider | Administrator | Assigned, to another rider | No change |
| Assigned | I have picked it up | Rider | On its way | On its way |
| On its way | Change rider | Administrator | On its way, with another rider | No change (MC3) |
| On its way | Delivered and paid | Rider or administrator | Delivered | Delivered (MC1) |
| On its way | Not delivered | Rider or administrator | Not delivered | Not delivered (MC2) |
| Any active step | Cancel order | Administrator | Cancelled | Cancelled. Nothing is owed |
| Delivered or not delivered | Not delivered yet | Administrator | On its way | On its way (MC4) |

"Kitchen told" also counts as seeing the order, so the sound does not carry on for an order that is already being cooked. This is a designer's detail to confirm.

A cancelled order cannot be brought back. The customer places a new one.

## Components

### New Order Banner

| Field | Value |
|---|---|
| Component | New order banner |
| Description | Gets the administrator's attention until each new order is seen |
| Category | Feedback |

**States**

| State | Description | Trigger |
|---|---|---|
| One new order | Number, time, amount and items, with a repeating sound | An order arrives |
| Several | Names the oldest, and counts the others | More than one not seen |
| Sound blocked | A red strip: "Sound is off. Press here to turn it on" | The browser blocks sound |
| Offline | A red strip: "No connection. New orders may be missed" | 30 seconds without connection |
| Ordering stopped | A red strip: "Ordering stopped, because an order was not seen for 10 minutes" | 10 minutes without a response |
| Hidden | Nothing shows, and there is no sound | Every new order has been seen |

**Inputs**

| Input | Type | Required | Default | Description |
|---|---|---|---|---|
| Oldest order | Order | Yes | None | The only order that the button acts on |
| Others waiting | Whole number | Yes | 0 | How many more have not been seen |

**Sizes:** from 768 pixels, one row. Below that, the button goes under the text.

**Accessibility:** read aloud when an order arrives, without moving the keyboard's place. The button's full name is "I have seen order 1043".

### Dish Card

| Field | Value |
|---|---|
| Component | Dish card |
| Description | One dish on the customer's menu |
| Category | Display and input |

**States**

| State | Description | Trigger |
|---|---|---|
| Not in the cart | Add button | Page opens |
| In the cart | Minus, count and plus | Add is pressed |
| At the limit | Plus is switched off, with "20 is the most for one dish" | Count reaches 20 |
| Sold out | Plain photo panel and "Sold out", with no button | The administrator marks it |
| No photo | Plain panel with the dish's name | No photo saved |
| Ordering off | No button | Closed or paused |

**Inputs**

| Input | Type | Required | Default | Description |
|---|---|---|---|---|
| Name, price | Text, whole rupees | Yes | None | Never cut short |
| Description | Text | No | Empty | Wraps to as many lines as it needs |
| Photo | Picture | No | Plain panel | Loaded as it comes into view |
| Count | 0 to 20 | Yes | 0 | How many are in the cart |

**Sizes:** two across from 320 pixels, three from 768 and four from 1,024. One across with very large text.

**Accessibility:** each button names its dish, such as "Add Paneer Tikka". The new count is read aloud. When minus removes the last one, the keyboard moves to Add.

### Text Field

| Field | Value |
|---|---|
| Component | Text field |
| Description | One detail to type |
| Category | Input |

**States**

| State | Description | Trigger |
|---|---|---|
| Empty or filled | Label always visible above the text | Page opens, or typing |
| Being typed in | Thicker blue outline | Field is selected |
| Error | Red line, and a message below that says how to fix it | Leaving the field, or pressing the main button |
| Switched off | Paler, and cannot be typed in | Saving |

**Inputs**

| Field | Keyboard shown | Check |
|---|---|---|
| Mobile number | Numbers | Exactly 10 digits. Spaces and a leading +91 or 0 are removed |
| PIN code | Numbers | Exactly 6 digits, and on the list of areas served |
| Name, address | Text | Not empty |
| Landmark | Text | Optional |
| Price, minimum order | Numbers | Whole rupees. Price above 0, minimum 0 or more |
| Password | Hidden text, with "Show" | At least 8 characters when it is set |

**Sizes:** full width on phones. On a computer, fields in a row sit side by side and stack below 768 pixels.

**Accessibility:** each error is linked to its field. Pressing the main button with errors moves the keyboard to the first one.

### Order Steps

| Field | Value |
|---|---|
| Component | Order steps |
| Description | The four steps of a customer's order |
| Category | Display |

**States**

| State | Description | Trigger |
|---|---|---|
| Done | Green circle with a tick, and the time | Staff move the order on |
| Waiting | Empty circle and the word "Waiting" | Not reached |
| Replaced | A single result card | Cancelled or not delivered |

**Inputs:** the current step, and the time of each finished step.

**Sizes:** always one column.

**Accessibility:** a numbered list. The current step is marked as current, and a new one is read aloud.

### Order Row

| Field | Value |
|---|---|
| Component | Order row |
| Description | One order in the administrator's list |
| Category | Display and navigation |

**States**

| State | Description | Trigger |
|---|---|---|
| Normal | Number, time, amount, note, till mark and buttons | Page opens |
| Warning | The note says "Earlier order not delivered", with the date | A risky number |
| Test | The note says "Test order" | Marked as a test |
| Saving | The button shows that it is working | Button pressed |

**Inputs:** the order, and its next action: "Kitchen told", "Assign rider" or none.

**Sizes:** a row from 1,024 pixels, and a card below that.

**Accessibility:** each button names its order, such as "Kitchen told, order 1043". When a row moves to another group, the move is read aloud and the keyboard goes to the next row.

## Cart and Checkout Details

- The cart is kept on the phone until 5 am.
- **Place order** can be pressed at any time. If something is missing, it explains what. A switched-off button would not say why.
- If prices change at the last moment, the customer sees the new total and presses again.
- After an order is placed, the browser's back button goes to the menu, not to the filled-in form. The cart is then empty.

## Too Many Tries

| Where | Limit | Then |
|---|---|---|
| Find my order | 5 wrong tries in 15 minutes, on one device | That device waits 15 minutes |
| Staff sign-in | 5 wrong tries in 15 minutes, on one device | That device waits 15 minutes |
| Staff sign-in | 20 wrong tries in 1 hour for one username, on any device | That username waits 15 minutes (MC6) |

**One device** means one browser on one phone or computer. Clearing the browser makes it look new, which is why the username limit is also needed. How the app recognises a device is decided in NFR Design. The messages never say which limit was reached or whether a username exists.

## Assumptions and Open Points

| Point | Type | Settle in |
|---|---|---|
| "Kitchen told" also marks an order as seen | Assumption to confirm | This step's approval |
| Which sound is used, how loud it is and how often it repeats | Open | Functional Design, tried in the restaurant |
| How pages receive fresh information within 15 seconds | Open | NFR Design |
| How the app recognises one device | Open | NFR Design |
