# Protection: U1 First Order

What keeps customers' details, orders and staff accounts safe. The targets come from `requirements.md` (NFR7, NFR8, NFR9) and `nfr-requirements-questions.md` (Q numbers). The exact access rules are in `rules.md` (BR numbers), the steps are in `functional-spec.md`, and the shared promises are in `contract-summary.md`.

This document says **what** must be true. NFR Design decides **how**.

## What Is Being Protected

| Information | Sensitivity | Why it matters |
|---|---|---|
| Customers' names, mobile numbers, addresses, PIN codes and landmarks | Personal | Shows where a person lives. India's data protection rules apply |
| Reasons typed for a cancellation | May be personal | Staff may type a customer's name |
| Passwords, sign-ins, checkout keys and viewing keys | Secret | Whoever has them can act as that person, or see that order |
| Order history, cash amounts and staff usernames | Internal | Shows who did what, and who collected money |
| The menu, prices, and the restaurant's name and number | Public | None |

## Who May See and Do What

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR7.1 | The app itself checks every request, whatever the page shows. The rules are BR1.1 and BR1.8 to BR1.10 | An automatic test sends every request as each kind of person: nobody, a customer with a key, a customer with another order's key, an administrator, the order's rider, a rider who used to have it, another rider, and a removed person | U1 |
| NFR7.2 | A new kind of request is refused until someone states who may use it | An automatic test fails if a request has no stated rule | U1 |
| NFR7.3 | Removing a person, or changing their password, stops all their sign-ins within 1 minute | Timed test (UC4) | U1 |
| NFR7.4 | Checkout keys, viewing keys and sign-ins cannot be guessed. Each has at least 128 bits of randomness, made by a source meant for security | Code review, and an automatic check of their length | U1 |
| NFR7.5 | Wrong passwords are limited as in BR1.4 and BR1.5, also when many arrive at the same moment | FD8: 50 at once from one device | U1 |
| NFR7.6 | Only named developers can reach the live computer and its database, each with their own access and a second proof of identity. Access is removed on the day someone leaves. Every such visit is recorded | Review before launch, then every 3 months | Launch |

**Order of the sign-in steps.** A try is counted before its password is checked, as BR1.4 says. W1 in `functional-spec.md` still describes the older order (open finding R-04 of that step). BR1.4 counts, and this must be right before U1 is coded.

## Keeping Information Safe

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR8.1 | Everything sent between a phone or computer and the app is encrypted, with TLS 1.2 or newer. An address typed without encryption leads to the encrypted one, and browsers are told to remember this | Automatic outside test of staging | U1 on staging |
| NFR8.2 | Customers' details, typed reasons, checkout keys and viewing keys are encrypted in the database, not only on the disk. The key that opens them is kept outside the database and its backups | Read the database directly and find nothing readable | U1 |
| NFR8.3 | Passwords are stored with a slow, salted method that is recommended for passwords at the time of building. Checking one takes at most 500 milliseconds on the hosting computer | Code review and a measurement | U1 |
| NFR8.4 | Passwords, keys and other secrets of the app are never in the code or in this repository. Staging and the live app have different ones | Automatic check on every pull request | U1 |
| NFR8.5 | Another website cannot make a signed-in person's browser do anything in the app, and cannot show the app inside its own page | Automatic test from another web address | U1 |
| NFR8.6 | Typed text is checked for length and kind by the app, never becomes part of a database instruction, and is only ever shown as text (BR2.5, BR5.3) | Automatic tests with harmful text in every field | U1 |
| NFR8.7 | One device can send at most 120 requests a minute, and place at most 10 orders in 10 minutes. A request can be at most 50 KB. Above that, the app refuses without doing any work. U2 sets its own limit for photos | Automatic test | U1 |
| NFR8.8 | A serious weakness in software that the app uses is repaired within 7 days of being published, and within 1 day if it is already being misused. This includes the computer's own system, which the team looks after (Q1) | Automatic daily check, and a record of repairs | U1 for the code, Launch for the computer |
| NFR8.9 | From the internet, only the app's web pages can be reached on the live computer. The database cannot | Outside scan | Launch |

**"Serious"** means rated high or critical, until both approvers decide otherwise.

**A customer behind a shared connection** should not be blocked by someone else's requests. NFR Design decides how a device is recognised, and must consider this.

**Searching later.** U5 finds an order by its mobile number, and U6 recognises a blocked number. Encrypted numbers cannot simply be compared. NFR Design has to allow for this in U1, so that stored orders do not have to be converted later.

## Privacy

| ID | Requirement | How it is checked | Proven in |
|---|---|---|---|
| NFR9.1 | Customers' details and typed reasons can be removed from an order 90 days after it finishes, and the order stays. U1 builds the removal, and U6 runs it every day | Test with a finished order older than 90 days | U1 for the removal, U6 for running it |
| NFR9.2 | Removed details are gone from every backup within 7 more days, so within 97 days in all (Q4) | Look for a removed made-up customer in every backup that is left | Launch |
| NFR9.3 | Until both approvers allow real customers, all details in the app are made up, and every page says so (BR4.15). Staging never receives a copy of the live database | Review, and written in the staging steps | U1 |
| NFR9.4 | Customers' details and their backups are stored in India. No outside service receives them. The one exception is the rider's maps app, which gets the address when the rider asks for directions (BR5.2) | Review of every outside service before it is used | Launch |

**Still open.** The privacy adviser and the accountant have not been named or asked. The 90 days, the privacy notice, how a customer asks for their details to be deleted, and what to do after a leak all need their answers. U1 can be built without them, because it uses made-up details only. **Real customers cannot use the app until they are settled.**

## How Someone Might Attack U1

| Attack | What stops it |
|---|---|
| Guessing a staff password | NFR7.5, BR1.3 (one message for every mistake), NFR8.3 |
| Trying order numbers one after another, since they count up | A number alone opens nothing (BR2.7), NFR7.4 |
| A rider opening another rider's order | NFR7.1, BR1.9 |
| Someone finding a rider's lost phone that is still signed in | The administrator resets the password (NFR7.3). The sign-in also ends by itself (BR1.6) |
| Changing the prices that the phone sends | The app uses the menu's prices (BR2.4) |
| Filling the restaurant's list with fake orders | NFR8.7 slows it down. The administrator can call, and U6 adds blocking |
| Typing harmful code as a name or address | NFR8.6 |
| Tricking a signed-in administrator into opening a harmful page | NFR8.5 |
| Stealing the database or a backup | NFR8.2, NFR8.3, NFR5.4 |
| Breaking into the computer itself | NFR7.6, NFR8.8, NFR8.9. Someone who fully controls it could read the key too, so these three matter most |
| Flooding the app until it stops | NFR8.7 helps against one device. A large attack from many devices is **not** covered within this budget. The restaurant then takes orders by phone |

## Rules That Apply

| Rule | What it asks | Where it is met |
|---|---|---|
| India's data protection rules, main duties reported from 13 May 2027 (C-10) | Notice, consent, protection, removal, and telling people about leaks | Protection and removal here. Notice and consent in U4. Leaks: before launch |
| Card payment rules | Not needed. The app takes cash only | Not applicable |
