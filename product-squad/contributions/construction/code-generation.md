---
target: code-generation
plugin: product-squad
adds:
  scopes:
    - product-squad-feature
    - product-squad-fix
  consumes:
    - artifact: product-squad-requirements
      required: false
    - artifact: product-squad-feasibility
      required: false
    - artifact: product-squad-wireframes
      required: false
    - artifact: product-squad-task-cards
      required: false
fragments:
  - anchor: after-step:1
    order: 100
---

## fragment: after-step:1

### Step 1a (product-squad): Build from the task cards

Read the cards for this work in `product-squad-task-cards`. Build what is In Scope and nothing listed as
Out of Scope. Every acceptance criterion needs a test, or a stated reason why it
cannot be automated. Where present, `product-squad-requirements` replaces `requirements` and `product-squad-wireframes`
replaces `mockups`. If a requirement has changed since approval, stop and follow
the squad's change request rule.

The slice owner approves the plan. The other developer reviews the pull request.
