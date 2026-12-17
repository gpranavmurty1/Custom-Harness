## Roles and approvals

- The squad is one product owner (also delivery manager), one designer and two developers, all remote.
- Name the role that must approve in every approval question. Only that role may approve.
- AI review comes first. It never replaces the human approval.
- The product owner and designer review each other's work.
- Nobody is the only approver of work they led, except the product owner on requirements, the delivery plan and task cards.
- While one person holds every role, they may approve for each role in turn. State which role each approval is for, and that it was not an independent review.
- If an approver is away, their named backup approves. Otherwise the work waits.

## Pull requests

- Every pull request is reviewed and approved by the other developer before merging.
- One slice has one owner and one pull request.

## Task cards

- Every task has Business Context, In Scope, Out of Scope, Assumptions, Dependencies and Acceptance Criteria.
- The GitHub card carries the same sections. GitHub is the source of truth for task status and assignee.

## Change requests

- Once requirements are approved, any change to them starts with a change request. Never edit them silently.
- Write down what changed, why, where it came from, and which requirements, wireframes, slices and tasks it affects.
- The product owner and the developer of each affected slice approve it. The designer also approves when UI changes.
- Pause only the affected slices. Leave merged slices alone and create a new task for the change.
- A change on the Miro board is a proposal. It becomes a requirement only through a change request.

## Sources of truth

- Miro holds early ideas. This project holds approved requirements and wireframes. GitHub holds task status.
- When two sources disagree, show both to the owner and ask. Never overwrite either one silently.

## Public repository

- This repository is public, including the workflow records. Never write secrets, credentials, customer data, personal data or confidential business information into any file.
- Ask before publishing anything to GitHub issues, pull requests or boards.
