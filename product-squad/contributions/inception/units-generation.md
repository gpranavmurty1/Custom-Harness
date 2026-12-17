---
target: units-generation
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

### Step 1a (product-squad): Slice for two developers

In the product-squad-feature scope, `product-squad-requirements` is the approved requirements document. Use it wherever
this stage refers to `requirements`, and keep its FR and NFR IDs unchanged.

There is no `components.md` or `decisions.md` in that scope. Use "Main Components
and Shared Data" in `product-squad-feasibility` instead, and treat
`product-squad-wireframes` as the mockups. Do not ask for a domain design stage.

List every FR ID from that document in `traceability.json` and give each one a row
in the story map. AI-DLC's check cannot spot an FR left out of both, so compare
the two lists yourself and report any missing ID before asking for approval.

A slice is a Unit. Prefer slices that deliver something a user can see,
can be tested alone, and touch separate files. Keep dependencies few so that two
developers can build at once. Where shared code is unavoidable, put it in an
early slice. Say plainly when work cannot be split safely.

Approvers: the product owner and one developer.
