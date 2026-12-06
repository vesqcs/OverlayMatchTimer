# Overlay MatchTimer - Architecture

MV3 content-script layout. Rebuild after editing `src/*`:

```bash
node Overlay-chrome-extension/scripts/build-content.mjs
```

`content.js` is the committed MAIN-world bundle (concat order: `Overlay-chrome-extension/scripts/module-order.json`). `bridge.js` stays a separate ISOLATED-world script for `chrome.storage`. Structural rules that used to live here are enforced by `test/structure/agent-invariants.mjs` (`npm run test:structure` in `test/`).

## Refactor judgment (not mechanically checkable)

- Do not change LIVE seek / PDT reading mechanisms (`irParaLive` / `atualizarEstadoLive` / PDT helpers) for UI-only work. Presence of those symbols is checked; choosing not to redesign them is judgment.
- Prefer adapter + `*-features.js` splits for new hosts; keep host-only DOM hacks out of shared timer/HUD fragments.

## Kickoff sync (disabled)

**Status:** inert. Gate: `Overlay-chrome-extension/sync-feature-flag.js` → `OMT_SYNC_FEATURE_ENABLED = false` (enforced by structure + e2e). Code/SQL remain under `src/sync/` and `supabase/` but must stay dark in shipped builds.

**Do not** treat flipping the flag as the product design. The v1.7.0 per-user URL/anon-key/room UX is abandoned. Future work is always-on, zero analyst config: one bundled Supabase project (anon key only; never service-role), match key from the page, fixed single-project host permission (not `*.supabase.co` wildcard), latest-write-wins, tight RLS (no anon `DELETE`). Privacy/`store/` disclosures and owner confirmation are required before enablement. Details: `supabase/SETUP.md`.
