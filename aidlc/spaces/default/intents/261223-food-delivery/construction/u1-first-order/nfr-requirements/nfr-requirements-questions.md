# Quality Target Questions: U1 First Order

The main targets for speed, reliability, protection and cost are already agreed in `requirements.md` (NFR1 to NFR13). These four points are still open, and they affect what the restaurant can rely on and what it pays.

## Q1. [Architect] How should the app be hosted?

The limit is about ₹1,000 a month for the live app and the staging copy together. Prices were checked on 30 December 2026, at about ₹92 to the dollar. The higher figure in each range adds 18% tax, which is an assumption to confirm. The lead developer still has to agree to the choice.

A. One small rented computer in Mumbai, for both the live app and staging. About ₹650 to ₹800 a month. Customers' details stay in India. The team looks after updates and backups itself, and a problem on that computer affects both copies
B. Managed services in Singapore, where the provider looks after the computer and the database. About ₹1,200 to ₹1,450 a month, so the limit would have to be raised. Customers' details leave India, which the privacy adviser should check first
C. Let the lead developer choose within ₹1,000 a month. The targets are written so that they fit any choice
X. Other (please specify)

[Answer]: A

## Q2. [Architect] If the hosting computer is lost completely, how much recent work may be lost?

This is rare, but it can happen. An ordinary crash or restart never loses a placed order (NFR5). This is about losing the computer or its disk.

A. At most the last 5 minutes. Every change is copied to separate storage as the app runs. This costs very little and takes a little more setting up
B. At most one day. A copy is made each night. Simpler, but a whole evening's orders and cash records could be lost
X. Other (please specify)

[Answer]: A

## Q3. [Operations] Who acts on an alert when ordering stops working during opening hours?

The team is alerted within 5 minutes (NFR6). To meet the 99.5% target, the app can be down for less than about 2 hours in a month. An evening in India is after midnight in Melbourne.

A. The senior developer in Pune first, then the lead developer if there is no answer within 15 minutes
B. All developers at once, and whoever sees it first acts
C. The product owner first, who then calls a developer
X. Other (please specify)

[Answer]: B

## Q4. [Compliance] How long should backup copies be kept?

Customers' details are removed from the app 90 days after an order finishes (NFR9). They stay in older backups until those are deleted too.

A. 7 days. Details are completely gone within 97 days. A mistake must be noticed within a week to be repaired from a backup
B. 30 days. More time to notice a mistake, but details are completely gone only after 120 days
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- The live app and staging run on one small rented computer in Mumbai, for about ₹650 to ₹800 a month, once the lead developer agrees (Q1)
- If that computer is lost completely, at most the last 5 minutes of work are lost (Q2)
- All developers are alerted at once, and whoever sees it first acts (Q3)
- Backup copies are kept for 7 days, so customers' details are completely gone within 97 days (Q4)

**Suggested by the architect, not asked**

- The developer who takes an alert says so to the others. If nobody has within 15 minutes, the product owner is alerted too, so that an alert is never left because everyone thought someone else had it
- An ordinary fault during opening hours is fixed within 1 hour. After losing the whole computer, the app is back within 4 hours, which would miss the 99.5% target for that month
- Backups are encrypted and kept in India, away from the computer. The team practises restoring one before launch and then every 3 months
- Staging uses made-up details only, has its own database and passwords, and cannot use so much of the computer that it slows the live app
- The app answers 95% of requests within 1 second, with 30 orders in an hour and 40 pages open at once
- Error records are kept for 30 days and never contain personal details
- The team is warned when a month's cost is heading above ₹800, so it can act before ₹1,000
- Until both approvers decide otherwise, a "serious" security finding means one rated high or critical
- The app is written in TypeScript, for both the pages and the program, with a PostgreSQL database. All of these are free to use. The lead developer confirms or changes this
- The privacy adviser and accountant have not answered yet, so the 90 days stay as agreed until they do

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
