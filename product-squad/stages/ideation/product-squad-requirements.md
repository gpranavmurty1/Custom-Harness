---
slug: product-squad-requirements
number: 1.2
name: Functional and Non-Functional Requirements
plugin: product-squad
phase: ideation
execution: ALWAYS
condition: Runs after the brief is approved.
lead_agent: aidlc-product-agent
support_agents:
  - aidlc-developer-agent
  - aidlc-design-agent
  - aidlc-quality-agent
mode: inline
reviewer: aidlc-product-lead-agent
review_artifact: product-squad-requirements
reviewer_max_iterations: 2
review_class: advisory
produces:
  - product-squad-requirements
consumes:
  - artifact: product-squad-brief
    required: true
requires_stage:
  - product-squad-brief
sensors:
  - required-sections
  - upstream-coverage
scopes:
  - product-squad-feature
inputs: Approved brief
outputs: product-squad-requirements.md (under this stage's record dir, engine-resolved)
---

# Functional and Non-Functional Requirements

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Derive Requirements

Read `product-squad-brief`. Break it into functional requirements (`FR1`, `FR2`, ...)
and non-functional requirements (`NFR1`, ...). IDs are permanent: never reuse
or renumber one. Keep this exact form, with no hyphen or leading zeros, because
AI-DLC's traceability check only recognizes it.

### Step 2: Make Each One Testable

Give each requirement a priority (Must, Should, Could), the part of the brief it
comes from, and a way to verify it. NFRs need a number or a clear threshold.
Ask the product owner when the brief does not settle something.

### Step 3: Write the Document

Write `product-squad-requirements.md` using its template. List open questions instead of guessing.

### Step 4: Present Completion and Request Approval

Hand completion to stage-protocol.md via
`{{INVOKE}} engine orchestrate report --stage product-squad-requirements --result <outcome>`.
That call owns every lifecycle transition. Never perform one in prose.

Approver: **Product owner**

Name the approver in the approval question. If the person at the keyboard says
they do not hold that role, do not approve. Leave the gate open for the right
person. Offer Approve / Request Changes and STOP for the reply.

## Sensors

Imports: `required-sections`, `upstream-coverage`.

Upstream targets: `product-squad-brief`.

## Learn

When `directive.protocol_modules` lists `learnings`, follow
`stage-protocol-learnings.md`. When the module is absent, skip this step.
