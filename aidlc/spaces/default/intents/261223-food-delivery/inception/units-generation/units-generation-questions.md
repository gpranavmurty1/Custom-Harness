# Units Generation Questions

This step splits the app into units of work: pieces that one developer can build, test and hand over. It says which pieces depend on others. Delivery Planning decides the order later.

Q5 settles a finding left open in the Domain Design review (R-02), because it changes what the delivery work includes.

## Q1. [Architect] How should the work be split?

A. By what people can do, such as ordering or delivering. Each unit includes its screens, rules and stored information, so it can be shown working
B. By building block, such as Menu or Staff. The screens are built separately
C. Leave it to the lead developer
X. Other (please specify)

[Answer]: A

## Q2. [Architect] How large should each unit be?

A. Medium: about 6 to 8 units, so three developers can work at the same time
B. Large: about 3 or 4 units, with fewer handovers but longer waits before anything can be shown
C. Small: 12 or more units, each quick to finish but with more to coordinate
X. Other (please specify)

[Answer]: A

## Q3. [Architect] How much should the first unit do? You chose to build a minimal version that runs the whole way through first.

A. One order, the whole way: a customer orders, the administrator assigns a rider, and the rider marks it as delivered and paid. Screens are plain and the menu is fixed
B. Half way: a customer orders and the administrator sees it. Delivery comes later
C. Leave it to the lead developer
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How should the app be released?

A. As one program with one database. Simplest and cheapest, and lets one change to an order be saved completely or not at all
B. As several programs that are released separately. More flexible, but costs more and is harder to run
C. Leave it to the lead developer
X. Other (please specify)

[Answer]: A

## Q5. [Architect] What should happen when the administrator corrects an order from an earlier day?

Within the same day, "Not delivered yet" puts the order back on its way. For an earlier day, that would show it to the customer and rider again, and could move its cash to today.

A. The result is corrected directly. The order does not go back on its way, and its cash counts on the original day. This is possible until the customer's details are removed at 90 days
B. The same as A, but only for 7 days
C. Orders from earlier days cannot be corrected, only viewed
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- Split: by what people can do. Each unit includes its own screens, rules and stored information (Q1)
- Size: medium, about 6 to 8 units (Q2)
- First unit: one order from start to finish, with plain screens and a fixed menu (Q3)
- Release: one program with one database (Q4)
- Correcting an order from an earlier day: only the result changes, and its cash counts on the original day. This is possible until the customer's details are removed at 90 days (Q5)

**Proposed units**

| Unit | What it adds | Size | Needs first |
|---|---|---|---|
| U1 | One order, start to finish. Staff sign-in, order steps and history | Large | Nothing |
| U2 | Menu: dishes, photos, sold out | Medium | U1 |
| U3 | Opening hours, pause, PIN codes, minimum order, welcome page | Medium | U1 |
| U4 | Cart and checkout | Medium | U1, U2, U3 |
| U5 | Following and finding an order | Medium | U1 |
| U6 | New order alerts, order list, search, warnings, blocked numbers, removing details | Large | U1, U3 |
| U7 | Changing riders, cancelling, not delivered, corrections | Large | U1 |
| U8 | Staff list, passwords, cash totals, order count | Medium | U1, U7 |

**Suggested by the architect, not asked**

- U1 closes the security gap in the design review (R-01): every part of the app checks with Staff that a sign-in is still valid
- The other open findings from the design and mockups reviews each go to a named unit, to be settled before that unit is built
- The link that opens an order on the customer's own phone stops working when the business day in which the order finished ends. After that, the customer uses the order number and mobile number
- U1 uses made-up customer details only. It is for checking, not for real customers
- Adding a link from the restaurant's existing website is a launch task, not part of any unit

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
