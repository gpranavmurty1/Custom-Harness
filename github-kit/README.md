# GitHub kit

Copy `.github/` into the product repository. It adds:

- **Squad approvals:** a `squad-approvals` status on each pull request. It turns
  green only when the right people have approved, and requests their reviews.
- **Task cards to issues:** merging approved task cards to `main` creates or
  updates one issue per card. GitHub owns status and assignee after that.
- **Templates:** a task form with the six sections, a form for bugs found after
  merge, and a pull request checklist with the numbers the
  [metrics kit](../metrics-kit/README.md) needs.

GitHub emails people about review requests and assignments, depending on each
person's notification settings.

## Set up

1. Put the four GitHub usernames in `.github/squad.json`.
2. Add `.github/CODEOWNERS` containing `/.github/ @developer1 @developer2`.
3. Merge both to `main`, then add a branch ruleset for `main`:
   - Require a pull request with 1 approval, and dismiss stale approvals.
   - Require review from code owners.
   - Require the `squad-approvals` status check.
   - Block force pushes, with no bypass list.
4. Create a Project board. Turn on its auto-add workflow for this repository
   with the filter `is:issue label:task`.

## Who must approve

Every pull request needs one approval from a squad member other than its author.
An author counts as approving their own work only for rows marked *.

| Change | Also needs |
|---|---|
| Anything outside `aidlc/` | The other developer |
| Brief | All four * |
| Requirements, first version | Product owner * |
| Requirements, later changes | Product owner * and a developer * |
| Feasibility, combined test | The other developer |
| Wireframes | Product owner * and designer * |
| Slices | Product owner * and a developer * |
| Delivery plan, task cards | Product owner * |
| Slice review | Product owner * and the other developer |
| Release notes | A developer * |
| Anything labelled `ui` | Designer * |

When the product owner or designer writes something that needs "the other
developer", either developer can approve.

## Solo mode

While one username fills every role, the check passes and says approvals were not
checked, because GitHub does not let authors approve their own pull requests.
Leave the approval and code owner rules out of the ruleset until then too.
Enforcement starts once `squad.json` names a second person. Name all four people
before relying on it, since some changes need two different developers.

## Limits

- The check cannot tell which developer's slice a requirement change affects, so
  either developer's approval counts.
- Editing an issue's text on GitHub does not change the task card. The next
  merge that touches the cards overwrites the edit.

Run the tests with `node --test tests/`.
