# Setting Up the Hosting

These steps set up the rented computer, the backups and the alerts, once. Two people do them together: a **holder** of the recovery set (the lead developer or the senior developer in Pune), and the product owner for the accounts and the web address.

**None of this has been run yet.** The files were only read by automatic tests. The first time through, expect to correct something, and correct it here too.

This repository is public. Never write a password, key, internet address, account number, phone number or email address of ours into it.

## Needed First

| What                                                                                                                                | Who                                             |
| ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Written agreement of the lead developer to the hosting design, and to one approval for urgent repairs                               | Lead developer                                  |
| Two separate Amazon accounts, each with a payment method, a second proof of identity on the main sign-in, and no access keys for it | Product owner                                   |
| Agreement that a part of the restaurant's address can be handed over (four NS lines)                                                | Product owner, with whoever manages the address |
| Both holders have accepted the recovery set, and have a password manager with a second proof                                        | Both holders                                    |
| PagerDuty tried out with all four phones, in India and Australia, and its terms for business use read                               | Lead developer                                  |
| Everything in [Before the First Pull Request With Code](checks-by-hand.md#before-the-first-pull-request-with-code)                  | Product owner                                   |

On the holder's own computer: this repository, Node 26, and Amazon's command line program, signed in with a second proof. Use one profile for each account. They are called `food-1` and `food-2` below.

## 1. Make the Recovery Set

On the holder's own computer, never on the rented one:

```
npm ci
node hosting/backups/restore.ts new-key       the two halves of the key for backups
openssl rand -base64 32                       run twice: details key and search key
```

Nothing of this is saved by the program. Put it straight into the password manager, and hand the other holder a copy in person. The set holds:

- the half of the backup key that **opens** (`AGE-SECRET-KEY-...`), and the half that locks (`age1...`, not a secret)
- the files `live/secrets.json` and `backups/secrets.json` from step 4
- the settings files from step 4, because the web address and the storages are named in them
- the holder's own sign-ins for both accounts and for GitHub
- the check values of the keys, which `sudo food-app live check-values` shows later

## 2. Account 1: The Computer and Its Door

Build the small programs, then look at what would change before it happens:

```
npm run build:small-programs
aws cloudformation package --profile food-1 --region ap-south-1 --template-file hosting/account-1.json \
  --s3-bucket <a private storage of account 1 for this> --use-json --output-template-file .local/account-1.json
aws cloudformation deploy --profile food-1 --region ap-south-1 --template-file .local/account-1.json \
  --stack-name food-app --capabilities CAPABILITY_NAMED_IAM --no-execute-changeset \
  --parameter-overrides Developer1Email=<...> Developer2Email=<...> Developer3Email=<...> \
  ProductOwnerEmail=<...> AlarmAccess=<PagerDuty's address for Amazon CloudWatch>
```

Read the change set in Amazon's console, and run it there. Then:

1. Everyone confirms the emails from Amazon. Until then, no warning reaches them.
2. Make one user for each developer and holder, in the groups `food-developers` and `food-holders`. Each sets a password and a second proof at the first sign-in.
3. Write down the output `Address` for the next step. It is the computer's internet address.

The very first time, there is no holder with rights yet, so the main sign-in of the account is used. Afterwards, holders use the role `food-builder`. It lasts 1 hour, and everyone gets an email when it is used.

## 3. Account 2: Backups, Address and Alerts

The same template is used twice, in Mumbai and in Singapore. Package it for each region with a storage in that region.

```
aws cloudformation package --profile food-2 --region <region> --template-file hosting/account-2.json ...
aws cloudformation deploy --profile food-2 --region <region> --stack-name food-safety ... \
  --parameter-overrides WebAddress=<the app's address> ComputerAddress=<from step 2> \
  RepairSteps=<web address of docs/repair.md> AlarmAccess=<...> <the four emails>
```

Regions: `ap-south-1` first, then `ap-southeast-1`. Leave `SecurityRecordDays` at 8 until the privacy adviser has answered. A longer time cannot be shortened afterwards, because the storage is locked.

Then, by hand:

1. Give the four lines from the output `LinesForTheRestaurantsProvider` to whoever manages the restaurant's address.
2. Make one access key each for the two users of the computer: the one that only adds files, and the one that only sends warnings. They are created by the template without keys, so that no key appears in it.
3. In Singapore, save PagerDuty's key as `/food/pagerduty-key`, of the kind SecureString. Until it is there, the minute check does not count as finished, and Amazon's alarm rings.
4. In Singapore, set `/food/opening-hours`. Until then, alerts ring at any time.

Opening hours look like this, with an empty list for a closed day, and at most three times a day:

```
{ "sunday": [{ "opens": "12:00", "closes": "23:00" }], "monday": [], "tuesday": [], "wednesday": [],
  "thursday": [], "friday": [], "saturday": [] }
```

They are kept in **two places** until U3: here, and in `/etc/food/opening-hours.json` on the computer. Always change both.

## 4. The Computer

### Compare the Keys of the Programs First

`hosting/shared/setup.sh` installs PostgreSQL, the web server Caddy and GitHub's program from their makers. It stops when a maker's key is not the one written in the script. On 31 December 2026 the fingerprints of PostgreSQL and GitHub were compared once with their makers' pages. GitHub's is the new key, because its old one expired in September 2026. **The fingerprint of Caddy could not be compared**, because its page does not show one. Before the first run, compare each with the maker's own page, by two people, from two different connections:

| Program          | Where its maker shows the fingerprint                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| PostgreSQL       | The page about its Ubuntu packages, on postgresql.org                                            |
| Caddy            | Not on its page about installing. Ask its makers, or compare the key itself from two connections |
| GitHub's program | The page about installing it on Linux, in the repository `cli/cli`                               |

### The First Visit

1. Open the door for your own internet address: `aws lambda invoke --profile food-1 --region ap-south-1 --function-name food-door --cli-binary-format raw-in-base64-out --payload '{"open":"<your address>"}' .local/answer.txt`
2. Sign in as `ubuntu` with the first key, which Lightsail lets you download once. This key stops working at the end of the setup. **Keep this visit open until a second visit with your own account has worked.**

### Put the First Package in Place

The computer has no version yet, so it cannot fetch one by itself. A holder does it once, by hand. The files are at the version's release on GitHub.

1. On your own computer, check that GitHub's own steps made the package. It has to say that the check succeeded:

   ```
   gh attestation verify package.tar.gz --bundle package.proof.json --repo <owner/name> \
     --signer-workflow <owner/name>/.github/workflows/build.yml --source-ref refs/heads/main \
     --deny-self-hosted-runners
   ```

2. Copy `package.tar.gz` to the computer with `scp`, and compare `sha256sum package.tar.gz` on both sides.
3. On the computer, with the version's number instead of `<version>`:

   ```
   sudo install -d /opt/food/live/versions/<version>
   sudo tar --extract --gzip --no-same-owner --no-same-permissions --file package.tar.gz \
     --directory /opt/food/live/versions/<version>
   sudo ln -s versions/<version> /opt/food/live/current
   sudo bash /opt/food/live/current/hosting/shared/setup.sh new
   ```

The script makes the accounts and folders, and then stops at the first file that is missing. That is expected. Put the files below in place and run it again. It is safe to run as often as needed.

### The Holders' Files

All are in `/etc/food`. Secrets may be readable by nobody else, and the script sees to that. Settings are not secret, so that the programs can read them: `sudo chmod 644`.

| File                      | What is in it                                                                                                                                                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web-server.env`          | One line each: `LIVE_ADDRESS`, `STAGING_ADDRESS`, `STAGING_USER`, `STAGING_PASSWORD_HASH`, `RESTAURANT_NAME`, `RESTAURANT_PHONE`. Put each value between single quotes. `caddy hash-password` makes the hash, after the programs are installed |
| `live/settings.json`      | Like `settings.example.json`, with the values below                                                                                                                                                                                            |
| `live/secrets.json`       | See below                                                                                                                                                                                                                                      |
| `staging/settings.json`   | `settings.example.json`, with our own address                                                                                                                                                                                                  |
| `staging/secrets.json`    | Like the live one, but with **different** keys, and `"alerts": null` together with `"alerts": null` in its settings, or an access of its own                                                                                                   |
| `backups/settings.json`   | `hosting/backups/settings.example.json`, with the outputs `BackupStorage` and `SecurityRecordStorage` of account 2, and `lockFor` from step 1                                                                                                  |
| `backups/secrets.json`    | `amazonKeyId` and `amazonSecretKey` of the user that only adds files                                                                                                                                                                           |
| `installer/settings.json` | `{ "repository": "<owner/name>", "hasRealCustomers": false, "oneApprovalDuringOpeningHours": false }`. The last one stays `false` until the lead developer has agreed in writing                                                               |
| `opening-hours.json`      | The same hours as in account 2                                                                                                                                                                                                                 |
| `developers/<name>.pub`   | One public key for each developer. The file's name becomes the account's name. Removing a file and running `setup.sh update` takes the access away                                                                                             |

Live settings that differ from the example:

```
"environment": "live", "port": 4100, "pagesFolder": "/opt/food/live/current/dist/pages",
"recordsFolder": "/var/log/food/live", "stateFolder": "/var/lib/food/live",
"secretsFile": "/etc/food/live/secrets.json", "senderStateFile": "/var/lib/food/sender/state.json",
"watchComputer": true
```

`live/secrets.json`:

```
{ "databaseAddress": "postgresql:///food?host=/var/run/postgresql&port=5432&user=food-live",
  "detailsKeys": { "current": "d1", "keys": { "d1": "<details key>" } },
  "searchKeys": { "current": "s1", "keys": { "s1": "<search key>" } },
  "alerts": { "pagerDutyKey": "<...>", "warningsTopic": "<output WarningList>",
              "amazonKeyId": "<user that only sends warnings>", "amazonSecretKey": "<...>" } }
```

The live app reaches its database without a password: PostgreSQL lets the account `food-live` in, and only on this computer.

### The Databases

After the script has finished once, make an empty database for live and one for staging:

```
sudo -u postgres createuser --cluster 18/live food-live
sudo -u postgres createdb --cluster 18/live --owner food-live food
sudo systemctl start postgresql@18-staging
sudo -u food-staging createdb --cluster 18/staging food
sudo -u food-staging psql --cluster 18/staging food        then type: \password food-staging
```

Staging's `databaseAddress` is `postgresql://food-staging:<that password>@localhost:5433/food`. Use letters and digits only in that password.

## The First Version

1. `sudo food-installer start-version <version>` fetches the same version again. It checks GitHub's proof of the package and of the release note, and asks for a practice order after the start. This command does **not** count the approvals, because a person chooses the version. So look at GitHub that both approvers have approved the release.
2. `sudo food-installer status` has to show the version as live. Automatic releases are off.
3. Start the backups, the releases and staging's hours. The setup script leaves them off on purpose, because a restore must not begin with a backup of an empty database:

   ```
   sudo systemctl enable --now food-sender food-installer.timer food-staging-hours.timer
   ```

4. **Check that a change really arrives.** After 3 minutes, `sudo journalctl -u food-sender -n 20` shows no fault, and account 2 shows a new file below `changes/` in the backup storage.
5. `sudo food-app live check-values`, and write the values into the recovery set.
6. Set the restaurant's name and number: `sudo food-app live set-restaurant "<name>" <10 digits>`
7. Create the first staff, see below.
8. Do the checks in [checks-by-hand.md](checks-by-hand.md), at least those for "before U1 is finished".
9. Check that a full backup arrives after 5:15 the next morning.
10. Only then: `sudo food-installer releases on`

Staging follows by itself within 5 minutes of the newest version on `main`. After checking it there, a developer notes the result for exactly that package. `status` shows the package's check value:

```
sudo food-installer staging-pass <check value of the package> passed
```

## Staff

Only developers can do this, on the computer (BR1.11). Pages for it come with U5.

| What                                  | Command                                                               |
| ------------------------------------- | --------------------------------------------------------------------- |
| Create someone                        | `sudo food-app live create-staff <username> administrator` or `rider` |
| New password. Ends all their sign-ins | `sudo food-app live reset-password <username>`                        |

The password is shown **once**. Hand it over in person or by phone, never in a message or an email. A username has 3 to 40 characters and is never used twice. Close the window afterwards.

`sudo food-app live` without a command lists all commands. For staging, write `staging` instead of `live`.

## Later Changes

- **Settings in `hosting/shared`** reach the computer with a live release, and go back with it.
- **The templates** never change by themselves. A holder runs steps 2 and 3 again, reads the change set, and runs it.
- **Real customers:** when both approvers allow them, set `hasRealCustomers` to `true` in `installer/settings.json`. From then on, staging is off while customers may order.
