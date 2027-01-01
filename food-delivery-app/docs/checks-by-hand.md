# Checks That People Do

Automatic tests cover the program. They cannot cover GitHub's settings, the rented computer, Amazon, PagerDuty and real phones. **None of the checks on this page has been done yet.** Write the date, your name and the result beside each one when it is done, in the pull request or the release it belongs to.

## Before the First Pull Request With Code

A check on 31 December 2026 showed that `main` had no protection, and that only the product owner had access.

| What                                                                                                                                                                                                         | Who                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Give the three developers access to the repository                                                                                                                                                           | Product owner                                               |
| Protect `main`: pull requests only, one approval by someone else, all checks, no exceptions for owners. New changes after an approval need a new approval                                                    | Product owner                                               |
| Protect the branch `urgent` in the same way                                                                                                                                                                  | Product owner                                               |
| Require a second proof of identity from everyone with access                                                                                                                                                 | Everyone, checked by the product owner                      |
| Set up both approval steps, without skipping, and the one for urgent repairs, switched off                                                                                                                   | Product owner. The lead developer checks it                 |
| Switch on private weakness alerts and refusal of secrets                                                                                                                                                     | Product owner                                               |
| Allow strangers' checks only after approval                                                                                                                                                                  | Product owner                                               |
| **Changes to the files for checks, setup and release also need the approval of the lead developer or the senior developer in Pune, whoever is not the author.** Switch on the required review by code owners | Product owner. CI Pipeline creates the file that names them |

Then try it out:

| Test                                                                               | Expected                  |
| ---------------------------------------------------------------------------------- | ------------------------- |
| Join `main` without approval, and as the owner                                     | Refused                   |
| Add a change after a pull request was approved                                     | A new approval is needed  |
| Upload a made-up key                                                               | Refused                   |
| Open a pull request from an account without access                                 | No check starts by itself |
| Change a file for checks, setup or release, with only another developer's approval | Joining is refused        |

## Before U1 Is Finished

### Setup and Releases

| Test                                                                                                      | Expected                                                   |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Compare the three key fingerprints, and run the setup script on a new Ubuntu, twice                       | It finishes both times, and the second run changes nothing |
| Restart the app, then the whole computer                                                                  | Orders are possible again within 2 minutes (NFR4.4)        |
| Release with only one approval, outside opening hours                                                     | Not installed                                              |
| Give the computer a package or note without a proof, and an old note                                      | Refused, with a warning                                    |
| Release a version that cannot save orders, on staging                                                     | The previous one returns within 3 minutes                  |
| Then wait past the next release time, restart the computer, and wait again. The same for an urgent repair | The faulty version is never installed again                |
| Release a package that never ran on staging, or failed there                                              | Refused                                                    |
| Release, place an order, go back                                                                          | Under 10 minutes, and the order is still there (NFR4.5)    |
| As the owner, try to skip a release approval                                                              | Not possible                                               |

### Speed

| Test                                                                                                                                    | Expected                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 40 visits to each customer page, with a mid-range phone and slow 4G                                                                     | At least 38 of 40 within 3 seconds (NFR1.1)                                                                  |
| 40 changes, with a customer's, an administrator's and a rider's page open                                                               | At least 38 of 40 within 15 seconds (NFR2.1)                                                                 |
| Password check on the rented computer                                                                                                   | At most 500 milliseconds (NFR8.3)                                                                            |
| 1 hour of load: 30 orders, each followed to "Delivered", and 40 open pages. From another computer, against staging with the live limits | 95% of requests within 1 second, and no request fails. At most 70% processor and 80% memory (NFR3.1, NFR3.4) |
| The same with the processor's savings used up                                                                                           | 95% within 1 second                                                                                          |
| 15 minutes at double load                                                                                                               | Slower is fine. Nothing is lost or doubled, and it recovers by itself (NFR3.3)                               |

### People and Phones

| Test                                                                                                                                              | Expected                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| The whole order on real phones and computers: Chrome on Android, Safari on iPhone, Chrome and Edge on a computer, this version and the one before | Works (NFR11.1)                                 |
| Every screen once with a screen reader                                                                                                            | Every step can be understood and done (NFR10.1) |
| Text at 200%, on a phone                                                                                                                          | Nothing has to be scrolled sideways (NFR10.2)   |

## Before Launch

### Backups

| Test                                                              | Expected                                                                          |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A full [restore](restore.md) on a new computer, by one holder     | Within 4 hours. At most 5 minutes of changes are missing (NFR4.3, NFR5.2, NFR5.5) |
| Run the setup script on a new computer, and wait 5 minutes        | Nothing new is in the backup storage                                              |
| Then start `food-sender`, and wait 3 minutes                      | A change file has arrived there                                                   |
| Restore to a chosen moment                                        | Orders up to that moment (NFR5.3)                                                 |
| Break only the full backup, while changes are still sent          | A warning the same morning, and an alert after 48 hours                           |
| Fill the space for waiting changes                                | Orders are still taken, an alert goes out, and a new full copy follows            |
| Try to delete or read a backup with the computer's own key        | Refused (NFR5.4)                                                                  |
| Stop the cleaning program, in a test storage with a lock of 1 day | A warning after the next daily check                                              |
| Let it clean, and list all versions in the test storage           | Nothing of the overdue copy is left (NFR9.2)                                      |
| Fill a test database with 3 years of made-up orders               | At most half of the disk (NFR3.5)                                                 |

### Alerts

| Test                                                                             | Expected                                                             |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Stop the app, then the database, on staging                                      | An alert within 5 minutes for each (NFR6.2)                          |
| Break only the step that saves an order. Then only "Kitchen told", pressed twice | An alert each time, also when the app itself cannot send any         |
| Refuse all orders, as if closed                                                  | No alert                                                             |
| All four phones, in India and Australia, also when silent                        | They ring, a call follows, and everyone sees who took it             |
| Leave an alert untaken                                                           | The product owner is reached after 15 minutes (NFR6.3)               |
| Stop the minute check                                                            | An alert from Amazon within 15 minutes                               |
| Let it crash each time, then give it a wrong PagerDuty key                       | The same, within 15 minutes each                                     |
| Stop the daily check                                                             | A warning at 7:30 am                                                 |
| Make the app crash at each start                                                 | An alert at the fifth start                                          |
| Cause each warning once, and read it                                             | It arrives once, and holds nothing about a customer (NFR6.4, NFR6.5) |
| Set the cost warning below the normal bill once                                  | The email arrives (NFR13.2)                                          |

### Protection

| Test                                                                                     | Expected                                                  |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Look at the ports from outside, for both kinds of internet address, with the door closed | Only 80 and 443 answer (NFR8.9)                           |
| Open the door, and wait                                                                  | Port 22 closes within 2 hours and 15 minutes              |
| Sign in with a password, with the first key, and as `root`                               | Refused (NFR7.6)                                          |
| Look at the encryption from outside with TLS 1.1                                         | Refused (NFR8.1)                                          |
| Take one developer's access away                                                         | Refused at once, on the computer, at Amazon and at GitHub |
| Look for records older than 30 days, on the computer and at Amazon                       | None (NFR6.8)                                             |
| Overload staging while measuring the live app                                            | The live app keeps its speed (NFR4.6)                     |
| Cause a fault on staging, and repair it                                                  | Within 1 hour (NFR4.2)                                    |
| Amazon's first full bill, with tax                                                       | At most ₹1,000 (NFR13.1)                                  |

## Regularly

| When                                           | What                                                                                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| First Monday of the month                      | Everyone takes the practice alert                                                                                                        |
| Each month                                     | The figures for the product owner                                                                                                        |
| Every 3 months                                 | A restore practice, an alert that is left untaken for 15 minutes, a look at who has access, and new dollar figures for the cost warnings |
| Within 7 days, or 1 day if it is being misused | Repair a published serious weakness in software that we use (NFR8.8)                                                                     |
