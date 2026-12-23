# Metrics kit

Writes a delivery report every Monday at 09:00 India time, from the pull requests
merged in one repository over the last 7 and 28 days. It only reads that
repository. Reports are saved in `reports/`, in the repository the kit runs from.

**Run it from a private repository.** The report describes how the team works, and
the product repository is public.

## What it measures

| Metric | How it is worked out |
|---|---|
| Stories completed | Issues labelled `task` that a merged pull request closed. A story split over several pull requests counts once |
| PR wait time | From ready for review to the first review by another person |
| Review rounds | Times changes were requested. Two requests on the same commit are one round |
| PR size | Lines added and deleted, without the files listed under `ignore` |
| Rework rate | Lines changed in commits after the first review, divided by PR size. It can pass 100% |
| First-time CI pass rate | Pull requests whose first finished CI run passed. Re-runs do not hide a failure |

The report shows medians, so one unusual pull request does not distort them. It
names no people. Use it to follow the team's trend, not to compare individuals.

## Set up

1. Create a private repository and copy everything in this folder into it,
   including `.github/`.
2. Check `metrics.json`: the repository to measure, and the file name of its test
   workflow (`ciWorkflow`). There is no CI pass rate until that workflow exists.
3. In the product repository, create the labels:

   ```bash
   gh label create in-progress --color fbca04 --description "Work has started"
   gh label create no-metrics --color cccccc --description "Leave out of the metrics"
   ```

4. Add `no-metrics` to pull requests that would distort the numbers, such as the
   one that adds AI-DLC itself.
5. Run **Weekly metrics** once from the Actions tab to check it.

If the product repository becomes private, add a `METRICS_TOKEN` secret: a
fine-grained token with read access to its contents, issues, pull requests and
actions.

To run it on your own computer, from this folder:

```bash
GITHUB_TOKEN=$(gh auth token) node scripts/metrics.mjs
```

## Start recording now

The report does not use these yet, but they cannot be recreated later.

| When | What to do | Needed for |
|---|---|---|
| Before starting a task | Comment `Estimate without AI: 6 hours` on its issue | Net time saved |
| Starting a task | Add the `in-progress` label | Lead time |
| Opening a pull request | Write `Closes #12`, and fill in the re-prompts | Stories, regenerations |
| Reviewing | Fill in your minutes in the pull request | Review load |
| Finding a bug after merge | Open a bug issue that names the original task | Escaped defects |
| Committing AI-assisted work | Keep the `Co-Authored-By` line | AI code churn |

Put the estimate in a comment, not in the issue text. Task cards overwrite the text.
The pull request fields and the bug form come from [github-kit](../github-kit/README.md).

## Limits

- Pull requests opened by bots, and reviews by bots, are left out.
- Waits only appear once a pull request merges, so one that is still stuck does not
  show yet.
- Rework is unknown when a force push removes the reviewed commit. Add new commits
  after a review instead.
- Only pull requests merged into the default branch count.

Run the tests with `node --test tests/`.
