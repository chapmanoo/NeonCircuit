# Detailed Findings

## React rendering performance

### [PERF-001] Whole-store subscription makes every 250 ms tick render the root shell
**Category:** React rendering performance  
**Severity:** High  
**Confidence:** High  
**Validation status:** Statically confirmed; commit-frequency impact requires runtime validation  
**Estimated effort:** Medium  

**Affected locations:**
- `src/App.tsx:225-231`
- `src/App.tsx:134`
- `src/app/gameStore.ts:259-264`
- `src/app/gameStore.ts:98-112`

#### Problem
The root component is subscribed with `useGameStore()` and is reevaluated every 250 ms through `setClock(now)`. The same tick updates a cloned Zustand state through `processElapsed`, and the root receives the entire store, even if a tab only consumes one field.

#### Root cause
The store has no selector-based subscriptions; clock, simulation, UI, and transient state share the root render cycle. `App` also reconstructs several domain and supply objects and filters/sorts large registries during its render.

#### Evidence
```tsx
const store = useGameStore()
...
const timer = window.setInterval(() => {
  const now = Date.now()
  store.tick(now - lastTick.current)
  lastTick.current = now
  setClock(now)
}, 250)
```
This produces at least four store/root render cycles per second. [The test suite](../../src/App.test.tsx) also exercises the root as a single integrated shell.

#### Impact
Increases React work and JavaScript main-thread pressure, especially for lower-powered devices, large inventory states, full activity grids, field guide content, and onboarding overlays. Measured commit counts and layout time are not yet available.

#### Recommended resolution
Use narrow Zustand selectors in `App` and its tab components, so only state-dependent fields subscribe. Keep clock state local to a dedicated progress/provider component or move it to a context only rendered while the relevant tab is active. Stabilize derived values with `useMemo` only where profiling demonstrates a cost.

#### Proposed implementation
```tsx
const state = useGameStore((store) => store.state)
const activeTab = useGameStore((store) => store.activeTab)
const tick = useGameStore((store) => store.tick)
```

#### Trade-offs and risks
Excessive selectors can add subscription complexity. Changes must avoid stale methods or state. Render isolation should be incremental and verified with React DevTools.

#### Verification and acceptance criteria
React Profiler should show reduced commits and render duration during idle and active operations. Acceptance: no unrelated tab feature renders on a normal tick and commit frequency is documented before/after.

#### Expected benefit
Lower render churn and better responsiveness during idle, combat, large inventories, and tutorial guidance.

### [PERF-002] Tutorial positioning loop reads layout every animation frame
**Category:** Browser/DOM and styling performance  
**Severity:** Medium  
**Confidence:** High  
**Validation status:** Statically confirmed; runtime effect requires profiling  
**Estimated effort:** Small  

**Affected locations:**
- `src/features/quests/QuestBoard.tsx:150-177`
- `src/features/quests/QuestBoard.tsx:179-192`

#### Problem
Tutorial guidance runs `requestAnimationFrame(followTarget)` continuously. Each frame calls `update()`, including `getBoundingClientRect()`, after adding resize and scroll listeners.

#### Root cause
The implementation uses animation-frame polling to track a moving target instead of event/MutationObserver-driven repositioning.

#### Evidence
```tsx
const followTarget = () => {
  update()
  frame = window.requestAnimationFrame(followTarget)
}
frame = window.requestAnimationFrame(followTarget)
```
The effect is canceled on cleanup, and resize/scroll listeners are removed.

#### Impact
Continuous DOM layout reads can increase CPU and battery use while tutorial or replay guidance is active. It may be most visible on slow devices or mobile browsers.

#### Recommended resolution
Reposition on scroll, resize, and relevant DOM/layout changes. Where smooth tracking is required, batch work into one rAF and cancel pending work, rather than maintaining a permanent frame loop.

#### Proposed implementation
Use a listener-driven `scheduleUpdate` function that writes `scroll/resize/MutationObserver` changes once per frame.

#### Trade-offs and risks
MutationObserver may need careful scoping. A small residual frame loop is acceptable only if the target can animate independently of scroll/resize.

#### Verification and acceptance criteria
Profile a guided tutorial at 60/low refresh and confirm the frame loop stops after guidance is dismissed. Main-thread long tasks should not be introduced at steady state.

#### Expected benefit
Reduces persistent JavaScript/layout work while tutorials are active.

### [PERF-003] Initial JavaScript bundle exceeds the build chunk advisory
**Category:** Bundle size and loading  
**Severity:** Medium  
**Confidence:** Confirmed  
**Validation status:** Build-confirmed  
**Estimated effort:** Medium  

**Affected locations:**
- `src/App.tsx:1-55`
- `vite.config.ts`
- `package.json`

#### Problem
The production build emits a 596.13 kB JavaScript chunk (177.16 kB gzip) and Vite reports that it is larger than 500 kB. It is eager-loaded with the root shell.

#### Root cause
`App.tsx` statically imports all major features and domain services. Vite has no route/tab lazy-loading or manual chunk strategy.

#### Evidence
The build reported 128 transformed modules and the single main chunk. This is measured build output, not estimated runtime impact.

#### Impact
Longer initial parsing and execution, especially on slow CPUs or throttled networks. It can delay interactivity even though many tabs are unopened.

#### Recommended resolution
Lazy-load secondary tabs and heavy feature modules, especially LUMEN-8, Pets, Factions, Automation, and performance log. Preserve initial tab behavior and loading fallbacks. Split only along meaningful tab boundaries; do not introduce a dependency for route state.

#### Proposed implementation
```tsx
const LumenFieldGuide = lazy(() => import('./features/lumenFieldGuide/LumenFieldGuide'))
```

#### Trade-offs and risks
Chunk splitting adds loading latency to first visits and Suspense fallback work. It should be validated on GitHub Pages base-path behavior.

#### Verification and acceptance criteria
Use `vite build --` bundle analysis and browser Network panel. The initial chunk should be materially lower and oversized-chunk warning should be cleared or explicitly justified.

#### Expected benefit
Lower initial JavaScript transfer and parse/compile cost.

## React hooks and lifecycle

### [HOOK-001] Health delta is derived by calling state updates during render
**Category:** React hooks and lifecycle  
**Severity:** Medium  
**Confidence:** Confirmed  
**Validation status:** Statically confirmed; lint-confirmed  
**Estimated effort:** Extra Small  

**Affected locations:**
- `src/App.tsx:102-112`
- `src/features/shared/ActivityScene.tsx:77-82`

#### Problem
`HeaderHealth` compares and calls `setChange` during render:

```tsx
if (change.health !== health) {
  setChange({ health, delta: health - change.health, version: change.version + 1 })
}
```

This is a render-side state update and was also identified by oxlint as a React purity warning.

A second, independent implementation of the same anti-pattern exists in `ActivityScene`: it calls `setBeat(...)` during render when the activity or progress/health values change.

#### Root cause
The component is storing a derived previous-health snapshot and animation metadata in state rather than synchronizing after a committed health transition.

#### Impact
Can cause additional renders and is sensitive to Strict Mode. It may produce unexpected animation timing if health changes in multiple renders.

#### Recommended resolution
Track a committed previous health in a ref or derive and schedule a small health-delta state update in `useEffect` keyed by `health`. Clear timers in cleanup.

#### Proposed implementation
```tsx
useEffect(() => {
  setChange((current) => ({
    health,
    delta: health - current.health,
    version: current.version + 1,
  }))
}, [health])
```

#### Trade-offs and risks
Using an effect changes the visual delta timing by one commit but avoids render impurity.

#### Verification and acceptance criteria
No React purity or `setState during render` warning. Restore, gain, and lose-health flows should animate exactly once and clear after 2400 ms.

#### Expected benefit
More predictable rendering and Strict Mode-safe health animation.

### [HOOK-002] oxlint reports stale-hook dependency risks
**Category:** React hooks and lifecycle  
**Severity:** Low  
**Confidence:** Confirmed  
**Validation status:** Lint-confirmed  
**Estimated effort:** Extra Small  

**Affected locations:**
- `src/App.tsx:220`
- `src/App.tsx:228`
- `src/App.tsx:156`

#### Problem
Two effects omit `store` from dependency arrays, and `clock` initialization calls `Date.now()` directly. Lint also warns that `Date.now()` is impure during render.

#### Root cause
The effects depend on whole-store methods and use impure initialization without explaining stable identity.

#### Impact
Low immediate runtime risk because Zustand store methods are stable in this usage, but stale closure patterns could become real after refactoring.

#### Recommended resolution
Extract stable store methods using selectors or destructuring, include them in dependencies, and create the initial clock in a stable lazy initializer.

#### Verification and acceptance criteria
`npm run lint` returns no warnings, and App effect behavior remains correct in StrictMode.

#### Expected benefit
Prevents future stale closures and renders a cleaner lint baseline.

## State management

### [STATE-001] Store commands mix UI state and direct state mutation
**Category:** State management  
**Severity:** Medium  
**Confidence:** High  
**Validation status:** Statically confirmed  
**Estimated effort:** Large  

**Affected locations:**
- `src/app/gameStore.ts:98-112`
- `src/app/gameStore.ts:259-350`
- `src/app/gameStore.ts:402-461`

#### Problem
`GameStore` owns dozens of commands, directly mutates `get().state`, then calls `set` and persistence. The same object can be changed before Zustand publishes the next snapshot.

#### Root cause
The store combines state-holder, command orchestration, persistence, and UI notification responsibilities. Direct mutation is used consistently instead of immutable transaction helpers.

#### Impact
Subscribers can observe mutated objects outside normal immutable store updates depending on timing and integrations. Debugging command interactions is harder as more features are added.

#### Recommended resolution
Keep domain mutations and snapshotting in existing domain services, but create cloned state at store-command boundaries and call `set` once with the completed immutable state. Extract unrelated command groups into feature store slices or controllers where practical.

#### Verification and acceptance criteria
Test commands do not mutate `get().state` before a successful `set`. Existing command tests pass and state changes remain atomic.

#### Expected benefit
More predictable subscriptions, debugging, and persistence behavior.

## JavaScript and TypeScript efficiency

### [JS-001] App render performs repeated sorting/filtering and object construction
**Category:** JavaScript and TypeScript efficiency  
**Severity:** Low  
**Confidence:** Medium  
**Validation status:** Requires runtime validation  
**Estimated effort:** Small  

**Affected locations:**
- `src/App.tsx:255-324`
- `src/App.tsx:528-620`
- `src/App.tsx:676-722`

#### Problem
The root repeatedly computes visible skills, activities, inventory stacks, categories, supply estimates, and modifiers whenever any store field changes. Some sorting/filtering occurs on every render.

#### Root cause
Derived UI collections are recomputed rather than memoized or isolated in smaller components.

#### Impact
Likely insignificant for small initial states but can grow with level/progression data and inventory capacity. No measured threshold exists.

#### Recommended resolution
Memoize only after profiling. First isolate each tab so only its component and derived collection rerender. Then memoize expensive registries and sort once.

#### Verification and acceptance criteria
React DevTools and browser CPU profiling identify any render over cost thresholds. Avoid blanket `memo` unless profiling shows benefit.

#### Expected benefit
Lower avoidable work on high-frequency ticks.

## Code quality and engineering practices

### [CODE-001] App is the central integration and presentation monolith
**Category:** Code quality and engineering practices  
**Severity:** Medium  
**Confidence:** Confirmed  
**Validation status:** Statically confirmed  
**Estimated effort:** Large  

**Affected locations:**
- `src/App.tsx` (859 lines)
- `src/features/lumenFieldGuide/LumenFieldGuide.tsx` (752 lines)
- `src/features/quests/QuestBoard.tsx` (354 lines)

#### Problem
The root component owns navigation, 11 local UI state values, tutorial/faction/patch overlays, inventory filtering, action limits, save import/export, and multiple tab-specific layouts.

#### Root cause
Feature growth has accumulated in the existing root shell instead of moving tab shells and command logic behind feature boundaries.

#### Impact
Slower code navigation, larger re-render surface, more merge conflicts, and increased risk that UI changes affect unrelated tabs.

#### Recommended resolution
Extract tab shells incrementally: overview/play layout, settings, inventory, navigation, and import/export. Keep domain logic in `domain` and `engine`.

#### Trade-offs and risks
Refactoring the integrated UI requires regression testing and can temporarily increase files. A full rewrite is not warranted.

#### Verification and acceptance criteria
Existing App tests pass, and new tab components can be rendered independently with narrow props/selectors.

#### Expected benefit
Lower coupling and safer parallel feature development.

### [CODE-002] Periodic autosave clones and opens IndexedDB unnecessarily
**Category:** Reliability and JavaScript efficiency  
**Severity:** Medium  
**Confidence:** High  
**Validation status:** Statically confirmed; runtime cost requires profiling  
**Estimated effort:** Small  

**Affected locations:**
- `src/App.tsx:241-248`
- `src/engine/persistence.ts:23-35`

#### Problem
Every five seconds, `saveGame(current.state)` performs `structuredClone(state)`, opens IndexedDB, and starts a write transaction even if no player-visible state changed.

#### Root cause
The root has a fixed autosave interval independent of command/tick persistence. Serialization is implemented even though writes are already serialized.

#### Impact
Adds repeated main-thread clone work and storage I/O. State size may grow with performance, combat, faction, and pet history.

#### Recommended resolution
Prefer persistence on command/tick changes that matter, or track a revision and skip writes with no state revision. Keep pending-write serialization and retain a short interval as a fail-safe only if needed.

#### Verification and acceptance criteria
Profile IndexedDB transaction frequency in DevTools. Verify a five-minute idle session does not continuously clone or write when no state has changed.

#### Expected benefit
Lower background CPU/storage work and fewer queued writes.

## Application architecture and scalability

### [ARCH-001] Navigation and feature state are centralized in the Zustand root plus a large App shell
**Category:** Application architecture and scalability  
**Severity:** Medium  
**Confidence:** High  
**Validation status:** Statically confirmed  
**Estimated effort:** Large  

**Affected locations:**
- `src/App.tsx`
- `src/app/gameStore.ts`
- `src/features/`

#### Problem
The current architecture centralizes tab state and most command methods in `gameStore`, while App owns tab orchestration and many derived UI values. Feature components receive broad `PlayerState` props and become implicit subscribers through root rerenders.

#### Root cause
The application began with a single state model and gradually added feature areas without introducing feature-level store boundaries or route shells.

#### Impact
Adding features increases root render, bundle, and command-surface complexity. It remains manageable but may become a scaling bottleneck.

#### Recommended resolution
Retain the strong domain/engine boundaries and incrementally add tab container components plus store selectors. If feature state grows, extract it into a feature slice rather than a global state library.

#### Trade-offs and risks
Adding too many abstractions would not be justified for the current app size. Prioritize selector/shell extraction and leave domain services intact.

#### Verification and acceptance criteria
Each new tab shell receives only needed state/commands, and root rerenders drop as unrelated state changes occur.

#### Expected benefit
Lower coupling and a clearer ownership model without a rewrite.

## Reliability and error handling

### [REL-001] No React error boundaries protect feature rendering
**Category:** Reliability and error handling  
**Severity:** Medium  
**Confidence:** Confirmed  
**Validation status:** Statically confirmed  
**Estimated effort:** Small  

**Affected locations:**
- `src/main.tsx`
- `src/App.tsx`

#### Problem
No `ErrorBoundary` implementation or `componentDidCatch`/`getDerivedStateFromError` path exists. A render-time exception in a feature will propagate to the React root.

#### Root cause
Error handling is implemented for persistence and command notices but not around UI rendering.

#### Impact
An unexpected content or save-render error could blank or destabilize the application instead of isolating a feature and preserving the save.

#### Recommended resolution
Add a root fallback boundary and consider one boundary per heavy tab. Report a recoverable message and offer reload/save export actions where appropriate.

#### Proposed implementation
```tsx
class AppErrorBoundary extends Component<Props, State> {
  static getDerivedStateFromError(error: unknown) { return { error } }
  render() { return this.state.error ? <Recovery /> : this.props.children }
}
```

#### Trade-offs and risks
Client-side boundaries do not catch all async or event-handler exceptions. They should complement existing persistence validation rather than replace it.

#### Verification and acceptance criteria
Inject a test render exception and verify only the boundary fallback appears with a working export/reload route.

#### Expected benefit
Improves graceful degradation and debugging of UI failures.

### [REL-002] Imported saves do not fully validate inventory keys and quantities
**Category:** Reliability and error handling  
**Severity:** Medium  
**Confidence:** Confirmed  
**Validation status:** Statically confirmed  
**Estimated effort:** Small  

**Affected locations:**
- `src/App.tsx:329-341`
- `src/engine/progression.ts:126-128`
- `src/engine/progression.ts:135-177`
- `src/engine/progression.ts:180-219`
- `src/App.tsx:311-315`

#### Problem
Save import JSON is passed to `upgradePlayerState`, but inventory records are not comprehensively validated. There is no confirmed check that every `state.inventory` key is a registered item or that every inventory quantity is a non-negative safe integer. `inventoryCapacity` and its slot-model invariants are also not independently validated before inventory helper methods use the value.

#### Root cause
The upgrader validates many combat, faction, equipment, tutorial, and secret-discovery fields, but inventory validation is partial. `upgradePlayerState` invokes `Inventory.slotsUsed(upgraded.inventory)` for legacy saves, and later rendering dereferences `items[id].category` and other item fields.

#### Evidence
`upgradePlayerState` validates equipment and charged item records, but the plain `inventory` record is only used in legacy capacity conversion and item-charge cross-checking. The import path uses:

```tsx
const imported = JSON.parse(await file.text()) as typeof state
const upgraded = upgradePlayerState(imported)
```

The inventory UI then performs direct lookups such as `items[id].category`. An unknown key can therefore reach rendering as `undefined`.

#### Impact
A malformed or hand-edited save can either bypass import protection or trigger a runtime render exception after import. The generic `catch` in `App.tsx` does not expose or log the underlying validation result.

#### Recommended resolution
At the start of inventory migration/upgrading, require `inventory` to be a non-array object and validate each key against `itemRegistry` and each quantity as a non-negative safe integer. Validate `inventoryCapacity` for both legacy-unit and slot-based models, and reject inventories whose used slots exceed capacity. Add an unknown-item and invalid-quantity import regression test.

#### Trade-offs and risks
Tighter validation could reject old experimental save files; however, unsupported fields should be visible and preserve the existing in-memory save rather than render an invalid state.

#### Verification and acceptance criteria
Imported saves with unknown item IDs, negative quantities, fractional quantities, unsafe integers, invalid capacities, or over-capacity inventories must be rejected by the existing import notice/alert path. Valid inventories and legacy unit-model saves must continue upgrading.

#### Expected benefit
Reduces corrupted-save crash risk and makes save validation align with the application's strong registry model.

## Testing and testability

### [TEST-001] The full suite repeatedly times out in the LUMEN-8 integration test
**Category:** Testing and testability  
**Severity:** Medium  
**Confidence:** Confirmed  
**Validation status:** Runtime confirmed; reproducible in full-suite runs  
**Estimated effort:** Small  

**Affected locations:**
- `src/features/lumenFieldGuide/LumenFieldGuide.test.tsx:20`
- test runner configuration/package scripts

#### Problem
Repeated full-suite runs have passed 430 tests and failed the same LUMEN-8 test at 5 seconds. A focused rerun of all 16 tests in that file passes, while full-suite reruns fail around 7.2 seconds of test execution.

#### Root cause
The specific test exceeded Vitest's default 5-second timeout under the parallel full-suite environment. This is now reproducible enough to indicate a suite-load or expensive-rendering bottleneck rather than a one-off timeout.

#### Impact
CI and local validation can become false-negative or flaky. A blanket timeout increase could hide genuine hangs.

#### Recommended resolution
Profile/step-profile the test, reduce expensive setup/interaction count, split the scenario if appropriate, and only add an explicit timeout if this is a known slow integration rendering test.

#### Verification and acceptance criteria
Repeat the full suite at least three times. No test should rely on wall-clock slowness outside an explicit, justified timeout.

#### Expected benefit
More reliable engineering feedback.

### [TEST-002] Browser and performance journeys lack an automated end-to-end baseline
**Category:** Testing and testability  
**Severity:** Medium  
**Confidence:** High  
**Validation status:** Statically confirmed; external browser tooling required  
**Estimated effort:** Medium  

**Affected locations:**
- `package.json` scripts
- test suite under `src/**/*.test.tsx`

#### Problem
The repository has extensive unit/component tests but no scripted browser journey or performance budget. Acceptance criteria for Core Web Vitals, React commit counts, bundle size, and memory are not currently automated.

#### Root cause
The test strategy emphasizes domain and component behavior over browser-runtime profiling.

#### Impact
Performance and browser regressions can pass unit tests.

#### Recommended resolution
Add representative Playwright or browser harness journeys for hydrate, start/stop activity, tab switching, large inventory, tutorial onboarding, save reload, and offline summary. Add CI bundle reporting and optional performance budgets.

#### Verification and acceptance criteria
A browser smoke test runs on every change and documents baseline thresholds before remediation.

#### Expected benefit
Regression detection for both correctness and rendering.

## Dependencies, tooling and build

### [BUILD-001] Lint configuration is active but warnings remain
**Category:** Dependencies, tooling and build configuration  
**Severity:** Low  
**Confidence:** Confirmed  
**Validation status:** Lint-confirmed  
**Estimated effort:** Extra Small

**Affected locations:**
- `.github/workflows/deploy.yml`
- `package.json`
- `src/App.tsx:105`
- `src/App.tsx:220`
- `src/App.tsx:228`

#### Problem
The build is successful and lint runs, but oxlint currently emits React purity and exhaustive-deps warnings. Deployment may not fail on lint warnings because package scripts are separate.

#### Root cause
Warnings are not represented in a CI gate and some render/effect patterns need cleanup.

#### Impact
Lint warnings can regress without preventing builds or tests.

#### Recommended resolution
Fix current warnings and add lint to the validation workflow. If rules require intentional exceptions, document them rather than globally suppressing React rules.

#### Verification and acceptance criteria
`npm run lint` returns a clean output and CI executes it before deployment.

#### Expected benefit
Stronger early feedback and a lower-risk future dependency upgrade process.

## Security and accessibility summary

No significant confirmed XSS, unsafe HTML, external API, sensitive client secret, or authorization flaw was found. Save data is local IndexedDB and JSON imports are upgraded and validated. Dialog and tutorial roles have accessible labels and focus handling in the patch, faction, and tutorial flows.

Formal security/accessibility compliance was not established by static analysis. Runtime checks should include keyboard-only navigation, focus restoration, color/contrast, and screen-reader announcements.
