---
slug: product-squad-slice-review
number: 3.85
name: Slice Review and Acceptance
plugin: product-squad
phase: construction
execution: ALWAYS
condition: Runs once per slice after its code is generated and tested.
lead_agent: aidlc-quality-agent
support_agents:
  - aidlc-developer-agent
  - aidlc-product-agent
  - aidlc-design-agent
mode: inline
reviewer: aidlc-architecture-reviewer-agent
review_artifact: product-squad-slice-review
reviewer_max_iterations: 2
review_class: advisory
for_each: unit-of-work
produces:
  - product-squad-slice-review
consumes:
  - artifact: product-squad-task-cards
    required: true
  - artifact: code-summary
    required: true
  - artifact: product-squad-requirements
    required: false
  - artifact: product-squad-wireframes
    required: false
requires_stage:
  - code-generation
sensors:
  - required-sections
  - upstream-coverage
scopes:
  - product-squad-feature
inputs: The slice's code summary, tests, task cards and pull request
outputs: product-squad-slice-review.md (under this stage's record dir, engine-resolved)
---

# Slice Review and Acceptance

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Check Against the Cards

For this slice, check every acceptance criterion in `product-squad-task-cards` against the code and
test results. Record pass or fail with evidence. Never mark a criterion as passed
without evidence.

### Step 2: Confirm Peer Review

Ask for the slice's pull request link. If the `gh` command is available, read its
review status. Otherwise ask the developers. The reviewer must not be the author.
An AI review does not count as the peer review.

### Step 3: Record Acceptance

Write `product-squad-slice-review.md` using its template. List any requirement or wireframe changes since
the slice began, and whether the slice covers them.

### Step 4: Present Completion and Request Approval

Hand completion to stage-protocol.md via
`{{INVOKE}} engine orchestrate report --stage product-squad-slice-review --result <outcome>`.
That call owns every lifecycle transition. Never perform one in prose.

Approver: **The developer who did not build the slice, then the product owner. The designer also approves when the slice has UI. The product owner gives the final approval after confirming the others.**

Name the approver in the approval question. If the person at the keyboard says
they do not hold that role, do not approve. Leave the gate open for the right
person. Offer Approve / Request Changes and STOP for the reply.

## Sensors

Imports: `required-sections`, `upstream-coverage`.

Upstream targets: `product-squad-task-cards`, `code-summary`.

## Learn

When `directive.protocol_modules` lists `learnings`, follow
`stage-protocol-learnings.md`. When the module is absent, skip this step.
