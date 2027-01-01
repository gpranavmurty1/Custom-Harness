# Repair Steps

Alerts and warnings lead here. An **alert** rings phones. A **warning** is an email, and can wait until the next day unless this page says otherwise.

1. Press "taken" in PagerDuty, so that the others know.
2. During opening hours, call the administrator. The restaurant takes orders by phone and on paper.
3. Find the alert below.
4. If a new version went live shortly before, [go back first](#going-back), and look for the reason afterwards.

Never copy a customer's details into a message, a ticket or a pull request.

## Getting to the Computer

```
aws lambda invoke --profile food-1 --region ap-south-1 --function-name food-door \
  --cli-binary-format raw-in-base64-out --payload '{"open":"<your internet address>"}' .local/answer.txt
ssh <your name>@<the computer's internet address>
```

The door closes by itself 2 hours later, or at once with `{"close":true}`. Then look around:

| What                 | Command                                                                               |
| -------------------- | ------------------------------------------------------------------------------------- |
| What runs            | `systemctl status food-live-app postgresql@18-live caddy food-sender`                 |
| The last faults      | `sudo journalctl -u food-live-app -n 50`, and the newest file in `/var/log/food/live` |
| The developers' page | `developers.html` in `/var/lib/food/live`. Copy it with `scp`, or read it with `less` |
| Versions             | `sudo food-installer status`                                                          |
| Disk and memory      | `df -h /`, `free -m`                                                                  |

A person who reads out a **reference** from a fault message: look for it in `/var/log/food/live`. The line gives the time, the kind of request and the place in the program.

## Alerts

| Alert                                                 | What to do                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Customers cannot order: 3 checks in a row have failed | Look at what runs. If the app or the database is off, `sudo systemctl restart` it. If the web server is off, `sudo systemctl restart caddy`. If the computer does not answer at all, restart it in account 1. If that does not help within 30 minutes: [restore.md](restore.md) |
| Several orders or staff actions failed                | Look at the last faults. The database, a full disk or a new version are the usual reasons                                                                                                                                                                                       |
| The app keeps crashing: 5 starts within 10 minutes    | The app waits a minute before each try. Read its last words with `journalctl`. A missing or unreadable setting is named there                                                                                                                                                   |
| The newest change was sent more than 5 minutes ago    | Orders still work, but would be lost with the computer. `sudo journalctl -u food-sender -n 50`. The usual reasons are Amazon itself, a deleted key, or the cost limit of account 2                                                                                              |
| More than 1 GB of changes is waiting                  | As above. It rings at any hour                                                                                                                                                                                                                                                  |
| Waiting changes reached 5 GB and are thrown away      | As above. A new full copy follows by itself as soon as sending works. **Until it has arrived, a restore loses everything since the last sent change**                                                                                                                           |
| The newest full backup is more than 48 hours old      | `sudo journalctl -u food-sender`. After 4 days without one, a holder makes the last good copy stay longer: see [Backups](#backups)                                                                                                                                              |
| 90% of the month's traffic is used                    | Visitors see only the plain page. Find out who asks so much, and decide with the product owner. To open again: `sudo food-app live open-to-visitors`. Above 1 TB, each GB costs money                                                                                           |
| The minute check has not finished for 10 minutes      | Nobody watches the app now. Look at it yourself. Then look at the records of `food-minute-check` in account 2, Singapore. A wrong or missing PagerDuty key also leads to this                                                                                                   |
| Practice alert                                        | Press the button. That is all                                                                                                                                                                                                                                                   |

Alerts outside opening hours arrive as warnings, and ring 1 hour before opening if they are still true.

## Warnings

| Warning                                                                 | What to do                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One order or staff action failed                                        | Look at the fault. Alone it may be a short interruption                                                                                                                                                                                                   |
| Requests failed within an hour, or took over 1 second                   | Look at the processor and its savings, the disk, and the last release                                                                                                                                                                                     |
| Page refreshes came late                                                | As above. Slow phones alone do not cause this                                                                                                                                                                                                             |
| Tries to order were refused, and none was accepted                      | Order something yourself. A dish or a price may be wrong, or the rules refuse everyone                                                                                                                                                                    |
| The newest change was sent more than 3 minutes ago                      | Wait 5 minutes. It often passes                                                                                                                                                                                                                           |
| Memory, processor or disk was high for 1 hour                           | Find out what uses it with `top` and `du`. If it happens each week, a larger computer is needed, and the product owner decides                                                                                                                            |
| Emergency memory was used                                               | The computer is too small for what it does. Look at staging first                                                                                                                                                                                         |
| The processor's savings are low                                         | The app becomes slow at zero. Stop staging, and tests: `sudo systemctl stop food-staging-app`. The savings come back in quiet hours                                                                                                                       |
| Half of the month's traffic is used                                     | Find out who asks so much                                                                                                                                                                                                                                 |
| The certificate ends soon, or could not be checked                      | `sudo journalctl -u caddy`. Port 80 has to be open, and the web address has to lead to this computer                                                                                                                                                      |
| A daily job has not finished today                                      | It is tried again by itself. If the warning stays, look at the faults                                                                                                                                                                                     |
| Records could not be written                                            | Usually a full disk, or wrong rights on `/var/log/food/live`                                                                                                                                                                                              |
| The file with the opening hours cannot be understood                    | Correct `/etc/food/opening-hours.json`. Until then, the app counts as always open                                                                                                                                                                         |
| A username or more than 10 devices reached the limit of wrong passwords | Ask the person. If it was not them, give them a new password. Many devices at once can be an attack: look at the sign-in records                                                                                                                          |
| Half of the failure time allowed for a month is used                    | Tell the product owner. No risky release until the month is over                                                                                                                                                                                          |
| A version was taken back, or was not installed                          | The words say why. A version that was taken back never returns. Repair it, and release a higher number                                                                                                                                                    |
| The installer cannot ask GitHub                                         | Nothing is lost, and releases wait. Look at GitHub's own status page                                                                                                                                                                                      |
| This morning's report about the backups is missing                      | Look at the records of `food-daily-check` in account 2, Mumbai                                                                                                                                                                                            |
| Today's full backup has not arrived, or is much smaller                 | See the alert about full backups. A much smaller one may mean that information is missing: look before the older ones are deleted                                                                                                                         |
| Files should have been deleted, or old copies could not be deleted      | Look at the records of `food-cleaning`. The promise to remove details within 97 days depends on it, so tell the product owner                                                                                                                             |
| The door program failed, or has not run for 45 minutes                  | Port 22 may still be open. Look at the list of ports in account 1, and close it there                                                                                                                                                                     |
| A port was open that should never be                                    | The door program closed it. Find out who opened it. If nobody did, treat it as a break-in                                                                                                                                                                 |
| Someone used the role `food-builder`                                    | If it was none of the holders, treat it as a break-in: switch off that sign-in first                                                                                                                                                                      |
| A cost warning                                                          | Look at the bill of that account. At $5 in account 2, Amazon takes the right to add backups away, and the alert about changes follows. To give it back, a holder with `food-builder` removes the policy `NoMoreAdding` from the user `food-computer-adds` |

## Going Back

No approval is needed. The two versions before are still on the computer, and no order is lost.

```
sudo food-installer status
sudo food-installer go-back              to the version before
sudo food-installer go-back <version>    to another one that is still there
```

- The version you leave, and every newer one that exists now, is never installed again. Only a higher number can follow.
- The computer's shared settings go back with the version. If that failed, the command says so. Then run `sudo bash /opt/food/live/current/hosting/shared/setup.sh update`.
- If GitHub cannot be asked at that moment, automatic releases wait until it can.
- Database changes are not undone. Each version works with the database of the next one. If a fault **damaged information**, restore to a moment before it.

After a faulty release, the version before returns by itself within about 3 minutes.

## Urgent Repair During Opening Hours

Only if going back does not help.

1. Start from the **live version**, not from `main`: put the branch `urgent` at the commit of the version that `status` shows as live.
2. Make the repair as a pull request to `urgent`. It may not change the database or `hosting/shared`. The computer refuses such a version.
3. Another developer approves it. All checks run.
4. **One** approver releases it: the product owner or the lead developer, and never the person who started the release. This only counts during opening hours, and only when `oneApprovalDuringOpeningHours` is `true` on the computer. It stays `false` until the lead developer has agreed in writing. Until then, both approve.
5. The computer installs it within 5 minutes, and takes it back by itself if the practice order fails.
6. Bring the same repair to `main` with a second pull request. The computer refuses the next normal version if the repair is not in it.
7. The next day, the other approver looks at it, and writes down that they agree, or what has to change. After closing, check it on staging.

## Backups

**A full copy is needed longer.** If the newest finished full copy is more than 4 days old, a holder extends the lock of that copy and of **every** change file after it, in the backup storage of account 2 (`aws s3api put-object-retention`). A lock can only be made longer. Tell the product owner, because removed details then stay longer too.

**Reading a backup** is allowed only for a restore or a practice. Each reading is recorded.

## Replacing a Key

After a break-in, or on the day a holder of the recovery set leaves. For the details key:

1. Make a new key: `openssl rand -base64 32`. Both holders store it, and confirm it to each other.
2. Add it to `/etc/food/live/secrets.json` beside the old one, with a new name, and make it the current one: `"detailsKeys": { "current": "d2", "keys": { "d1": "<old>", "d2": "<new>" } }`
3. `sudo systemctl restart food-live-app`
4. `sudo food-app live lock-again`. It also rewrites the table, so that no trace of the old form stays in it. Do it after closing: orders wait meanwhile.
5. `sudo food-app live check-values`, and compare with the recovery set of both holders.
6. Take the old key out of the file and restart the app. **Keep it in the recovery set for 8 more days,** because older backups still need it.

| Other key                              | How                                                                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Search key                             | The same steps. Wait 7 days between steps 4 and 6, because staff requests are compared with it that long                                        |
| Keys that add backups or send warnings | Make a second key for the same user in account 2, put it in place, restart `food-sender` or `food-live-app`, then delete the old one            |
| PagerDuty                              | Change it on the computer **and** in account 2, Singapore. Then wait for one finished minute check                                              |
| Key that opens backups                 | `restore.ts new-key`. Put the new `age1...` into `/etc/food/backups/settings.json` and restart `food-sender`. Keep the old half for 8 more days |

After a break-in also run `sudo food-app live end-all-sign-ins`, and give all staff new passwords.

## Each Month

The lead developer sends the product owner the figures. The minute check emails the minutes in which it could not order, when the month is over. Save them as a file on the computer, exactly as they stand there:

```
sudo food-app live monthly-figures 2027-01 <file>
```

Every 3 months: a [restore practice](restore.md#practice-every-3-months), one practice alert left untaken for 15 minutes to reach the product owner, and new dollar figures for the cost warnings.
