# Security hardening — Round 1 follow-up decision record

Date: 2026-12-15 · Context: Phase E round 1 review (`.software-factory/results/r1-review-05.md`,
factory pipeline, canvas-software-factory #453). Owner authorized autonomous follow-up work
including PR merges ("puedes ir mezclando las PRs también sin problema").

## Security review outcome (inputs)

The round introduced no new exploitable vulnerabilities. Review findings carried forward:

| # | Severity | Location | Finding |
|---|----------|----------|---------|
| 1 | 🟡 MEDIUM | src/server.js readJson | `JSON.parse` unguarded and unbounded (crash / unbounded memory) |
| 2 | 🟡 MEDIUM | POST /orders/:id/confirm | No auth/ownership check; path segment not URL-decoded |
| 3 | ⚪ LOW | src/server.js `orders` Map | In-memory state, no persistence |
| 4 | availability-only | GET /orders/:id | `decodeURIComponent` threw `URIError` on malformed percent-encoding (e.g. `/orders/%zz`) → unhandled rejection, process crash |

## Variants considered

1. **Minimal hardening (CHOSEN)** — fix findings 1 and 4: guard `JSON.parse` with a body-size
   cap (64 KB) returning `400 invalid JSON body`, and guard `decodeURIComponent` returning
   `400 invalid order ID encoding`. Surgical, fully testable, no design decisions, no behavior
   change for valid inputs.
2. **Full fix** — also add auth/ownership for `/confirm` (finding 2) and persistence
   (finding 3). Rejected for this step: both require architectural decisions (auth model,
   storage backend) that do not belong in a hardening patch for a demo service.
3. **Document only** — record findings without code changes. Rejected: findings 1 and 4 are
   process-crash class and cheap to fix; leaving a reachable crash unaddressed is not warranted.

## Decision

Variant 1 (minimal hardening), per owner authorization to work autonomously and document the
options with the chosen one. Findings 2 and 3 remain open backlog items (see audit ledger,
canvas-software-factory #453 round 1) for a future round with explicit design input.

## Validation

`node --test test/server.test.js test/fulfillment.test.js` — 8/8 pass (2 new tests: malformed
JSON → 400; malformed percent-encoding → 400).