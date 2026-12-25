# Application Overview

## Technology stack

- React 19.3.1 and React DOM 19.3.1
- TypeScript 7.0.2
- Vite 8.4.0 with `@vitejs/plugin-react`
- Zustand 5.1.0
- Vitest 4.1.12 and Testing Library
- jsdom 29
- oxlint 1.94
- IndexedDB for local saves
- GitHub Pages deployment

Package state is captured in [package.json](../../package.json) and [package-lock.json](../../package-lock.json).

## Repository structure

```text
src/
  main.tsx                 Application entry
  App.tsx                  Root shell and tab orchestration
  app/gameStore.ts         Zustand store and commands
  content/                 Typed registries and balance data
  domain/                  Reusable domain services and entities
  engine/                  Simulation, persistence, progression
  features/                Tab, component, and feature implementations
```

## Architecture

```mermaid
flowchart TD
  React["main.tsx / App.tsx"] --> Zustand["Zustand game store"]
  Zustand --> Engine["Engine simulation and progression"]
  Engine --> Domain["Domain services"]
  Domain --> Content["Typed content registries"]
  Zustand --> Persistence["IndexedDB persistence"]
  React --> Features["Feature components"]
  Features --> Domain
  Features --> Engine
```

The [architecture guide](../ARCHITECTURE.md) documents the intended boundaries:

- `engine`: browser-independent progression and simulation.
- `content`: strongly typed data definitions.
- `app`: Zustand application state.
- `features`: UI grouped around gameplay areas.
- `domain`: shared reusable abstractions.
- `persistence.ts`: IndexedDB isolation.

## Entry point and navigation

`main.tsx` mounts `App` in React StrictMode. `App` is a conditional single-page tab shell rather than URL routing. Navigation changes `activeTab` in Zustand. Major tabs include overview, skills, quests, combat, inventory, equipment, pets, factions, LUMEN-8, performance log, and settings.

## State and data flow

The Zustand store holds:

- complete `PlayerState`
- hydration/offline state
- active tab
- transient notification state

Commands mutate state through domain services, snapshot it, and persist successful transactions. The store has no selectors: `const store = useGameStore()` subscribes the root shell to the complete store.

Simulation receives elapsed milliseconds and advances work, combat, pets, quests, factions, gear leases, and offline progress through a shared engine. Online and offline progress use the same `processElapsed` function.

## Persistence

Save snapshots are structurally cloned and serialized by request order to IndexedDB. Pending saves are awaited by load operations, and concurrent hydration calls share a promise. Legacy saves are upgraded and validated in `upgradePlayerState`.

## Rendering and styling

Rendering is component-based, with CSS in `App.css`, `index.css`, and `effects.css`. The application includes a fixed backdrop, responsive navigation, CSS animations, custom pixel sprites, and reduced-motion overrides.

## Third-party dependencies

Runtime dependencies are limited to React, React DOM, and Zustand. Testing and build dependencies are appropriately development-only. No HTTP API or browser network library is present.

## Build and repository support

- `index.html` is the Vite entry document and loads `/src/main.tsx`.
- `public/` contains static SVG assets.
- `vite.config.ts` sets the GitHub Pages base path and React plugin.
- `tsconfig.app.json` and `tsconfig.node.json` define application and build-tool compilation.
- `.oxlintrc.json` enables React hooks and TypeScript/oxc lint behavior.
- `.github/workflows/deploy.yml` runs tests and build on Node 22, then deploys `dist/` to GitHub Pages.
- `tools/build-neon-font.py` is an optional font-generation utility based on `fontTools`; the generated TTF is committed in `src/assets/`.
