---
slug: product-squad-feasibility
number: 1.3
name: Technical Feasibility
plugin: product-squad
phase: ideation
execution: ALWAYS
condition: Runs after requirements are approved.
lead_agent: aidlc-developer-agent
support_agents:
  - aidlc-architect-agent
  - aidlc-aws-platform-agent
  - aidlc-devsecops-agent
mode: inline
reviewer: aidlc-architecture-reviewer-agent
review_artifact: product-squad-feasibility
reviewer_max_iterations: 2
review_class: advisory
produces:
  - product-squad-feasibility
consumes:
  - artifact: product-squad-brief
    required: true
  - artifact: product-squad-requirements
    required: true
requires_stage:
  - product-squad-requirements
sensors:
  - required-sections
  - upstream-coverage
scopes:
  - product-squad-feature
inputs: Approved brief and requirements
outputs: product-squad-feasibility.md (under this stage's record dir, engine-resolved)
---

# Technical Feasibility

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Assess Each Requirement

Read `product-squad-requirements`. Rate each requirement feasible, feasible with risk, or not feasible
as written, with the reason. Suggest an alternative for anything not feasible.

### Step 2: Recommend a Tech Stack

The team has not chosen a stack. Compare two or three realistic options against the
requirements, the team's skills, running cost and how well they let two developers
work in parallel. Recommend one. Ask the developers about skills; do not assume.

### Step 3: Outline Main Components and Shared Data

This workflow has no separate design stage, so agree the outline here. Keep it to
one page. List each main component and what it is responsible for, the data more
than one component uses and which component owns it, and how components talk to
each other. Slicing relies on this to keep the two developers' work apart.

### Step 4: Write the Assessment

Write `product-squad-feasibility.md` using its template. Name the developer who led it, so that the
other developer can approve it.

### Step 5: Present Completion and Request Approval

Hand completion to stage-protocol.md via
`{{INVOKE}} engine orchestrate report --stage product-squad-feasibility --result <outcome>`.
That call owns every lifecycle transition. Never perform one in prose.

Approver: **The developer who did not lead this assessment**

Name the approver in the approval question. If the person at the keyboard says
they do not hold that role, do not approve. Leave the gate open for the right
person. Offer Approve / Request Changes and STOP for the reply.

## Sensors

Imports: `required-sections`, `upstream-coverage`.

Upstream targets: `product-squad-brief`, `product-squad-requirements`.

## Learn

When `directive.protocol_modules` lists `learnings`, follow
`stage-protocol-learnings.md`. When the module is absent, skip this step.
