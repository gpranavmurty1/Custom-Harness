# Design Questions for U1's Quality Targets

Most of how the app meets its targets is technical, and the architect suggests it in the summary below. These four points are for the product owner, because they affect cost, privacy, or who holds access.

## Q1. [Architect] Who should hold the recovery keys?

Backups and customers' details are locked with keys. If the hosting computer is destroyed, someone needs a copy of those keys to bring the details back. Whoever holds them could, together with a backup, read every customer's details. The review of the targets asked for this to be settled (finding R-02).

A. The lead developer and the senior developer in Pune. One of them is usually awake, and few people hold the keys
B. Those two, and the product owner. Safer if both developers cannot be reached, but one more person to protect
C. All developers. Easiest in an emergency, but the most people to protect
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Which should hold: 7 days to repair, or details gone within 97 days?

The two agreed numbers do not quite fit together (finding R-04). To go back a full 7 days, slightly older copies must be kept, and deleting them can take up to a day.

A. A full 7 days to repair. Customers' details are completely gone within 99 days instead of 97
B. Details gone within 97 days. A mistake can then be repaired from a backup for at least 5 days instead of 7
X. Other (please specify)

[Answer]: A

## Q3. [Architect] When may staging run, once real customers use the app?

Staging and the live app share one small computer. By estimate, both together use about 90% of its memory, and the live app alone about 65%. The agreed limit is 80%.

A. Outside opening hours only. The live app has the computer to itself while customers order. Melbourne's working day is mostly before the restaurant opens
B. Always. Developers can test at any time, but the memory limit is probably missed, and the live app could slow down or stop on a busy evening
X. Other (please specify)

[Answer]: A

## Q4. [Architect] At what monthly cost should the team be warned?

The agreed warning is at ₹800. The normal bill is now estimated at ₹855 to ₹915, so the warning could arrive every month and soon be ignored. The limit stays at ₹1,000.

A. ₹950. The warning means that something is wrong
B. Keep ₹800, and accept that it may arrive every month
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Your answers**

- The lead developer and the senior developer in Pune hold the recovery keys (Q1)
- Mistakes can be repaired from a backup for a full 7 days. Customers' details are completely gone within 99 days, instead of 97 (Q2)
- Once real customers use the app, staging runs only outside opening hours (Q3)
- The team is warned when a month is heading above ₹950. The limit stays at ₹1,000 (Q4)

**Suggested by the architect, not asked**

- Open pages ask for changes every 8 seconds, and at once when someone returns to the page
- Every minute, the outside check makes a practice order that is undone before it is saved, so a fault in ordering is noticed. Nobody ever sees the practice order
- The developers are also alerted when 2 real orders or staff actions fail within 10 minutes
- Mobile numbers are stored locked, with a scrambled copy that U5 and U6 can search. The scrambled copy is removed together with the customer's details
- A staff member's own device keeps its own count of wrong passwords. All unknown devices on one internet connection share one count
- The hosting computer can add backups but cannot delete or change them
- Records of who signed in, and of developers' visits to the computer, are kept for 180 days. Error records stay at 30 days. The privacy adviser is asked whether Indian rules need this
- Warnings arrive before a target is missed, not after
- The checks on the whole computer run before launch, or outside opening hours after it

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
