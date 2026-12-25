# Executive Summary

## Overall assessment

Neon Circuit is a substantial, strongly typed browser idle-RPG with unusually comprehensive domain coverage. The repository has clear domain/engine/content/app/features boundaries, extensive migration validation, IndexedDB persistence, substantial unit and component coverage, and a successful production build.

The main risk is not correctness-by-design but **continuous high-frequency work in the presentation shell**. The application advances simulation and updates UI state every 250 ms, while the root component is subscribed to the entire Zustand store and several onboarding effects perform additional frame-level work. The monolithic JavaScript entry is 596.13 kB minified (177.16 kB gzip), and lint/build/test evidence shows several runtime-hardening opportunities.

## Strengths

- Strong separation of browser-independent simulation, typed content, domain services, Zustand state, and persistence.
- Shared registries and domain abstractions preserve online/offline behavior.
- Persistence serializes writes and supports save upgrades and visible migration errors.
- Existing test suite covers 431 tests across 30 test files.
- Strict TypeScript settings include unused-symbol and switch-fallthrough checks.
- Build, lint, test, and deployment tooling are straightforward.
- No confirmed unsafe HTML rendering or network/API integration risks were found.

## Significant weaknesses

1. Every 250 ms tick can recompute, clone, and render a large application shell because `App` subscribes to the whole store.
2. Tutorial guidance performs continuous `requestAnimationFrame` positioning and repeated `getBoundingClientRect()` reads.
3. Health delta state is derived and mutated during render, contrary to React render purity.
4. There is no React error boundary around feature or render failures.
5. The root bundle has no route/tab lazy-loading and exceeds Vite's 500 kB chunk advisory.
6. Periodic full-state autosave performs structured cloning and IndexedDB writes even when no state-changing command occurred.
7. The full suite has repeatedly hit a 5-second timeout in the same LUMEN-8 test, while that test file passes when isolated.
8. Save upgrades do not fully validate imported inventory keys, quantities, capacity, or slot invariants.

## Severity summary

| Severity | Count |
|---|---:|
| Critical | 0 |
| High | 1 |
| Medium | 11 |
| Low | 3 |
| Informational | 0 |

**Confirmed findings:** 14. **Findings requiring further validation:** 1.

## Category summary

| Category | Findings |
|---|---:|
| React rendering performance | 1 |
| React hooks and lifecycle | 2 |
| State management | 1 |
| API/data fetching | 0 |
| Bundle and loading | 1 |
| JavaScript/TypeScript | 1 |
| Code quality | 2 |
| Architecture | 1 |
| Browser/DOM/styling | 1 |
| Reliability/error handling | 2 |
| Testing/testability | 2 |
| Dependencies/tooling/build | 1 |
| Security/accessibility | 0 |

## Highest-priority recommendations

1. Replace whole-store root subscription usage with Zustand selectors and isolate 250 ms clock/tick state.
2. Add tab/feature and heavy index lazy-loading to reduce initial JavaScript.
3. Replace tutorial guidance frame loops with event-driven resize/scroll updates or rAF batching.
4. Derive health-delta animation state from previous committed health instead of calling state setters during render.
5. Add feature/root error boundaries and a test for a persistence or rendering failure.

## Scalability and maintainability

The domain model is prepared for substantial content growth. The largest maintainability risk is the presentation shell: `App.tsx` is 859 lines and `LumenFieldGuide.tsx` is 752 lines, while `gameStore.ts` owns many commands and cross-feature behavior. Incremental extraction of tab shells, store slices/selectors, and field-guide sections would improve maintainability without a rewrite.

## Limitations

No browser DevTools, real-device, network-throttling, or heap-profiling baseline was available. Bundle and lint/build/test measurements are confirmed statically or through local tooling. React commit frequency and Core Web Vitals remain subjects for runtime profiling.
