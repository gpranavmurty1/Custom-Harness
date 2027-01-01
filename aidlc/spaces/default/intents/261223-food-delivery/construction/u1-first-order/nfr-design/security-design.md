# Protection: How U1 Meets Its Targets

This design follows `security-requirements.md` (NFR7, NFR8, NFR9), `reliability-requirements.md` (NFR5.4), `functional-spec.md`, `contract-summary.md` and the answers in `nfr-design-questions.md` (Q numbers). Rules (BR numbers) are in `rules.md`.

**In short:** the app checks every request itself, locks customers' details before storing them, and keeps a safe copy of the keys away from the computer.

## Signing In and Staying Signed In

**The sign-in itself.** After a right password, the app makes 256 random bits and gives them to the browser in a protected cookie. A cookie is a small note that the browser sends back with each request. Page code cannot read this one, it is sent only over encrypted connections, and only to the app's own address. The database keeps a scrambled copy (SHA-256), so someone who reads the database cannot sign in with it.

**Each staff request** looks up the sign-in and the person in the database. Nothing is remembered between requests, so removing someone or changing their password works at the next request. This is stricter than the 1 minute in NFR7.3.

**Passwords (NFR8.3)** are stored with Argon2id, a slow method made for passwords, with a different random addition for each one. The starting setting is 19 MiB of memory and 2 rounds. It is measured on the hosting computer and may be made stronger, but not weaker, as long as a check stays under 500 milliseconds. When a username does not exist, the app checks a made-up password anyway, so the answer takes equally long.

### Which Device Is Trying? (NFR7.5, BR1.4)

| Device | How it is recognised | Its count of wrong tries |
|---|---|---|
| Has signed in here before, and tries the same username | A second protected cookie with 256 random bits, set after a right sign-in. It must match a stored KnownDevice record for that username | Its own |
| Anything else, including a known device that tries another username | The internet address it comes from. For newer addresses (IPv6), the first 64 bits | Shared by everyone at that address |

- **KnownDevice** is a small new record that Staff keeps: the scrambled device number, the staff number, and the end date, 90 days after the last right sign-in. A cookie without a matching record counts as unknown, so an invented number gains nothing.
- Two people can share a device. Each gets their own record, and the device has one count for both.
- A new password or a removal deletes that person's records. The daily tidy-up deletes ended ones.
- The count is raised in the database **before** the password is checked, in one step that two requests cannot do together. It is given back if the password is right. This is BR1.4. The older order in W1 of `functional-spec.md` does not count.
- The internet address is taken from the connection by the app's own web server. An address that the visitor writes into the request is ignored.
- A wrong guess on the restaurant's Wi-Fi can make a **new** staff device there wait 15 minutes. Devices that have signed in before are not affected.
- **What remains:** someone who knows a username can block new sign-ins for it, by making 20 wrong tries an hour (BR1.5). People who are signed in carry on. The developers get a warning **every time** a staff member's username reaches its limit, and the administrator should sign in before opening.

## Who May Do What (NFR7.1, NFR7.2)

Access is checked in three places. Each one is enough to refuse.

1. **At the door.** One list names every request the app accepts, and who may use it: anyone, a customer with a viewing key, an administrator, a rider, or any signed-in person. A request that is missing from the list is refused. The app does not start if a request has no entry.
2. **In the block.** Menu, RestaurantSettings, Ordering, Delivery and Staff each call `whoIsAsking` and `mayDo` before a staff request reads or changes anything (contract C3).
3. **At the order.** Delivery decides whether an order is this rider's (BR1.9). Ordering then gives only the details that this reader may see (BR1.10). Details that a person may not see are never sent, rather than sent and hidden.

The tests for NFR7.1 are made from the same list, so a new request is tested for all eight kinds of person without anyone having to remember it.

## Locking Customers' Details (NFR8.2)

| Information | How it is stored |
|---|---|
| Name, mobile number, address, PIN code, landmark, and a typed cancellation reason | Encrypted by the app before it reaches the database |
| Mobile number, for searching | Also a scrambled copy, made with the search key (HMAC-SHA-256) |
| Checkout key | Scrambled copy only (SHA-256, without a key). It is too random to guess, and the app only ever compares it |
| Viewing key | Encrypted, because "Try again" must give it back (BR2.3). It is compared after unlocking |
| Sign-ins and device numbers | Scrambled copy only (SHA-256, without a key), for the same reason |
| Fingerprint of a staff request (ChangeReceipt) | Scrambled with the search key, because the request may hold a typed reason that could be guessed |

- **How the random keys are made (NFR7.4).** Sign-ins, device numbers and viewing keys are 256 bits from the operating system's secure random source. The checkout key is 256 bits from the browser's secure random source, made on the phone. The app refuses a checkout key of any other length.
- The method is AES-256-GCM, which also notices if a stored value was changed. Each value is tied to its order and its field, so a value copied to another order does not open.
- Each stored value names the key that locked or scrambled it. A key can therefore be replaced without stopping the app.
- The scrambled copy of a mobile number is made from the tidied 10 digits (BR2.5). The same number always gives the same copy, which is what U5's search and U6's blocking need. Nobody can make or test a copy without the key.
- **The scrambled copy counts as a customer's detail.** It is stored in CustomerDetails and removed with it. A number that U6 blocks gets its own copy, which U6 keeps until the number is unblocked. **U6 must keep the encrypted number beside it,** or the block would be lost when the search key changes.

**Alternatives considered**

| Alternative | Why not |
|---|---|
| Encrypting only the disk | Helps if a disk is stolen, but not if someone reads the database or a backup. NFR8.2 asks for more |
| Letting the database encrypt | The key would travel to the database with each request, and could appear in its records |
| A key service from a hosting company | Better protected, but costs more and is one more thing that can fail. Worth another look if the budget grows |

## Where the Keys Are (Finding R-02)

There are two kinds of copy, so that losing the computer does not lose the keys.

| Secret | On the computer | In the recovery set |
|---|---|---|
| Key for customers' details | Yes | Yes |
| Search key, for scrambled copies | Yes | Yes |
| Database passwords, and the access to the alert service | Yes | Yes |
| What opens the backups | Only what is needed to add them | Yes |
| Access to the place where backups are kept, with the right to read | No | Yes |
| Sign-ins for the hosting company, the web address and the code repository, with a second proof of identity. Each holder has their own, with the right to rent a computer and change the address | No | Yes |

- **On the computer,** the secrets are in one file that only the app's own account can read. They are never in the code, the repository, the database or a backup (NFR8.4). The app does not start if one is missing (BR5.1).
- **The recovery set** is held by the lead developer and the senior developer in Pune (Q1). Each keeps a complete copy in their own password manager, protected by a second proof of identity. Either one can bring the app back alone.
- **It stays right.** The recovery set lists a short check value for each key. The app shows the same check values to developers. They are compared at every restore practice (NFR5.5) and after every change of a key.
- **Changing a key:** both holders first confirm that they have stored the new one. Only then does the app start using it. The old key is kept as follows:

| Made with the old key | What happens |
|---|---|
| Encrypted details and viewing keys | Opened and locked again with the new key |
| Scrambled mobile numbers, also blocked ones | Made again from the encrypted number. Until all are done, the app compares with both keys |
| Fingerprints of staff requests | Not made again. The app compares with the old key too, until they are deleted after 7 days |
| Checkout keys, sign-ins and device numbers | Not affected, because they use no key |
| Backups | The old key stays in the recovery set until the last backup that needs it is gone, 8 days after everything above is finished |


- **If a holder leaves,** all secrets in the set are changed that day, and the product owner names a new holder.
- Staging has its own, different secrets. They are not part of the recovery set.

**What this means.** Each holder could, with a backup, read every customer's details. The product owner accepted this in Q1. Reading a backup outside a practice or a real restore is not allowed, and each reading is recorded by the place where backups are kept.

## Protecting Backups (NFR5.4)

- Backups are encrypted before they leave the computer.
- The computer may **add** copies. It may not delete, change or read them back.
- The place where they are kept refuses to delete or change any copy for 8 days, whoever asks. After that, its own rule deletes them. No person or program of ours does this. A holder of the recovery set can make a copy stay **longer**, but never shorter (see "If full backups fail" in `reliability-design.md`).
- The place belongs to a separate account in India, with its own sign-in.
- **Test:** from the computer, try to delete, replace and read a copy. All three must fail.

## Guarding the Pages (NFR8.5, NFR8.6)

| Danger | Design |
|---|---|
| Another website makes a signed-in person's browser act | Cookies are marked "same site". Every request that changes something must also come from the app's own address, and carry the page version header (BR4.13), which another website cannot add |
| Another website shows the app inside its own page | The app tells browsers to refuse this |
| Harmful code in a name or address | Text is always shown as text (BR5.3). In addition, browsers are told to run only the app's own files, and no code written inside a page |
| Harmful text in a database instruction | Values are always sent apart from the instruction. An automatic check fails a pull request that joins them |
| Unexpected input | Each request has an exact description of its fields, kinds and lengths. Unknown fields are refused. The same description is used by the page and the app |
| Links that leak | Keys are sent in a header or cookie, never in an address. The app tells browsers not to pass on its addresses |

## Too Many Requests (NFR8.7)

A customer's page gets a random device mark in a protected cookie on the first visit. It is signed by the app, holds nothing about the person, and ends when the browser closes.

| Who | Requests a minute | Orders in 10 minutes |
|---|---|---|
| One device with a mark or a staff sign-in | 120 | 10 |
| All visitors without a mark at one internet address, together | 120 | 10 |
| Everyone at one internet address, together | 1,200 | 40 |

- An open page needs about 8 requests a minute. Many customers behind one shared connection therefore do not block each other in normal use.
- Someone who throws their mark away counts with all others without one. Someone who collects marks still meets the address limit.
- Requests above 50 KB are refused before they are read.
- **The answer is "too many requests, wait",** with the number of seconds. When someone is placing an order, the page treats it as "not sure", keeps the waiting order and offers "Try again" (BR2.9), because the checkout key was not looked up.
- The counts are kept in memory only. They start again after a restart, which is acceptable. The counts of wrong passwords are kept in the database.

## Records of Who Did What

| Record | Holds | Kept |
|---|---|---|
| Order history (OrderEvent) | What happened to an order, when, and by which staff number | With the order |
| Sign-in record | Right and wrong sign-ins, sign-outs, removals and password changes, with staff number, time and internet address. A wrong username is not written down, because people sometimes type a password there | 180 days |
| Visits to the computer | Which developer, when, and what was started | 180 days |
| Error records | See `observability-design.md` | 30 days |

Sign-in and visit records are also copied each hour to the place where backups are kept, in their own part. An intruder on the computer cannot remove those copies. They are not part of the 8-day rule.

**For the privacy adviser:** are 180 days needed or allowed in India, and how quickly must a security incident be reported? The review recalled a 180-day and a 6-hour rule from CERT-In (finding R-05). Neither has been checked, and internet addresses may themselves be personal details.

## Removing Customers' Details (NFR9.1, NFR9.2, Q2)

`removeDetails` deletes the CustomerDetails record, the scrambled number and any typed cancellation reason in one saved change. In the database, a typed reason is kept in the same table as the customer's details, not with the order. It adds "detailsRemoved" to the history. The order, its dishes and its cash stay. U1 builds and tests it. U6 runs it every day.

| Step | Longest time |
|---|---|
| The order finishes, and 90 days pass | 90 days |
| The daily removal runs at 5:05 am, before the daily full backup at 5:15 am | Up to 1 more day |
| The last backup that still holds the details is 8 days old, and is deleted | 8 days |
| **Together** | **99 days** |

- To repair a mistake from any moment in the last 7 days, the full backup from just before that moment is needed. It can be up to 1 day older. That is why copies are kept for 8 days.
- The place where backups are kept must delete within a few hours of the 8 days. Infrastructure Design has to check this before choosing it.
- **No traces stay behind.** Deleting a record normally leaves its old, encrypted content in the database's files for a while, and a full backup would copy that too. So right after the daily removal, the database writes the table with the details, and its indexes, completely new, and throws the old files away. The table holds about 90 days of orders, so this takes seconds. It happens at 5:05 am and must be finished before the full backup starts.
- If the removal or the rewriting fails, the full backup still runs, the developers are warned, and the job is repeated until it works. The 99 days then get longer by the time this takes, and the product owner is told.
- **Test:** remove a made-up customer, then search the database's own files and a new full backup for the exact stored value. It must not be found.

## Keeping the Software Safe (NFR8.8, NFR8.9, NFR7.6)

| Target | Design |
|---|---|
| NFR8.1 | The web server accepts TLS 1.2 and 1.3 only. It sends unencrypted visitors to the encrypted address, and tells browsers to use only that one for a year. Certificates renew by themselves |
| NFR8.8 | Every day, an automatic check compares the software used with published weaknesses. The computer installs its own security updates each night, and restarts outside opening hours when needed |
| NFR8.9 | Only the web ports are open to the internet. The database accepts connections from the same computer only |
| NFR7.6 | Each developer has their own access, through a closed route that needs a second proof of identity. There is no shared account. The database is opened only for a repair, and the visit is recorded |
| NFR9.3 | The "Test version" line is on until both approvers allow real customers. The staging copy cannot reach the live database or its backups |
| NFR9.4 | The alert service, the code repository and the backup place get no readable customer details. The rider's maps app gets the address, only when the rider asks |

## If the App or a Key Is Broken Into

This is a first plan. Incident Response completes it before launch.

1. The developer who notices tells the other developers and the product owner.
2. End all sign-ins, and change every secret in the recovery set.
3. If the computer itself was entered, do not repair it. Build a new one and restore (`reliability-design.md`). Keep the old one, switched off, to find out what happened.
4. Use the sign-in and visit records to find out whose details may have been read.
5. The product owner decides with the privacy adviser whom to tell, and by when.

## What This Design Does Not Cover

- **Someone who fully controls the live computer** can read the keys and the details while the app runs. Closed doors, updates and separate access are the defence.
- **A flood of requests from many places** could stop the app. The restaurant then takes orders by phone.
- **A stolen, unlocked staff phone** works until the administrator changes the password, or the sign-in ends.
