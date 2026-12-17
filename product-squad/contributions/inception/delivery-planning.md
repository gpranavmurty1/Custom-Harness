---
target: delivery-planning
plugin: product-squad
adds:
  scopes:
    - product-squad-feature
  consumes:
    - artifact: product-squad-requirements
      required: false
    - artifact: product-squad-feasibility
      required: false
fragments:
  - anchor: after-step:1
    order: 100
---

## fragment: after-step:1

### Step 1a (product-squad): One owner per slice

In the product-squad-feature scope, `product-squad-requirements` is the approved requirements document. Use it wherever
this stage refers to `requirements`, and keep its FR and NFR IDs unchanged. Give each slice exactly one developer as owner, and name the other as its
reviewer. Balance the work and avoid leaving either developer blocked. When
asked who builds the slices, recommend **Several teams or people**.

Approver: the product owner.
