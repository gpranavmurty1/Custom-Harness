---
target: build-and-test
plugin: product-squad
adds:
  scopes:
    - product-squad-feature
    - product-squad-fix
  consumes:
    - artifact: product-squad-requirements
      required: false
    - artifact: product-squad-task-cards
      required: false
fragments:
  - anchor: after-step:1
    order: 100
---

## fragment: after-step:1

### Step 1a (product-squad): Combined check

Test the slices together, including the points where they meet. Check for known
vulnerable dependencies and committed secrets. Trace results to the IDs in `product-squad-requirements`
and `product-squad-task-cards` where present.

Approver: the developer who did not lead this testing.
