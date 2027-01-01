# Infrastructure Questions for U1

Most choices here are technical, and the architect suggests them in the summary below. These four are for the product owner, because they affect privacy, cost, ownership or approvals.

## Q1. [Architect] Should the code and documents be public or private?

The GitHub repository of this project is public, so anyone on the internet can read it. It already holds the ideation documents, the requirements and the team documents. A check on 31 December found no passwords or phone numbers in them. The documents that are not uploaded yet describe how the app is protected and where its weak points are. GitHub enforces "approved by someone else before joining main" for free only in public repositories.

A. Private, with GitHub Pro. GitHub enforces the approval rule. Costs $4 a month, about ₹370 before tax, on top of the app's running cost
B. Private, on the free plan. Costs nothing, but the approval rule is only an agreement, and GitHub would not stop a mistake
C. Public. Free, and the rule is enforced, but everyone can read how the app is protected
X. Other (please specify)

[Answer]: C

## Q2. [Architect] In whose name should the hosting accounts be?

The app needs two accounts with Amazon Web Services: one for the app, and a separate one for backups and alerts. The owner of an account pays the bill and can close it. Both developers who hold the recovery keys get their own sign-ins in either case.

A. The restaurant business. It owns its customers' information, and nothing depends on one person of the team
B. The product owner, personally, moved to the business later
C. The lead developer
X. Other (please specify)

[Answer]: B

## Q3. [Architect] What web address should customers use?

A. A part of the restaurant's existing address, such as order.restaurant-name.in. Costs nothing and looks familiar to regulars. Someone who manages that address has to add one setting
B. A new address of its own. About ₹70 to ₹100 a month, and it has to be renewed every year
X. Other (please specify)

[Answer]: A

## Q4. [Architect] Who may approve an urgent repair while the restaurant is open?

Going live needs the product owner and the lead developer. During the restaurant's evening it is night in Melbourne. Going back to the previous version is always allowed without a new approval. This question is about a new repair. Another developer still has to review it in every case. The lead developer has to agree to the answer too.

A. Either of the two approvers alone. The other one looks at it the next day
B. Always both, even if it takes until the morning. The restaurant takes orders by phone until then
C. The product owner alone, also when the lead developer is awake
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- The code and documents stay public (Q1)
- Both hosting accounts are in the product owner's name for now, and move to the business later (Q2)
- Customers use a part of the restaurant's existing web address (Q3)
- During opening hours, either approver alone may approve an urgent repair. The other one looks at it the next day. The lead developer still has to agree (Q4)

**Suggested by the architect, not asked**

- The app runs on one Amazon Lightsail computer with 1 GB of memory in Mumbai, at $7 a month before tax
- Backups go to Amazon S3 storage in Mumbai, in a second account that shares nothing with the first. A small cleaning program deletes copies once their 8 days are over. Nobody can delete them earlier
- A small program in the second account, running in Singapore, asks for the practice order every minute
- PagerDuty's free plan rings the three developers, and the product owner after 15 minutes. It is tried out before anything depends on it
- Normal releases happen at 5:45 am India time, right after the daily backup. That is daytime in Melbourne
- The computer fetches approved versions itself. GitHub never gets access to it
- Developers can reach the computer only by opening a door for their own address, which closes again after 2 hours
- Because the repository is public: no passwords, server addresses or customers' details ever go into it, an automatic check looks for them, and strangers' pull requests can never start a release
- The six open points from the NFR Design are settled in this step
- Expected cost: about ₹800 to ₹850 a month with tax

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
