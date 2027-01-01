# RAID Log: Food Delivery App

Based on `intent-statement.md`, `feasibility-questions.md` and `feasibility-assessment.md`. Owners are roles, because the team is not chosen until Team Formation. Likelihood and impact are judgments, not measurements.

## Risks

| ID | Risk | Likelihood | Impact | Response | Owner |
|---|---|---|---|---|---|
| R1 | The till's maker does not allow the connection, charges for it or takes too long | Medium | High | Identify the till and ask now; plan for the administrator to enter orders by hand | Product owner |
| R2 | Running costs go over ₹1,000 a month | Medium | Medium | Avoid text messages; compare hosting costs before choosing; review the ceiling once the till fee is known | Product owner |
| R3 | Orders are accepted that the restaurant cannot fulfil, such as when it is closed, an item has sold out or the address is too far away | High | High | Decide the checks and cancellation rules in Requirements Analysis | Product owner |
| R4 | Customers place cash orders and then refuse them or are not there | Medium | Medium | Decide the rules in Requirements Analysis, such as confirming the phone number | Product owner |
| R5 | The 3-month launch slips because the team is not chosen or the till takes too long | Medium | Medium | Choose the team early; keep the first version small | Product owner |
| R6 | Customer names, phone numbers and addresses are exposed | Low | High | Collect only what is needed; limit who can see it; plan for the 2027 privacy duties | Developer |

## Assumptions

| ID | Assumption | How to check | Status |
|---|---|---|---|
| A1 | The restaurant's till can accept orders from another system | Ask the till's maker | Not checked |
| A2 | The restaurant holds a valid food licence | Ask the restaurant | Not checked |
| A3 | Riders and the administrator have a phone or computer with internet access | Ask the restaurant | Not checked |
| A4 | The restaurant can edit its existing website or menu to add a link | Ask the restaurant | Not checked |
| A5 | About 50 orders a month is a realistic guide to early demand | Compare with today's order numbers | Not checked |

## Issues

| ID | Issue | Needed by |
|---|---|---|
| I1 | The till's brand is unknown | Before Requirements Analysis is finished |
| I2 | How a rider learns about an order, and which rider takes it, is not defined | Requirements Analysis |
| I3 | Decision-makers, builders and maintainers are not named | Team Formation |
| I4 | No hosting account is identified | Before infrastructure is designed |

## Dependencies

| ID | Dependency | Depends on |
|---|---|---|
| D1 | Till connection | The till's maker: permission, documentation and any fee |
| D2 | Link from the existing website or menu | Whoever manages that site |
| D3 | Menu, prices and delivery area | The restaurant |
| D4 | Text messages, only if used | Sender registration and a message provider |
