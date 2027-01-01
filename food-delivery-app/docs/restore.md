# Bringing the App Back

For a destroyed or broken-into computer, or when a mistake has to be undone. Either holder of the recovery set can do this alone, with nothing but this page and their own copy of the set. The target is 4 hours after the alert (NFR4.3). The steps need about 3.

**First:** tell the product owner and the other developers. The restaurant takes orders by phone, and writes them on the paper list.

**If someone broke in,** change nothing on the old computer and do not repair it. Restore to a moment before the break-in, and use new keys afterwards ([repair.md](repair.md#replacing-a-key)).

| Step                                                      | Planned    |
| --------------------------------------------------------- | ---------- |
| 1. New computer, and the setup script                     | 60 minutes |
| 2. Secrets, and their check values                        | 15 minutes |
| 3. Full copy and later changes                            | 45 minutes |
| 4. Start, closed to visitors, and read one restored order | 10 minutes |
| 5. Move the numbers forward, end all sign-ins             | 5 minutes  |
| 6. Remove old details again                               | 5 minutes  |
| 7. Tell the administrator from when orders may be missing | 10 minutes |
| 8. Place one order and deliver it                         | 10 minutes |
| 9. Web address, and open                                  | 20 minutes |

Write down when each step ends.

## 1. The New Computer

**Account 1 still works.** With the role `food-builder`, run the template of account 1 again with one more parameter, `ComputerName=food-app-2` (or the next free number). See [hosting.md](hosting.md#2-account-1-the-computer-and-its-door). Read the change set first. It has to **add** a computer and move the fixed address to it. The old computer stays, and still costs money, until someone deletes it.

**Account 1 is lost.** Use any new account, run the same template there, and note the new internet address for step 9.

Then open the door and put a package in place, as in [hosting.md](hosting.md#4-the-computer). Take the newest version whose release both approvers approved. Step 3 shows which version really ran.

## 2. The Secrets

1. Put the files from the recovery set into `/etc/food`, also `backups/secrets.json`, and run `setup.sh new` until it finishes.
2. **Check that nothing sends backups yet.** Both words have to be `inactive`. The setup script leaves them off, because a copy of the empty database would otherwise become the newest one:

   ```
   systemctl is-active food-sender food-installer.timer
   ```

3. Compare the check values with the recovery set. This needs no database: `sudo food-app live check-values`

If a value differs, stop. With the wrong key, customers' details cannot be read.

## 3. The Database

The keys for reading backups are for this visit only. Get short-lived ones with your own sign-in for account 2, on your own computer:

```
aws sts get-session-token --profile food-2 --serial-number <your second proof> --token-code <its code>
```

Prepare this text, each part on a line of its own:

```
{
"backups": "<output BackupStorage>",
"region": "ap-south-1",
"key": "AGE-SECRET-KEY-...",
"amazonKeyId": "<AccessKeyId>",
"amazonSecretKey": "<SecretAccessKey>",
"amazonSessionToken": "<SessionToken>"
}
```

On the new computer, `stty -echo` hides what you paste. Paste the text, press Enter, then Ctrl and D.

```
RESTORE="/opt/food/live/current/node/bin/node /opt/food/live/current/dist/program/hosting/backups/restore.js"
stty -echo; sudo -u postgres $RESTORE list; stty echo
stty -echo; sudo -u postgres $RESTORE fetch /var/lib/postgresql/18/restored; stty echo
```

`list` shows the full copies with their sizes. **Look at the newest one before you go on.** It has to be from before the fault, and about as large as the ones before it. A much smaller one does not hold the real database. `fetch` takes the newest one and everything after it, and says which one it took. To stop at a moment **before** a mistake or a break-in, add it: `fetch <folder> 2027-01-04T19:42:00+05:30`.

Put the database in the place of the empty one:

```
sudo systemctl stop postgresql@18-live
sudo mv /var/lib/postgresql/18/live /var/lib/postgresql/18/empty
sudo mv /var/lib/postgresql/18/restored/database /var/lib/postgresql/18/live
sudo systemctl start postgresql@18-live
sudo -u postgres psql --cluster 18/live -c 'SELECT pg_is_in_recovery()'
```

Repeat the last line until it says `f`. If it does not start, look at the end of the file in `/var/lib/postgresql/18/live/log`.

Then give the installer its memory back, **before** the first version is started. It names the version that ran, and those that were taken back:

```
sudo food-installer load-memory /var/lib/postgresql/18/restored/installer-memory.json
```

Now delete the folder with the changes. It holds customers' details:

```
sudo rm -r /var/lib/postgresql/18/restored /var/lib/postgresql/18/empty
```

## 4. Start, and Read One Order

1. `sudo food-app live create-temporary-staff` closes the app to visitors, and shows two passwords once.
2. `sudo food-installer start-version <the version that ran>`
3. Not in a practice: `sudo systemctl enable --now food-sender`. From now on, changes are backed up again, and a new full copy is made at once.
4. Look at the app through the computer, because visitors see only the plain page. Add the line `127.0.0.1 <web address>` to `/etc/hosts` on the new computer. On your own computer, run `ssh -D 1080 <you>@<internet address>`, and set `localhost:1080` as the SOCKS 5 proxy of a browser, which also looks up names there.
5. The browser needs a certificate. If the internet address is new, do the first part of step 9 now. Visitors still see only the plain page.
6. Sign in as the temporary administrator, open an order from before the fault, and check that its **name and address can be read**. If not, a key is wrong. Go back to step 2.

## 5. Numbers and Sign-ins

```
sudo food-app live move-numbers-forward 1000
sudo food-app live end-all-sign-ins
```

Numbers that were given out after the last backup are never given a second time.

## 6. Remove Old Details Again

Details of orders that finished more than 90 days ago may have come back with the copy. **Until U6, nothing has been removed yet, so there is nothing to do.** U6 brings the daily removal, which also does this step. Before U6, no order may reach 90 days with real details in it.

## 7. Tell the Administrator

Look up the time of the last order in the list. Call the administrator: "Orders after this time may be missing. Compare them with your paper list." Changes from the last 5 minutes before the fault may be lost.

## 8. One Order From Beginning to End

Place an order with made-up details. Sign in again as temporary administrator, and move it to "Kitchen told". Assign the temporary rider, and deliver it as that rider. Write down its number and tell the administrator that it was a test. A page for marking test orders does not exist yet.

## 9. Open Again

1. Only if the internet address is new: a holder changes `ComputerAddress` in account 2. Phones learn of it within about 5 minutes, and the certificate comes by itself.
2. Take the line out of `/etc/hosts`.
3. Check from outside that only the ports 80 and 443 answer, for both kinds of internet address.
4. Open:

   ```
   sudo food-app live remove-temporary-staff
   sudo food-app live open-to-visitors
   sudo systemctl enable --now food-installer.timer food-staging-hours.timer
   ```

5. Tell the administrator that orders are possible again. Everyone signs in again.
6. Check that a new full backup arrives. **Last of all:** `sudo food-installer releases on`

Within a day, write down what happened, how long each step took, and what was lost. After a break-in, also follow the plan in Incident Response.

## Practice, Every 3 Months

The two holders take turns. Nothing on the live computer, its address or its backups is changed. After launch, the copy holds **real** details, so the practice computer is protected like the live one, sends nothing to anyone, and is deleted the same day.

What is different:

| Step | In a practice                                                                                                                                                                                                                                                                                                                                                                       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Do **not** use the template. With the role `food-builder`, rent a separate computer named `practice` in Mumbai, of the same size and system. Open ports 80 and 443 for everyone, and port 22 for your own internet address only, for both kinds of address                                                                                                                          |
| 2    | In `web-server.env` and `live/settings.json`, use the address `practice.<web address>`. Set `"environment": "staging"`, `"alerts": null`, `"senderStateFile": null` and `"watchComputer": false`. In `live/secrets.json`, set `"alerts": null`. **Never put the live key for adding backups on it.** Write made-up words into `backups/secrets.json`, and never start `food-sender` |
| 4    | Leave out `food-sender`                                                                                                                                                                                                                                                                                                                                                             |
| 9    | Set `PracticeAddress` in account 2, instead of `ComputerAddress`. Leave out `releases on`                                                                                                                                                                                                                                                                                           |

At the end, write down:

- the time for each step, and together
- the last order found, and how many minutes before the practice it was placed
- whether a restored order's details could be read
- whether the check values were the same
- the result of the look at the ports from outside

Then delete the practice computer and its disk, and set `PracticeAddress` back to nothing. Correct this page wherever it was wrong.
