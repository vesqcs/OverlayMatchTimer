# Kickoff sync - setup and planned design

**Status:** Sync is **disabled** (`OMT_SYNC_FEATURE_ENABLED = false`). Enforced by `test/structure/agent-invariants.mjs` and e2e. Do **not** create or modify a real Supabase project from CI/agents unless the owner explicitly asks. Never commit service-role keys or production anon keys to git.

Prototype SQL remains in `migrations/`; `drafts/cleanup_match_timers.sql` is draft-only (do not apply from CI). Client hooks under `Overlay-chrome-extension/src/sync/` are no-ops while the flag is off.

## Future design (owner decision: not implemented)

Always on. Zero configuration for analysts.

1. One shared Supabase project; URL + **anon** key bundled in extension config (not typed into Customize). Never ship `service_role`.
2. Match key derived from the match page. No Room id field.
3. First writer seeds the match; later Set Kick-off / nudge overwrites (**latest write wins**).
4. No sync settings in the popup.
5. Manifest: fixed `host_permissions` for that **one** project origin only when enabled; while disabled, no Supabase permissions (structure-checked).
6. Tight RLS before ship: prefer security-definer RPCs (`kickoff_get` / `kickoff_upsert`); **no anon `DELETE`**; no table-wide listing; rate-limit writes. Replace the open prototype migration.
7. Update `store/privacy/` before enablement (owner / Stats Perform must confirm wording and retention).

Lab-only resurrection of the old per-user UI: see comments in `Overlay-chrome-extension/sync-feature-flag.js`. Prefer implementing the always-on design above instead.
