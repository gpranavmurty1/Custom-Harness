---
slug: product-squad-release
number: 4.9
name: Release
plugin: product-squad
phase: operation
execution: ALWAYS
condition: Runs once after the combined build and test passes.
lead_agent: aidlc-pipeline-deploy-agent
support_agents:
  - aidlc-developer-agent
  - aidlc-product-agent
mode: inline
reviewer: aidlc-architecture-reviewer-agent
review_artifact: product-squad-release-notes
reviewer_max_iterations: 2
review_class: advisory
produces:
  - product-squad-release-notes
consumes:
  - artifact: build-test-results
    required: true
  - artifact: product-squad-task-cards
    required: false
  - artifact: product-squad-slice-review
    required: false
requires_stage: []
sensors:
  - required-sections
  - upstream-coverage
scopes:
  - product-squad-feature
  - product-squad-fix
inputs: Combined test results, slice reviews, task cards
outputs: product-squad-release-notes.md (under this stage's record dir, engine-resolved)
---

# Release

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Check Readiness

Confirm the combined tests and security checks passed, every slice is accepted, and
every pull request is merged after peer review. List anything outstanding.

### Step 2: Write the Release Notes

Write `product-squad-release-notes.md` using its template. Include what changed for users, the deployment
steps for the chosen stack, how to check the release worked, and how to roll back.

### Step 3: Leave Deployment to a Person

Do not deploy, merge or tag as part of this stage. After approval, a developer runs
the deployment, or explicitly asks for help with each step.

### Step 4: Present Completion and Request Approval

Hand completion to stage-protocol.md via
`{{INVOKE}} engine orchestrate report --stage product-squad-release --result <outcome>`.
That call owns every lifecycle transition. Never perform one in prose.

Approver: **One developer**

Name the approver in the approval question. If the person at the keyboard says
they do not hold that role, do not approve. Leave the gate open for the right
person. Offer Approve / Request Changes and STOP for the reply.

## Sensors

Imports: `required-sections`, `upstream-coverage`.

Upstream targets: `build-test-results`.

## Learn

When `directive.protocol_modules` lists `learnings`, follow
`stage-protocol-learnings.md`. When the module is absent, skip this step.
