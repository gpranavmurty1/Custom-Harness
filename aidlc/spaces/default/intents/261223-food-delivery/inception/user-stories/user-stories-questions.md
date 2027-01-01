# User Stories: Plan and Questions

## Plan

- **People:** the customer, the administrator and the rider. Q5 and Q6 fill in who they are.
- **Format:** "As a …, I want …, so that …", each with checks written as Given / When / Then.
- **Size:** each story is small enough to build and test on its own, in about 1 to 3 days.
- **Priority:** Must, Should, Could or Won't Have. Q4 decides what is not a Must.
- **Coverage:** every requirement in `requirements.md` is covered by a story, or passed to a named later step.
- **First four questions:** they settle the major findings left open in the requirements review (R-01 to R-04).

## Q1. [Product manager] When should a business day end? It decides what "finished today" shows and when riders' cash totals start again. Orders still in progress stay on the screen either way.

A. At 5 am, so a late night counts as one day
B. At midnight
C. At the restaurant's closing time each day
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Product manager] How should practice orders be kept out of the goal of 50?

A. The administrator can mark an order as a test
B. Only orders from launch day count, and nobody practises on the live app after that
C. Both of these
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q3. [Product manager] What if the administrator cancels an order just as the rider collects the cash?

A. The first action saved counts. The second person is told what changed, and the rider calls the restaurant
B. The rider's delivery always counts, and undoes the cancellation
C. The cancellation always counts, and the rider returns the cash
D. The app does not let an order be cancelled once it is on its way
X. Other (please specify)

[Answer]: A

## Q4. [Product manager] If time runs short, what may come after launch?

A. Cash totals first, then warnings and blocking for fake orders
B. Cash totals only
C. Cash totals, warnings and blocking, and the Staff screen. The development team would add and remove staff until it is ready
D. Nothing. Everything is needed, and launch moves if the work takes longer
X. Other (please specify)

[Answer]: A

## Q5. [Product manager] Who will be the administrator on a normal day?

A. The restaurant's owner or manager
B. A cashier or counter staff
C. Different people on different shifts
D. Not known yet
X. Other (please specify)

[Answer]: X. Will assign someone this role

## Q6. [Product manager] Which best describes most of the restaurant's regular customers?

A. Families ordering meals at home
B. Office workers ordering at work
C. Students or young people
D. An even spread of these
X. Other (please specify)

[Answer]: X. Mix of the above

## Q7. [Product manager] How long should a rider see a customer's name, phone number and address?

A. Until the order is finished
B. Until the end of the business day, in case of a mistake or a complaint
C. For the full 90 days
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q8. [Product manager] How should the stories be grouped?

A. By each person's journey: ordering, following an order, running orders, delivering, and managing the restaurant
B. By person: everything for the customer, then the administrator, then the rider
C. By the pieces of work in the backlog
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- Business day: runs from 5 am to 5 am. It decides "finished today" and riders' cash totals. Orders in progress always stay on the screen (Q1)
- Test orders: the administrator can mark an order as a test, and it does not count toward the 50 (Q2)
- Two people acting at once: the first action saved counts. The second person is told what changed, and a rider who has taken cash calls the restaurant (Q3)
- If time runs short: cash totals wait first, then warnings and blocking for fake orders. Everything else is needed for launch (Q4)
- Administrator: a role the restaurant will give to someone, who is not chosen yet. The stories assume a person who is not technical and may step away from the computer (Q5)
- Customers: a mix of families, office workers and young people, so the stories describe one customer and favour no group (Q6)
- Rider's access: a customer's details are hidden from the rider as soon as the order is finished (Q7)
- Grouping: by each person's journey (Q8)

**Suggested by the product manager for the smaller review findings, not asked**

- The goal counts an order on the business day it was delivered
- A list shows blocked numbers, with the date and an unblock button (R-05)
- The administrator gives each new person a unique username and a first password of at least 8 characters. If the only administrator is locked out, the development team resets it (R-06)
- The limit of 5 wrong tries applies only to the phone or computer making them (R-07). For staff sign-in, this replaces refusing the username
- An empty cart, a lost connection, loading screens and photos over 5 MB each get a clear message. A lost connection shows the last known status and its time (R-09)
- The change to how the goal is counted is listed with the other changes (R-10)

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
