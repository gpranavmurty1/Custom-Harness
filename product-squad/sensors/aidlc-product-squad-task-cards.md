---
id: product-squad-task-cards
kind: deterministic
command: bun {{HARNESS_DIR}}/tools/aidlc-sensor-product-squad-task-cards.ts
default_severity: blocking
description: Every task card has all six required sections, each with content
category: document-shape
fire_on: gate
matches: "**/product-squad-task-cards.md"
input_schema:
  output_path: string
  stage_slug: string
output_schema:
  pass: boolean
  findings: string[]
  findings_count: number
timeout_seconds: 10
---

# product-squad-task-cards sensor

Blocks approval of the task cards until every `## TASK-nnn: Title` card has
Business Context, In Scope, Out of Scope, Assumptions, Dependencies and
Acceptance Criteria, and none of them is empty.
