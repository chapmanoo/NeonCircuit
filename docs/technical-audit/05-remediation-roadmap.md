# Remediation Roadmap

## Phase 1 – Immediate remediation

1. Fix `HeaderHealth` render-side state updates (HOOK-001).
2. Clean the two hook lint warnings and set a lint baseline (HOOK-002).
3. Replace continuous tutorial frame polling with event/scheduled updates (PERF-002).
4. Add a root React error boundary with a recoverable fallback (REL-001).
5. Add strict inventory validation for imported/legacy saves (REL-002).
6. Stabilize the repeated LUMEN-8 full-suite timeout (TEST-001).

These changes are low-risk and prevent known React, lint, and browser-main-thread defects.

## Phase 2 – Quick wins

1. Reduce unnecessary autosave writes using state revision or mutation flags (CODE-002).
2. Add narrow Zustand selectors for `state`, `activeTab`, and actions used in `App`.
3. Split the two DOM-heavy tab modules after selectors are established (PERF-003).
4. Stabilize the LUMEN-8 timeout test through profiling or focused setup (TEST-001).
5. Add lint execution to the deployment workflow (BUILD-001).

Dependencies:

- selectors must be introduced before meaningful render isolation,
- lazy imports should follow stable tab boundaries,
- autosave revision tracking must not skip active persistence transactions.

## Phase 3 – Targeted improvements

1. Profile and isolate the 250 ms tick render path (PERF-001).
2. Memoize only measured expensive derived collections (JS-001).
3. Extract inventory, settings, overview, navigation, and save import/export shells from `App` (CODE-001).
4. Add browser smoke journeys and baseline performance budgets (TEST-002).
5. Add bundle chunk reporting and initial-load budgets (PERF-003).

Targeted improvements require React Profiler evidence, browser traces, and regression tests.

## Phase 4 – Strategic improvements

1. Refactor `gameStore` into immutable command/state slices while retaining domain services (STATE-001).
2. Extract heavy feature shells and establish clear tab ownership (ARCH-001).
3. Reduce `LumenFieldGuide` monolith through feature sections or registries (CODE-001).
4. Introduce route/history handling only if it provides a real navigation or deep-link benefit.

Do not perform a full rewrite. The existing domain/engine boundaries are positive and should be retained.

## Phase 5 – Continuous improvement

- Run lint, tests, and production builds in CI.
- Track bundle size for the initial chunk and heavy tab chunks.
- Capture React Profiler commit and render counts for representative states.
- Add browser budget thresholds only after a real baseline.
- Review new timers, `requestAnimationFrame`, listeners, and persistence writes in code review.
- Add an error boundary test and a persistence-failure test.
- Add test retry evidence without allowing unreliable tests to remain.
