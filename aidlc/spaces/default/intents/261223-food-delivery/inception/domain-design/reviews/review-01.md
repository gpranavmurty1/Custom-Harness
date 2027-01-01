## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-24T05:12:55Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261223-food-delivery/inception/domain-design/components.md > Component Catalogue, depends_on of Menu, RestaurantSettings and Ordering; decisions.md > ADR-007 | A person who has been removed, or whose password was reset, may keep their access. ADR-007 says each block checks the person itself, and that nothing may rely on an old sign-in for more than 1 minute. But Menu, RestaurantSettings and Ordering never ask Staff anything: only the staff website and Delivery do. As drawn, those three blocks can only trust what the website passes along, so a removed administrator could still read customers' names and addresses or change the menu (AC5.7.3, AC5.8.1). | Show how every block that checks a person finds out that the sign-in is still valid. For example, add "asks Staff" from Menu, RestaurantSettings and Ordering (this creates no circle, because Staff asks nobody), or name one shared check in front of all blocks. Update the diagram, the tables and ADR-007 to match. | New |
| R-02 | Major | aidlc/spaces/default/intents/261223-food-delivery/inception/domain-design/components.md > What This Changes in Earlier Documents (Q1 row and the note below the table); decisions.md > ADR-006 | Letting old orders be corrected at any time has effects the design does not settle. (1) "Not delivered yet" turns the order back into "On its way". It then returns to a rider's list and the customer's status page, although AC3.6.1 expects the customer's details to be there and they are erased after 90 days. (2) If the order is then marked "Delivered" again today, the design keeps only the new time, so the cash and the success count move to today. The note says the earlier day's total changes, but the money would not return to that day. | Decide what correcting an order from an earlier day does. For example, change the result directly without reopening the delivery, keep the original delivery day for cash and counts, and say whether correction is allowed once details are erased. Record the choice and add a check for it. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261223-food-delivery/inception/domain-design/components.md > Delivery and Ordering entries; decisions.md > ADR-006 | The history may miss rider changes. Ordering owns the history, and Delivery only asks Ordering to move an order to its next step. Changing a rider does not move the step, so nothing says it is recorded, or which riders were involved. This matters most after pickup, when it decides who holds the cash. | State that Delivery sends every assignment and rider change to Ordering's history, including which rider. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261223-food-delivery/inception/domain-design/components.md > Ordering and Delivery behaviour; How an Order Moves Through the Blocks, last row | Two people changing the rider at once is not protected. The clash rule compares the order's step, and a rider change leaves the step the same. A second administrator with an old screen could silently replace the first choice (MC12). | Say that a rider change also names the rider it expects to replace, and is refused if that has changed. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261223-food-delivery/inception/domain-design/components.md > What This Changes in Earlier Documents (Q3 row) | The list of affected places for the new reason "Problem on our side" leaves out the administrator's "Not delivered" pop-up, which interaction-spec.md still describes with two reasons (also MC2 and screen A2). Your answer was that administrators can choose it too. | Add the administrator's pop-up, A2 and MC2 to the affected list. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261223-food-delivery/inception/domain-design/decisions.md > ADR list | Two privacy choices have no recorded reasoning. The "viewing key" lets the ordering phone open an order, including the address, with nothing typed. That is a way in that NFR7 does not list, and nothing says when it stops working. The design also does not say which block keeps personal details encrypted when stored (NFR8). | Add a short decision for the viewing key (alternatives, and when it stops working), and note that stored customer details must be encrypted, with the method chosen in a later step. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| None listed for this stage | Not run | The traceability check was reported as already passed. A reading of the component list by hand found no circular dependency. |

### Summary

The division into blocks is clear, has no circles and can be built from. Before approving, weigh two gaps: how removed staff actually lose access, and what correcting an old order does to the order, the cash and the counts.
