# pi-tool-intent

## Precommit checks (CRUCIAL — must be green before every commit)

```bash
npm run precommit
```

Runs: `tsc --noEmit` → `npm run test` → `npm audit --audit-level=moderate` → all must pass.

## Regular maintenance

### Dependency refresh (run monthly or before releases)

```bash
bash ~/.local/bin/node_update_reinstall.sh
npm run precommit
```

Resets `node_modules` + lockfile, upgrades to latest semver-compatible versions, and runs audit. Keeps transitive vulnerabilities from accumulating.

### Current vulnerability status

Last checked: 2026-12-11 — **0 vulnerabilities** (after aligning the `@earendil-works/pi-*` trio to `^1.9.1`, vitest `^5.1.2`, `@types/node` `^26.6.12`, and adding a scoped `minimatch` override — see `.pi/skills/repo-maintenance/SKILL.md` and `agent/dep-refresh-20261211.md`). Note `npm audit fix` must NOT be run blindly here: for the GHSA-3924-r96c-gp9w finding it suggests downgrading `@earendil-works/pi-coding-agent` to 1.7.0, which the maintenance skill forbids; the scoped override is the sanctioned fix.

Monitor for new advisories via `npm audit` or weekly cron if desired.

## Maintenance

Single source of truth: `.pi/skills/repo-maintenance/SKILL.md`.
Test command: `npm run test` (vitest run).
Precommit gate: `npm run precommit` (typecheck + test + audit moderate).
Hard wall: do not touch `pi.extensions` manifest, `src/`, `test/`, `tool-descriptions/`, or `index.ts`.