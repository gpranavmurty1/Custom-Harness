# Constraint Register: Food Delivery App

Sources: `intent-statement.md` (I-Q numbers refer to its questions file) and `feasibility-questions.md` (F-Q numbers). "Firm" means the person confirmed it. "To confirm" means it still needs checking.

## Technical Constraints

| ID | Constraint | Effect | Status | Source |
|---|---|---|---|---|
| C-01 | Customers order through a phone-friendly website, with nothing to install | No app store versions in the first release | Firm | F-Q1 |
| C-02 | Each app order is sent to the restaurant's till automatically | Depends on the till's brand and its maker's permission | Firm; feasibility unknown | F-Q2, F-Q9 |
| C-03 | The existing website or online menu links to the app, and the two stay separate | No rebuild of the existing site | Firm | F-Q2, F-Q10 |
| C-04 | The app's code lives in this repository, in its own folder | It must stay separate from the product-squad plugin and GitHub kit | Firm | F-Q8 |
| C-05 | Orders are accepted automatically, and customers see no kitchen steps | Anything that should stop an order must be checked before it is placed | Firm | I-Q10 |

## Organizational Constraints

| ID | Constraint | Effect | Status | Source |
|---|---|---|---|---|
| C-06 | Launch within about 3 months | Limits what the first version can include | Firm | F-Q4 |
| C-07 | Running cost of up to about ₹1,000 a month | Rules out costly hosting and paid services | Firm | F-Q5, F-Q11 |
| C-08 | Builders and maintainers are not chosen | Skills and capacity are unknown until Team Formation | To confirm | F-Q6 |
| C-09 | No hosting or cloud account is identified | An account may need to be created | To confirm | F-Q7 |

## Regulatory Constraints

| ID | Constraint | Effect | Status | Source |
|---|---|---|---|---|
| C-10 | India's data protection rules, with main duties reported to apply from 13 May 2027 | Needs a privacy notice, consent, protection of customer data and a breach process | To confirm with an adviser | F-Q3; assessment [S3] [S4] |
| C-11 | Sender registration before any text messages are sent | Adds a fee and several days, only if text messages are used | Applies only if used | Assessment [S5] [S6] |
| C-12 | Showing the restaurant's food licence number | May need to appear on the site and receipts | To confirm | Assessment [S7] |

## Product Boundaries Already Agreed

Left out of the first version: online or card payment, live map tracking, ratings, reviews, promotions and loyalty rewards, and scheduled orders (I-Q7).
