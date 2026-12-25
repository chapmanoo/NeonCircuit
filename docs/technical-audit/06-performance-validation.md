# Performance Validation Strategy

## Baseline

No runtime baseline was captured in this audit. The following build measurements are confirmed:

- JavaScript: 596.13 kB minified, 177.16 kB gzip.
- CSS: 79.89 kB, 15.24 kB gzip.
- Vite output generated 128 modules.
- Build: successful.
- Lint: successful with three warnings.
- Tests: 430/431 passed in the initial full run; focused rerun passed 16/16.
- Repeated full-suite reruns reproduced a 5-second timeout for the same LUMEN-8 test; the isolated file passes.

Do not compare against invented numeric targets. Record a baseline on a representative device before remediation.

## Findings requiring runtime profiling

| Finding | Tool | Required measurement |
|---|---|---|
| PERF-001 | React DevTools Profiler | Commit count and component render duration with idle activity, active activity, combat, inventory |
| PERF-002 | Chrome Performance panel | Long tasks, frame drops, CPU, and layout calls during tutorial/replay |
| PERF-003 | Vite build + Network panel | Initial chunk transfer, parse/compile, first interactive |
| CODE-002 | Chrome Performance + IndexedDB panel | Clone/write frequency over idle and active periods |
| JS-001 | React Profiler + Performance panel | Render duration for large inventory and activity grids |
| TEST-002 | Browser automation | Journey durations and failures |

## Representative journeys

1. Cold load and hydration with a new save.
2. Cold load with a one-month stale save/offline summary.
3. Start and stop a normal gathering activity.
4. Run a combat encounter.
5. Open/close all tabs.
6. Reach maximum inventory capacity and render inventory stacks.
7. Complete tutorial onboarding.
8. Replay tutorial.
9. Open LUMEN-8 and navigate item/skill/encounter indexes.
10. Reload and import/export a save.

## React DevTools Profiler

For each journey:

1. Record a React Profiler session.
2. Mark the journey boundaries in the component tree.
3. Compare commit count and render duration.
4. Identify components rendered on unrelated tick/state updates.
5. Repeat with StrictMode as the application does.

Acceptance should favor fewer root commits and no unrelated tab rendering before/after.

## Browser performance

Use Chrome/Edge Performance:

- enable screenshot and long-task recording,
- capture CPU throttling,
- record 20 seconds of idle game operation,
- record tutorial scroll/resize interactions,
- inspect forced layout and repeated `getBoundingClientRect()`,
- compare mobile viewport 320 px and desktop viewport.

## Network

Use Network:

- disable cache once,
- enable slow 4G/throttle once,
- identify initial JavaScript/CSS/font/image bytes,
- distinguish measured transfer from gzip,
- confirm GitHub Pages base path is correct.

## Bundle

Run `npm run build` and retain the build log. Bundle analysis should verify:

- initial chunk and its gzip size,
- each lazy-loaded tab chunk,
- duplicated dependencies,
- asset count and size,
- chunk loading behavior on GitHub Pages.

There is no formal bundle budget yet. Establish one after the baseline and retain a 10-15% safety margin rather than setting it to the current output.

## Memory

Use Chrome Heap Snapshot:

1. capture after cold load,
2. capture after 30 minutes simulated UI use,
3. start/stop and switch between tabs repeatedly,
4. capture after clearing the test workload,
5. compare retained state, DOM nodes, event listeners, timers, and animation frames.

The heap test will help validate timer/listener cleanup and tutorial loop cancellation.

## Core Web Vitals and interaction metrics

Where supported, capture:

- Largest Contentful Paint,
- Interaction to Next Paint,
- Cumulative Layout Shift,
- Total Blocking Time,
- Interaction timing for navigation and activity start,
- input delay in inventory search and tab switches.

These are not yet application baselines and must not be inferred from static code.

## Regression strategy

- Store measured baseline JSON in CI artifacts.
- Set only validated thresholds.
- Run a smoke browser journey before every release.
- Track bundle size and JS chunk size on every build.
- Run React Profiler as a manual quality gate until automation is stable.
- Repeat the LUMEN-8 test file three times before raising/removing its timeout.
