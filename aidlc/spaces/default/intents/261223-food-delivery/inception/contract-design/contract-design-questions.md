# Contract Design Questions

A contract is a written agreement between two units of work: what one can ask the other for, what it gets back, and what happens when something goes wrong. It lets developers build in parallel and still fit their work together.

Q2 to Q4 settle findings left open in the Units Generation review (R-01 to R-03, R-05 and R-06), because they change who provides what.

## Q1. [Architect] Who must agree before a contract changes?

A. The developer who owns the contract and every developer whose unit uses it, on the pull request
B. The lead developer alone
C. Leave it to the lead developer to decide
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Several units rely on pages that another unit builds. How should this be solved?

A. U1 builds plain versions of the welcome page and of the "Cancelled" and "Not delivered" pages. U4 builds the menu's "Add" and quantity buttons, the "View cart" bar, the closed or paused menu, and the privacy link. The number of units and what they depend on stay the same
B. Keep U1 small, and make U5 wait for U3, and U7 wait for U5. Fewer units can be built in parallel
C. Leave it to the lead developer
X. Other (please specify)

[Answer]: A

## Q3. [Architect] An order from an earlier day is corrected from "Not delivered" to "Delivered and paid". Where should the cash count?

A. For the rider who had the order, on the original day
B. The administrator chooses the rider, and it counts on the original day
C. Do not allow this direction. Only "Delivered" can be corrected to "Not delivered"
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. [Architect] Should the administrator be able to silence the new order sound for 1 minute?

The sound repeats until every new order is seen. The accessibility standard you chose asks for a way to stop long sounds.

A. Yes: a "Quiet for 1 minute" button. The banner stays on the screen, and the sound comes back after 1 minute if an order is still unseen
B. No: the sound stops only when every new order has been seen
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- Changing a contract: its owner and every developer whose unit uses it must agree, on the pull request (Q1)
- Shared pages: U1 builds plain versions of the welcome page and of the "Cancelled" and "Not delivered" pages. U4 builds the menu's "Add" and quantity buttons, the "View cart" bar, the closed or paused menu, and the privacy link (Q2)
- Old orders corrected to "Delivered and paid": the cash counts for the rider who had the order, on the original day (Q3)
- "Quiet for 1 minute": yes. The banner stays, and the sound comes back after 1 minute if an order is still unseen (Q4)

**Suggested by the architect, not asked**

- No other business or system can use the app's contracts. They are only for the app's own pages and units
- U1 defines one shared list of order steps, failure reasons, the test mark and how a correction is recorded. U6, U7 and U8 all use it
- Units inside the program ask each other directly. Only the web pages use the internet
- If the app does not answer a page within 10 seconds, the page says so and offers to try again. Trying again never does anything twice
- Every refusal comes with a short code and a message that can be shown to people as it is
- New information may be added to a contract at any time. Changing or removing something needs the agreement in Q1
- The approved unit documents stay as they are. This document lists what it changes in them, and its list counts

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
