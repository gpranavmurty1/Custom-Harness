---
slug: product-squad-wireframes
number: 1.4
name: Wireframes
plugin: product-squad
phase: ideation
execution: ALWAYS
condition: Runs after feasibility. The designer may confirm that existing wireframes need no change.
lead_agent: aidlc-design-agent
support_agents:
  - aidlc-product-agent
mode: inline
reviewer: aidlc-product-lead-agent
review_artifact: product-squad-wireframes
reviewer_max_iterations: 2
review_class: advisory
produces:
  - product-squad-wireframes
consumes:
  - artifact: product-squad-brief
    required: false
  - artifact: product-squad-requirements
    required: true
  - artifact: product-squad-feasibility
    required: true
requires_stage:
  - product-squad-feasibility
sensors:
  - required-sections
  - upstream-coverage
scopes:
  - product-squad-feature
inputs: Requirements, feasibility, existing wireframes
outputs: product-squad-wireframes.md (under this stage's record dir, engine-resolved)
---

# Wireframes

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Review Existing Wireframes

Ask the designer for the current wireframes as image files, Markdown or HTML in
this repository. Figma is not connected in this version, so never claim to have
read or updated a Figma file.

### Step 2: Update or Confirm

Compare the wireframes with `product-squad-requirements` and `product-squad-feasibility`. Work with the designer on any
changes. If none are needed, record that and the reason.

### Step 3: Write the Wireframe Document

Write `product-squad-wireframes.md` using its template: each screen, the requirement IDs it covers,
its states (empty, loading, error) and a change list with reasons.

### Step 4: Present Completion and Request Approval

Hand completion to stage-protocol.md via
`{{INVOKE}} engine orchestrate report --stage product-squad-wireframes --result <outcome>`.
That call owns every lifecycle transition. Never perform one in prose.

Approver: **Product owner, after the designer confirms the wireframes are final**

Name the approver in the approval question. If the person at the keyboard says
they do not hold that role, do not approve. Leave the gate open for the right
person. Offer Approve / Request Changes and STOP for the reply.

## Sensors

Imports: `required-sections`, `upstream-coverage`.

Upstream targets: `product-squad-requirements`, `product-squad-feasibility`.

## Learn

When `directive.protocol_modules` lists `learnings`, follow
`stage-protocol-learnings.md`. When the module is absent, skip this step.
