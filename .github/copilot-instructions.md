# Branch naming

Name feature branches exactly after the version being built (for example, `0.1.2`).

# Engineering practices

- Keep React renders pure. Synchronize transition effects after commit, clean up timers, observers, listeners and scheduled frames, and verify behavior under Strict Mode.
- Subscribe to the narrowest useful Zustand state. Isolate frequently changing clock or simulation updates from unrelated UI, and measure before adding memoization or performance budgets.
- Stage store commands on independent state before publishing. Failed commands must leave the current snapshot unchanged; persist only completed snapshots.
- Preserve ordered persistence and visible error reporting. Avoid saving unchanged state, but do not skip meaningful changes, pending writes or recovery after a failed save.
- Validate imported and migrated saves before use, including inventory items, quantities and capacity. Reject invalid data without replacing the current save; preserve valid legacy saves.
- Prefer event-driven, coalesced layout updates to continuous animation-frame polling. Cover scrolling, resizing, target changes and cleanup.
- Keep recovery UI independent of the feature it protects and never delete saves on render failures.
- Add focused regression tests for changed behavior and edge cases. Run lint, relevant tests and the build; use browser profiling for runtime performance claims and set budgets only after measurement.
