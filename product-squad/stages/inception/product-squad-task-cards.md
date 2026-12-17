---
slug: product-squad-task-cards
number: 2.95
name: Task Cards
plugin: product-squad
phase: inception
execution: ALWAYS
condition: Runs before any build work so that every task is defined the same way.
lead_agent: aidlc-delivery-agent
support_agents:
  - aidlc-product-agent
  - aidlc-developer-agent
mode: inline
reviewer: aidlc-product-lead-agent
review_artifact: product-squad-task-cards
reviewer_max_iterations: 2
review_class: advisory
produces:
  - product-squad-task-cards
consumes:
  - artifact: product-squad-requirements
    required: true
  - artifact: product-squad-wireframes
    required: false
  - artifact: unit-of-work
    required: true
  - artifact: unit-of-work-dependency
    required: false
  - artifact: bolt-plan
    required: false
requires_stage:
  - delivery-planning
sensors:
  - required-sections
  - upstream-coverage
  - product-squad-task-cards
scopes:
  - product-squad-feature
  - product-squad-fix
inputs: Requirements, wireframes, slices and delivery plan when produced
outputs: product-squad-task-cards.md (under this stage's record dir, engine-resolved)
---

# Task Cards

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Break Work into Tasks

Split each slice (AI-DLC calls it a Unit) into tasks a developer can finish in
about a day or two. If this workflow has no slices, write one card for the fix,
based on the request.

### Step 2: Write the Cards

Write all cards to `product-squad-task-cards.md`. Every card uses exactly this shape, and no section
may be empty. Write `None` when there is genuinely nothing to say:

```markdown
## TASK-001: Short title

Slice: <unit name, or none>
Owner: <developer's GitHub username, or unassigned>
Requirements: <FR/NFR IDs, or none>

### Business Context
### In Scope
### Out of Scope
### Assumptions
### Dependencies
### Acceptance Criteria
```

Write acceptance criteria as checkable statements. Dependencies name task IDs or
outside factors. Use no other level-two headings in this file.

### Step 3: Explain How Cards Reach GitHub

If `.github/workflows/task-cards.yml` exists, tell the product owner that merging
the approved cards to `main` creates one public GitHub issue per card. Do not
create issues yourself. GitHub then owns each task's status and assignee, so never
copy either back into this file.

If that workflow is missing, say the cards stay in this project until the squad's
GitHub kit is added.

### Step 4: Present Completion and Request Approval

Hand completion to stage-protocol.md via
`{{INVOKE}} engine orchestrate report --stage product-squad-task-cards --result <outcome>`.
That call owns every lifecycle transition. Never perform one in prose.

Approver: **Product owner**

Name the approver in the approval question. If the person at the keyboard says
they do not hold that role, do not approve. Leave the gate open for the right
person. Offer Approve / Request Changes and STOP for the reply.

## Sensors

Imports: `required-sections`, `upstream-coverage`, `product-squad-task-cards`.

Upstream targets: `product-squad-requirements`, `unit-of-work`.

## Learn

When `directive.protocol_modules` lists `learnings`, follow
`stage-protocol-learnings.md`. When the module is absent, skip this step.
