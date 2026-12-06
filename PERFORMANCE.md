# Overlay MatchTimer - Performance notes

## Constraint (judgment)

Do **not** change pre-redesign mechanisms (InPlay/Examino hooks, PDT, observers, intervals, polling, adapters, `timeupdate` wiring) without owner approval and production validation. Only redesign-added UI may be trimmed when clearly wasteful.

## Harness

```bash
cd test
PERF_PHASE=before PERF_QUICK=1 xvfb-run -a node e2e/perf-audit.mjs
PERF_PHASE=after xvfb-run -a node e2e/perf-audit.mjs
```

Env: `PERF_PLAY_MS`, `PERF_MEMORY_MS`, `PERF_QUICK=1`. Artifacts under `/opt/cursor/artifacts/perf-audit-*.json`. VM harness numbers are not a substitute for the Tuesday Chrome Task Manager check (`TESTING-TUESDAY.md` §7) on a work PC.
