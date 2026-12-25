# Audit Coverage

## Scope

Repository root: `D:\myProjects\CyberpunkStyleIdle`

The audit reviewed the application source, package manifests, build configuration, tests, architecture/development documentation, and GitHub Actions workflow.

## Directories and files reviewed

Primary source areas:

- `src/main.tsx`
- `src/App.tsx`
- `src/App.css`
- `src/index.css`
- `src/effects.css`
- `src/app/`
- `src/content/`
- `src/domain/`
- `src/engine/`
- `src/features/`

The independent coverage pass additionally reconciled the following areas that were previously only summarized:

- Entry and deployment: `index.html`, `public/`, `vite.config.ts`, both TypeScript configs, the GitHub Pages workflow, `.oxlintrc.json`, and `.gitignore`.
- Font/build tooling: `tools/build-neon-font.py` and the included generated TTF.
- Engine: `src/engine/types.ts`, `GameSimulation.ts`, `progression.ts`, `persistence.ts`, and `boost.ts`, plus their test files.
- Domain: every production module under `src/domain/`, including registries, inventory, combat, factions, pets, quests, replay, supply recovery, performance tracking, pixel rendering, and save restoration.
- Content: every production module under `src/content/`, including registries, validation, scenes, progression, faction/quest/pet definitions, NPC copy, and patch notes.
- Shared and NPC components: `ActivityScene`, `CityBackdrop`, `HealthBar`, `PatchNotes`, `PixelAnimationView`, `PixelIcon`, `PixelSkylineView`, and all NPC components.
- Feature components: automation, equipment, factions, inventory, field guide, performance log, pets, quests, and combat panels.

Representative test files were reconciled for all major domain and feature areas. Test files themselves were not listed individually in the earlier coverage document and are now accounted for in the test list below.

Supporting files:

- `package.json`
- `package-lock.json`
- `vite.config.ts`
- `tsconfig.json`
- `tsconfig.app.json`
- `tsconfig.node.json`
- `README.md`
- `docs/ARCHITECTURE.md`
- `.github/copilot-instructions.md`
- `.github/workflows/deploy.yml`
- `index.html`
- `public/`
- `tools/build-neon-font.py`
- `.gitignore`
- `.oxlintrc.json`
- `tsconfig.node.json`

## Audit categories completed

| Category | Status |
|---|---|
| React rendering performance | Completed; runtime profiling pending |
| React hooks/lifecycle | Completed |
| State management | Completed |
| API/data fetching | Completed; no API integration found |
| Bundle/loading | Completed; browser baseline pending |
| JavaScript/TypeScript efficiency | Completed; profiling pending |
| Code quality/engineering | Completed |
| Application architecture | Completed |
| Browser/DOM/styling | Completed; browser profiling pending |
| Reliability/error handling | Completed |
| Testing/testability | Completed; browser automation pending |
| Dependencies/tooling/build | Completed |
| Security/accessibility | Static review completed; compliance not claimed |

## Tools and commands

| Tool/command | Result |
|---|---|
| `npm run build` | Passed; 596.13 kB JS chunk and 500 kB warning |
| `npm run lint` | Passed with React purity/exhaustive-deps warnings |
| `npm test` | 430/431 passed; one LUMEN-8 timeout |
| Repeated `npm test` | Reproduced the same LUMEN-8 timeout in the full-suite environment |
| `npx vitest run src/features/lumenFieldGuide/LumenFieldGuide.test.tsx` | 16/16 passed |
| `npm run build -- --sourcemap` | Passed; warning retained |
| Ripgrep searches | Used for hooks, timers, unsafe rendering, listeners, and suppressions |
| File/line reads | Used for entry, store, simulation, persistence, CSS, and test review |

## Tests and coverage

The repository has 30 test files with 431 tests in the full run. Test areas include:

- App behavior
- store behavior
- progression
- persistence
- combat
- production
- factions
- pets
- field guide
- quest logic
- inventory/supply estimates
- performance log
- equipment

No formal coverage percentage was measured. High test volume does not eliminate browser or runtime performance gaps.

## Exclusions

- Generated `dist/` and `node_modules/` were not manually audited.
- Asset-pixel correctness and artwork license review were out of scope.
- Formal accessibility certification was not attempted.
- Live GitHub Pages runtime was not instrumented.
- Real network/API behavior was not applicable because no API integration exists.

## Partial areas

- Browser layout and animation performance are only statically confirmed.
- React commit frequency was not measured in browser DevTools.
- Heap retention and listener leaks were not measured.
- Core Web Vitals and interaction metrics have no baseline.
- The test timeout is reproducible in repeated full-suite runs and passes in an isolated file run; the exact hot path is not yet isolated.
- Formal runtime validation of malformed imported saves was not available; the missing inventory checks are statically confirmed.

## Assumptions

- The source tree is representative of the deployed application.
- Package versions in lockfile are the versions actually available locally.
- The production build is the relevant release build.
- No external API or server-side authorization is intended.
- Browser behavior is relevant to the React-specific performance findings.

## Further investigation

- PERF-001 commit frequency under idle/combat/inventory states.
- PERF-002 CPU/frame cost of tutorial guidance.
- PERF-003 initial chunk parse/compile cost under throttled CPU/network.
- CODE-002 IndexedDB write frequency.
- TEST-001 isolate the repeated full-suite LUMEN-8 timeout and determine whether the test needs splitting or the component needs optimization.
- REL-002 malformed inventory save-key and quantity behavior.
- Accessibility focus and contrast in all modals, menus, and guidance states.
