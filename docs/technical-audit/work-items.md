# Proposed Engineering Work Items

These items convert the validated [prioritised backlog](04-prioritised-backlog.md) into independently deliverable engineering tickets. They do not implement remediation.

## Ticket index

| Ticket | Priority | Effort | Audit finding(s) |
|---|---|---|---|
| WI-001 Add browser smoke and performance baselines | P2 | Medium | TEST-002 |
| WI-002 Make health and scene state updates render-pure | P1 | Extra Small | HOOK-001 |
| WI-003 Add a lint CI gate | P2 | Extra Small | HOOK-002, BUILD-001 |
| WI-004 Validate imported inventory save state | P1 | Small | REL-002 |
| WI-005 Add recoverable React error boundaries | P1 | Small | REL-001 |
| WI-006 Eliminate continuous tutorial layout polling | P1 | Small | PERF-002 |
| WI-007 Avoid unchanged-state IndexedDB writes | P1 | Small | CODE-002 |
| WI-008 Stabilize the LUMEN-8 full-suite test | P1 | Small | TEST-001 |
| WI-009 Isolate tick and Zustand subscriptions | P0 | Medium | PERF-001, JS-001 |
| WI-010 Make store command updates atomic | P2 | Large | STATE-001 |
| WI-011 Extract App navigation and tab feature shells | P2 | Large | CODE-001, ARCH-001 |
| WI-012 Lazy-load secondary application tabs | P1 | Medium | PERF-003 |

## WI-001: Add browser smoke and performance baselines

**Ticket title:** Establish automated browser journeys and budgets

**Background and context:** Unit/component tests do not measure cold-load, layout, network, IndexedDB, or Core Web Vitals behavior.

**Problem statement:** Browser and runtime performance regressions can pass existing tests.

**Root cause:** Test strategy emphasizes domain/component behavior over browser runtime profiling.

**Business and technical justification:** Provides measured release evidence and catches browser-specific regressions.

**Scope:** Add representative browser journeys and capture baseline bundle/runtime measurements. Define thresholds only after measurement.

**Out of scope:** Formal compliance claims and performance budgets without baseline data.

**Proposed implementation:** Cover hydration, activity start/stop, tab switching, large inventory, tutorial, save reload/import, and offline summary. Record bundle, network, React Profiler, and supported Web Vitals in CI artifacts.

**Affected components and files:** `package.json`, `.github/workflows/deploy.yml`, browser test configuration/files.

**Acceptance criteria:**
- Browser smoke suite runs repeatably.
- Baseline records measured values only.
- CI exposes build/chunk and smoke status.
- No invented threshold is committed before data exists.

**Testing requirements:** Desktop/mobile journeys, cold load, stale save, inventory/combat, save reload/import.

**Relative implementation effort:** Medium

**Priority:** P2

**Dependencies:** Approved browser automation tooling and runtime environment.

**Regression risks:** Timing and animation flakiness; prefer role/state assertions over wall-clock UI details.

**Definition of done:** Repeatable browser smoke suite and recorded baseline are available.

**References:** TEST-002

## WI-002: Make health and scene state updates render-pure

**Ticket title:** Remove render-phase state updates

**Background and context:** `HeaderHealth` and `ActivityScene` animate health, damage, action, and reward transitions. Both derive transient state with setters during render.

**Problem statement:** Render-phase state updates add extra renders and make Strict Mode lifecycle behavior harder to predict.

**Root cause:** Animation metadata was stored as derived previous-state rather than committed transition state.

**Business and technical justification:** Prevents unreliable combat/activity animation timing and removes a confirmed React purity defect.

**Scope:**
- Replace render-side `setChange` and `setBeat`.
- Preserve timers, damage floats, hit floats, and activity beats.
- Add focused transition tests.

**Out of scope:** Combat calculations, animation redesign, and broad memoization.

**Proposed implementation:** Move synchronization into keyed effects or track the prior committed value in a ref. Keep timer cleanup explicit and use functional updates where batched beats must be preserved.

**Affected components and files:** `src/App.tsx`, `src/features/shared/ActivityScene.tsx`, `src/App.test.tsx`, focused scene tests.

**Acceptance criteria:**
- No render code calls state setters for health or scene beat derivation.
- Rapid health changes and activity transitions remain visually correct.
- Strict Mode does not duplicate timers or floats.
- Existing targeted lint warnings disappear.

**Testing requirements:** App and scene tests, rapid-transition tests, full Vitest suite.

**Relative implementation effort:** Extra Small

**Priority:** P1

**Dependencies:** None.

**Regression risks:** One-commit animation timing shifts; require rapid-transition and timer cleanup coverage.

**Definition of done:** React render code is pure, behavior is regression-tested, and lint feedback improves.

**References:** HOOK-001

## WI-003: Add lint CI gate

**Ticket title:** Clean React lint findings and enforce lint in CI

**Background and context:** Oxlint emits React purity/exhaustive-deps warnings and the GitHub Pages workflow does not run lint.

**Problem statement:** Lint regressions can pass tests/build and reach deployment.

**Root cause:** Lint is not in CI and existing React patterns remain noncompliant.

**Business and technical justification:** Creates fast feedback for React lifecycle and stale dependency regressions.

**Scope:** Fix or document lint findings and add `npm run lint` to CI.

**Out of scope:** Global rule suppression and dependency upgrades.

**Proposed implementation:** Fix WI-002 and App effect dependencies, use safe clock initialization, add lint after dependency install and before tests/build, and document any narrow exception.

**Affected components and files:** `src/App.tsx`, `.oxlintrc.json`, `package.json`, `.github/workflows/deploy.yml`.

**Acceptance criteria:**
- `npm run lint` passes with no unexplained warnings.
- CI runs lint before deployment.
- React rules are not globally disabled.

**Testing requirements:** Local lint, CI lint, build, and full suite.

**Relative implementation effort:** Extra Small

**Priority:** P2

**Dependencies:** WI-002; WI-003 is safe to stage with the lint cleanup.

**Regression risks:** Existing warnings may expose unrelated code; fix or justify narrowly.

**Definition of done:** Clean lint command, CI gate, and no unexplained suppression.

**References:** HOOK-002, BUILD-001

## WI-004: Validate imported inventory save state

**Ticket title:** Reject malformed inventory save data during import

**Background and context:** Save upgrades validate many state areas but inventory keys, quantities, capacity, and slot invariants are only partially checked.

**Problem statement:** Unknown item IDs or invalid quantities can pass upgrade and reach UI dereferences or slot calculations.

**Root cause:** Inventory state lacks comprehensive upgrader validation.

**Business and technical justification:** Prevents corrupted or hand-edited saves from causing inventory rendering failures.

**Scope:** Validate inventory type, registered item keys, safe integer quantities, capacity model, and slot count. Add malformed-save tests.

**Out of scope:** A new save schema and server/cloud validation.

**Proposed implementation:** Add inventory validation before legacy-unit conversion. Preserve valid slot and legacy saves, reject unknown item IDs and invalid quantities, and expose a clear existing import error.

**Affected components and files:** `src/engine/progression.ts`, `src/domain/Inventory.ts`, `src/domain/InventoryExpansion.ts`, `src/App.tsx`, progression/App tests.

**Acceptance criteria:**
- Unknown IDs and negative/fractional/unsafe quantities are rejected.
- Invalid capacity and over-capacity inventory are rejected.
- Valid legacy and slot saves continue migrating.
- Rejection does not replace the existing in-memory save.

**Testing requirements:** Unit upgrade tests, App import tests, valid legacy regression tests, full suite.

**Relative implementation effort:** Small

**Priority:** P1

**Dependencies:** Item registry migration test data.

**Regression risks:** Experimental old saves may be rejected; validation must not silently discard inventory.

**Definition of done:** Inventory validation is centralized, malformed imports fail clearly, and valid saves pass.

**References:** REL-002

## WI-005: Add recoverable React error boundaries

**Ticket title:** Prevent feature render exceptions from blanking the application

**Background and context:** The application has async/save error handling but no React render boundary.

**Problem statement:** A feature or content render exception can reach the React root and blank or destabilize the UI.

**Root cause:** Render failures have no component-level recovery mechanism.

**Business and technical justification:** Improves resilience to migration and unexpected feature regressions.

**Scope:** Add a root boundary and recovery fallback with reload/export options where practical. Add a deterministic boundary test.

**Out of scope:** Catching arbitrary async exceptions and replacing persistence/domain error handling.

**Proposed implementation:** Use a class boundary with `getDerivedStateFromError`, render a focused recovery panel, and log development diagnostics without deleting saves.

**Affected components and files:** `src/main.tsx`, `src/App.tsx`, shared recovery component, App tests.

**Acceptance criteria:**
- Injected render exceptions display fallback instead of blank root.
- Reload/export remains available.
- Normal rendering is unchanged.
- Boundary behavior does not mask domain validation errors.

**Testing requirements:** Boundary unit test, child render exception test, build and full suite.

**Relative implementation effort:** Small

**Priority:** P1

**Dependencies:** Recovery UI independent of failing feature.

**Regression risks:** Boundaries can mask useful exceptions; use for render failures only.

**Definition of done:** Root boundary and fallback are tested and normal rendering is unchanged.

**References:** REL-001

## WI-006: Eliminate continuous tutorial layout polling

**Ticket title:** Replace tutorial frame polling

**Background and context:** Tutorial and replay guidance continuously tracks target geometry with `requestAnimationFrame` and `getBoundingClientRect()`.

**Problem statement:** The permanent frame loop performs layout work even when the target and viewport are unchanged.

**Root cause:** Guidance positioning is implemented with continuous polling rather than event-driven or batched updates.

**Business and technical justification:** Removes persistent CPU and battery cost during onboarding and replay.

**Scope:** Replace the permanent loop, preserve scroll/resize/mobile/tab behavior, and remove listeners and pending frames on cleanup.

**Out of scope:** Tutorial content changes and rewriting the onboarding state machine.

**Proposed implementation:** Schedule one rAF update after scroll or resize, cancel superseded work, and recalculate target visibility and spotlight geometry. Add a `MutationObserver` only if target DOM insertion/removal is not covered by existing events.

**Affected components and files:** `src/features/quests/QuestBoard.tsx`, `src/features/factions/FactionOnboarding.tsx`, `src/App.test.tsx`.

**Acceptance criteria:**
- No permanent tutorial rAF loop remains.
- Scroll, resize, mobile menu, and target transitions update guidance correctly.
- Dismissal removes listeners and pending frames.
- Desktop and mobile onboarding remain usable.

**Testing requirements:** Existing tutorial/replay tests, resize/scroll tests, Chrome Performance profile.

**Relative implementation effort:** Small

**Priority:** P1

**Dependencies:** Existing guided-target test coverage.

**Regression risks:** Spotlight geometry may become stale if animated DOM movement is not covered by events.

**Definition of done:** Continuous layout polling is removed and positioning/cleanup are verified.

**References:** PERF-002

## WI-007: Avoid unchanged-state IndexedDB writes

**Ticket title:** Remove unnecessary periodic autosave writes

**Background and context:** The App clones and writes the complete state every five seconds regardless of mutation.

**Problem statement:** Idle periods repeatedly perform clone and IndexedDB work.

**Root cause:** Autosave is timer-driven rather than revision-driven.

**Business and technical justification:** Reduces background CPU/storage work as saved state grows.

**Scope:** Add revision/change tracking, skip unchanged snapshots, preserve meaningful command saves and ordered write behavior.

**Out of scope:** Replacing IndexedDB or removing all fail-safe persistence.

**Proposed implementation:** Track a monotonic persistence revision; advance it for persistable mutations; skip autosave when revision is unchanged; retain pending save ordering and failure handling.

**Affected components and files:** `src/App.tsx`, `src/app/gameStore.ts`, `src/engine/persistence.ts`, store/persistence tests.

**Acceptance criteria:**
- Idle sessions do not repeatedly clone/write unchanged state.
- Persisted command/tick changes still save.
- Pending writes remain ordered.
- Existing persistence errors remain visible.

**Testing requirements:** Persistence/store unit tests, Idle browser/DevTools write-count check, full suite.

**Relative implementation effort:** Small

**Priority:** P1

**Dependencies:** Store command update strategy.

**Regression risks:** Losing state if revisions advance incorrectly or queued writes are skipped.

**Definition of done:** Unchanged-state writes are eliminated or justified and persisted mutations remain reliable.

**References:** CODE-002

## WI-008: Stabilize the LUMEN-8 full-suite test

**Ticket title:** Remove the repeated LUMEN-8 full-suite timeout

**Background and context:** The same LUMEN-8 test exceeds Vitest's 5-second timeout in full-suite runs but passes when isolated.

**Problem statement:** CI and local validation can fail through suite-load flakiness.

**Root cause:** The scenario combines expensive setup/render behavior in a 5-second window under parallel suite load.

**Business and technical justification:** Reliable tests improve merge and release confidence.

**Scope:** Diagnose timing, reduce/ split expensive setup, and add an explicit timeout only if legitimate.

**Out of scope:** Broad timeout increases and retry-based failure masking.

**Proposed implementation:** Profile test duration, separate setup or split assertions if appropriate, optimize avoidable field-guide work if identified, and repeat full-suite runs.

**Affected components and files:** `src/features/lumenFieldGuide/LumenFieldGuide.test.tsx`, `package.json`, optional Vitest configuration.

**Acceptance criteria:**
- Full suite passes consistently across at least three repeated runs.
- No global timeout workaround hides the issue.
- Any explicit timeout is narrowly justified.

**Testing requirements:** Repeat `npm test`, isolated field-guide file run, test timing output.

**Relative implementation effort:** Small

**Priority:** P1

**Dependencies:** Stable test runner configuration.

**Regression risks:** Splitting or trimming tests can reduce behavior coverage.

**Definition of done:** Full-suite timeout is resolved or diagnosed with a separate component optimization ticket.

**References:** TEST-001

## WI-009: Isolate tick and Zustand subscriptions

**Ticket title:** Reduce App root renders caused by 250 ms ticks

**Background and context:** `App` subscribes to the full Zustand store and rerenders while processing the 250 ms simulation clock.

**Problem statement:** Simulation ticks can render the root shell and unrelated tab components.

**Root cause:** Whole-store subscriptions couple clock, simulation, UI, and unrelated tab state.

**Business and technical justification:** This is the highest-impact rendering risk for idle, combat, inventory, and onboarding responsiveness.

**Scope:** Add narrow Zustand selectors, isolate clock/tick state where practical, and memoize only measured derived collections.

**Out of scope:** Full store redesign, App rewrite, and changing simulation timing.

**Proposed implementation:** Select only `state`, `activeTab`, and required actions in the root. Move clock state to a small provider/component if it controls progress UI. Profile first and memoize only confirmed expensive derivations.

**Affected components and files:** `src/App.tsx`, `src/app/gameStore.ts`, major tabs using broad state props, `src/App.test.tsx`.

**Acceptance criteria:**
- Unrelated tabs do not render on ordinary ticks.
- App dependencies use narrow selectors or props.
- React Profiler records reduced idle/active commit work.
- Progress and offline behavior remain unchanged.

**Testing requirements:** App/store/full Vitest suites and React Profiler journeys for idle, combat, activity, and inventory.

**Relative implementation effort:** Medium

**Priority:** P0

**Dependencies:** Zustand selector design; optional tab shell extraction.

**Regression risks:** Incorrect selectors can stale state or over-render. Clock isolation can desynchronize progress displays.

**Definition of done:** Whole-store root subscription is removed and runtime evidence demonstrates reduced render churn.

**References:** PERF-001, JS-001

## WI-010: Make store command updates atomic

**Ticket title:** Stop direct mutation of live Zustand state snapshots

**Background and context:** Store commands mutate `get().state` directly before publishing or persisting.

**Problem statement:** Pre-publish mutation makes state snapshots and subscribers less predictable.

**Root cause:** The store mixes state ownership, command orchestration, notifications, and persistence with direct mutation.

**Business and technical justification:** Atomic snapshots reduce partial state and create a safer foundation for selectors and feature boundaries.

**Scope:** Clone staged state, run domain commands, publish once, and persist the completed snapshot. Update store tests.

**Out of scope:** Replacing Zustand or moving all domain logic to React.

**Proposed implementation:** Stage command state, execute existing domain services, call `set` once, and persist only successful complete snapshots. Extract small slices only if they reduce duplication.

**Affected components and files:** `src/app/gameStore.ts`, `src/app/gameStore.test.ts`, domain services called by store commands.

**Acceptance criteria:**
- Commands do not mutate `get().state` before publication.
- Failed commands leave state unchanged.
- Successful commands publish/persist one completed snapshot.
- Existing store tests pass.

**Testing requirements:** Store success/failure/identity tests, tick/hydration regressions, full suite.

**Relative implementation effort:** Large

**Priority:** P2

**Dependencies:** Existing domain services remain authoritative.

**Regression risks:** Incorrect cloning can lose nested state or break persistence snapshot identity.

**Definition of done:** Store command boundaries are atomic and state/persistence behavior is regression-tested.

**References:** STATE-001

## WI-011: Extract App navigation and tab feature shells

**Ticket title:** Move tab orchestration out of the root App shell

**Background and context:** `App.tsx` owns navigation, overlays, import/export, and tab-specific layouts.

**Problem statement:** The root combines navigation, presentation, persistence UX, tutorial state, and feature layout.

**Root cause:** Feature growth accumulated in the original monolithic App shell.

**Business and technical justification:** Reduces coupling, merge conflicts, and rerender surface while improving maintainability.

**Scope:** Extract navigation/mobile menu and a coherent first set of tab shells. Extract save import/export if independently testable. Keep domain/engine behavior unchanged.

**Out of scope:** A full rewrite, route-library adoption, and complete refactors of every feature in one ticket.

**Proposed implementation:** Create narrow-tab shell components, move relevant local state into each shell, retain Zustand for tab state initially, and add shell integration tests.

**Affected components and files:** `src/App.tsx`, `src/App.css`, `src/app/gameStore.ts`, `src/features/`, `src/App.test.tsx`.

**Acceptance criteria:**
- Navigation and agreed tab shells are outside the root.
- Extracted shells accept narrow props and can render independently.
- Tutorial targets and mobile focus behavior remain correct.
- Existing App tests pass.

**Testing requirements:** App integration suite, shell tests, mobile keyboard/navigation tests, production build.

**Relative implementation effort:** Large

**Priority:** P2

**Dependencies:** WI-002 and WI-009; selector behavior should be stable.

**Regression risks:** Tutorial targets or state ownership can break. Extract in small, reviewable stages.

**Definition of done:** First agreed shells are extracted and root App is primarily orchestration.

**References:** CODE-001, ARCH-001

## WI-012: Lazy-load secondary application tabs

**Ticket title:** Split heavy application tabs into lazy bundles

**Background and context:** The production build emits one approximately 596 kB JavaScript chunk and statically imports major features.

**Problem statement:** Cold start loads tabs and features not needed for the initial view.

**Root cause:** `App.tsx` eagerly imports all major feature modules and no tab lazy-loading boundary exists.

**Business and technical justification:** Lower initial JavaScript parse and execution cost for slow devices and networks.

**Scope:** Lazy-load selected heavy tabs, add Suspense fallbacks, preserve GitHub Pages chunk paths, and compare build output.

**Out of scope:** URL routing and a routing dependency.

**Proposed implementation:** Lazy-load LUMEN-8, Pets, Factions, Automation, and performance log where practical. Keep overview eager. Add manual chunks only if bundle analysis proves a benefit.

**Affected components and files:** `src/App.tsx`, `src/main.tsx`, `vite.config.ts`, `package.json`, feature modules imported by App.

**Acceptance criteria:**
- Initial chunk is materially smaller than baseline.
- Secondary tabs load successfully.
- Fallbacks do not alter navigation or state.
- GitHub Pages serves chunks under the configured base path.
- Bundle evidence is recorded.

**Testing requirements:** Production build, cold-load/tab-navigation browser tests, throttled network test, existing App tests.

**Relative implementation effort:** Medium

**Priority:** P1

**Dependencies:** Stable tab shells; browser baseline recommended.

**Regression risks:** First-use loading delay and deployment chunk 404s.

**Definition of done:** Agreed tabs are lazy, build and browser validation pass, and before/after bundle measurements are documented.

**References:** PERF-003
