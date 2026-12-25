# Prioritised Engineering Backlog

| ID | Finding | Category | Severity | Confidence | Impact | Effort | Priority | Dependencies |
|---|---|---|---|---|---|---|---|---|
| PERF-001 | 250 ms whole-store/root rerender | React rendering | High | High | High-frequency main-thread work | Medium | P0 | Zustand selector design |
| HOOK-001 | Render-time health state update | React hooks | Medium | Confirmed | Extra/impure renders | Extra Small | P1 | None |
| PERF-002 | Tutorial per-frame layout polling | Browser/DOM | Medium | High | Continuous CPU work | Small | P1 | Guidance component tests |
| PERF-003 | Eager 596 kB JS chunk | Bundle/loading | Medium | Confirmed | Initial load cost | Medium | P1 | Tab boundary extraction |
| REL-001 | Missing React error boundaries | Reliability | Medium | Confirmed | Full UI failure from render exception | Small | P1 | Recovery UI |
| REL-002 | Imported save inventory validation gap | Reliability | Medium | Confirmed | Corrupt-save render/crash risk | Small | P1 | Item registry migration tests |
| CODE-002 | Periodic full-state autosave | Reliability/performance | Medium | High | Repeated clone/IDB work | Small | P1 | Revision tracking |
| STATE-001 | Direct-mutating monolithic store | State management | Medium | High | Atomicity/debugging risk | Large | P2 | Domain service boundaries |
| ARCH-001 | Central App/store architecture | Architecture | Medium | High | Scaling and coupling risk | Large | P2 | P1 shell extraction |
| CODE-001 | Large App/feature monoliths | Code quality | Medium | Confirmed | Maintainability risk | Large | P2 | Feature tests |
| TEST-002 | No browser/performance baseline | Testing | Medium | High | Regressions escape | Medium | P2 | Browser tooling |
| TEST-001 | Reproducible full-suite LUMEN-8 timeout | Testing | Medium | Confirmed | Flaky CI feedback | Small | P1 | Profiling/splitting scenario |
| HOOK-002 | Hook lint warnings | Hooks/tooling | Low | Confirmed | Stale dependency risk | Extra Small | P2 | No dependency |
| BUILD-001 | CI lint warning gate | Build/tooling | Low | Confirmed | Regressions in feedback | Extra Small | P2 | Fix HOOK-002 |
| JS-001 | Repeated derived collection work | JS/TS | Low | Medium | Potential tick cost | Small | P3 | PERF-001 |

## Ticket suitability

### Individual tickets

- HOOK-001
- HOOK-002
- PERF-002
- PERF-003
- REL-001
- REL-002
- CODE-002
- TEST-001
- BUILD-001
- JS-001

### Larger initiatives

- **PERF-001:** state subscription and render isolation initiative.
- **STATE-001/ARCH-001/CODE-001:** incremental store and feature-shell modularization initiative.
- **TEST-002:** browser/runtime quality strategy initiative.
