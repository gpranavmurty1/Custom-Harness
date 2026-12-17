# product-squad

An AI-DLC plugin for a remote squad: one product owner, one designer and two
developers. Version 0.1.0 is a draft. It validates and installs
cleanly on AI-DLC 2.12.0, but no full workflow has been run with it yet.

| Scope | Use it for |
|---|---|
| `product-squad-feature` | New products and features, from brief to release |
| `product-squad-fix` | A small fix to existing code |

## Stages in `product-squad-feature`

| Stage | Source | Human approval |
|---|---|---|
| Project brief | Plugin | All four members |
| Requirements | Plugin | Product owner |
| Technical feasibility | Plugin | Developer who did not lead it |
| Wireframes | Plugin | Product owner |
| Domain design | Stock | Other developer |
| Units generation (slices) | Stock | Product owner and a developer |
| Delivery planning | Stock | Product owner |
| Task cards | Plugin | Product owner |
| Code generation, per slice | Stock | Slice owner |
| Slice review, per slice | Plugin | Other developer, product owner, and designer for UI |
| Build and test | Stock | Other developer |
| Release | Plugin | One developer |

`product-squad-fix` runs task cards, code generation, build and test, and release.

## Known limits

- AI-DLC confirms that a person approved, not which person. Role approvals are
  team rules here. The GitHub kit checks them on pull requests.
- Delivery planning and build and test have no stock AI reviewer, and a plugin
  cannot add one.
- Figma is not connected. Miro is read on request, if a Miro tool is connected.
- GitHub approvals and task issues come from the separate `github-kit` folder.

## Check and build

```bash
aidlc plugin validate .
aidlc plugin test . --install <project-root>
aidlc plugin build claude
```
