---
target: domain-design
plugin: product-squad
adds:
  scopes:
    - product-squad-feature
  consumes:
    - artifact: product-squad-requirements
      required: false
    - artifact: product-squad-feasibility
      required: false
    - artifact: product-squad-wireframes
      required: false
fragments:
  - anchor: after-step:1
    order: 100
---

## fragment: after-step:1

### Step 1a (product-squad): Squad inputs

In the product-squad-feature scope, `product-squad-requirements` is the approved requirements document. Use it wherever
this stage refers to `requirements`, and keep its FR and NFR IDs unchanged. Design only for the stack approved in `product-squad-feasibility`.

Approver: the developer who did not lead this design.
