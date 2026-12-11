---
name: repo-maintenance
description: Self-sufficient routine for dependency upgrades, audit hygiene and verified push in this repository. For agents working on this repo; never deployed to extension users.
---

# Repository maintenance routine (self-sufficient)

This skill is the single source of truth for maintaining this repository.
It must remain fully self-sufficient: never depend on resources outside
this repository (no central skill, no external memory).

## Goal & hard rules
- All npm dependencies at latest published versions, MAJOR bumps included.
- npm audit green (exit 0), fixed at ROOT CAUSE (upgrade the vulnerable
  package itself). Never via: lowered audit level, --force, npm audit
  ignore/suppressions, overrides that mask advisories, or downgrade-to-dodge.
- NO restrictions may be loosened to get green. If a temporary measure is
  truly unavoidable, flag it explicitly in the evidence file and name the
  real fix.
- Never bend a test to pass. Failures are either pre-existing (prove it via
  a stash/HEAD baseline) or regressions (fix root cause or stop and report).

## Procedure
1. git fetch origin; ensure local branch is even with origin before starting.
2. Record BEFORE-state: package versions (npm ls --depth=0), npm audit
   output, full test verdict on the clean tree.
3. Bump deps to latest (majors included). Regenerate lockfile fresh
   (remove package-lock.json, npm install).
4. Typecheck/build + full test suite. Compare against BEFORE-state; any
   new failure is a regression. Investigate root cause before touching code.
5. npm audit must exit 0.
6. Commit (conventional message) and push ONLY when: tests no worse than
   baseline, audit exit 0, tree clean.

## Evidence contract
Commit agent/dep-refresh-YYYYMMDD.md containing: before/after table per
changed package, audit before/after, test verdict incl. pre-existing
failures with proof they pre-date the change, residual risks/overrides
kept and why.

## Acceptance protocol (verifier duties - NEVER trust a worker self-report)
- git fetch, then HEAD == origin on the working branch
- zero dirty tracked files
- re-run npm audit (expect exit 0)
- inspect the diff for loosened restrictions (audit config, skipped
  tests, downgraded pins)
- spot-check the evidence file exists and matches reality

## Repo-specific facts

Derived from the repository itself on 2026-11-05. Update if any of these
change; prune stale entries.

**Commands (package.json scripts)**
- Test: `npm run test` → `vitest run`.
- Typecheck: `tsc --noEmit` (no build step; `index.ts` + `src/` are TypeScript, compiled on the fly).
- Precommit gate: `npm run precommit` → runs typecheck, test, and `npm audit --audit-level=moderate`. All three must exit 0 before any commit.
- No `build` script exists; the repo is a TypeScript-only extension with no dist output.

**Node version**
- No `engines` pin in package.json. Distinguish the two Node baselines: `@types/node: ^26.6.12` declares the Node 26.x **API surface for typechecking only** (the caret stays within 26.x and can never select 27.x); it does not require or imply Node ≥ 26 anywhere. The **actual runtime** is the CI matrix Node 22/24 (the `@earendil-works/pi-*` trio requires `node >= 22.19.0`; setup-node resolves `22` to the latest 22.x — keep that floor when changing the matrix). `tsc` is runtime-version-independent, so typecheck results are identical across the matrix.
- Drift caveat: types newer than the minimum runtime could declare APIs absent on Node 22. Current code uses only long-stable APIs (`fs.readFileSync`, `URL`, `node:path`), so no narrower `@types/node` baseline is needed today; revisit if the extension starts using version-sensitive Node APIs.

**Existing overrides (package.json, verified 2026-12-11)**
- One scoped override: `"@earendil-works/pi-coding-agent": { "minimatch": "11.0.12" }`. It is the only minimatch consumer in the tree (`npm ls minimatch --all`), so the override is scoped to that parent and cannot touch other consumers.
- **Why it exists:** `@earendil-works/pi-coding-agent` 1.9.1 (latest) pins `minimatch: 11.0.9` exactly; GHSA-3924-r96c-gp9w affects 11.0.6–11.0.9. `npm audit fix`'s only suggestion is downgrading pi-coding-agent to 1.7.0 (forbidden: downgrade-to-dodge/`--force`). 11.0.9 → 11.0.12 is a patch-level bump with identical exports; the diff is the cache-key fix plus `limit` option validation only (verified by dist diff 2026-12-11).
- **Removal condition:** remove the override when an upstream `@earendil-works/pi-coding-agent` release's `dependencies.minimatch` range admits >= 11.0.10 (check `npm view @earendil-works/pi-coding-agent dependencies.minimatch` for the latest version), then re-run `npm install && npm audit` to confirm 0 vulnerabilities without it.
- **Maintenance rule:** if the pinned version falls below the minimum non-vulnerable version for a new advisory, upgrade the pin (not remove the override). Never widen the override to a flat `minimatch` key (would force 11.x on any future cross-major consumer) and never remove it while the upstream pin is still vulnerable. Removing the override without upgrading the transitive dep is NOT a valid fix.
- The former `nanoid`/`postcss` overrides (from commit `e669cb2`) were removed upstream in commit `345729e`; their advisories no longer resolve anywhere in the tree. Do not re-add them.

**Known issues**
- CI (`.github/workflows/ci.yml`) runs `npm ci`, `tsc --noEmit`, and `npm test` but NOT `npm audit`; the audit gate is local precommit-only. Do not read a green CI run as audit verification.
- The `files` array in package.json explicitly lists `index.ts`, `src/`, `tool-descriptions/`, `README.md`, `LICENSE`. The `pi.extensions` entry `./index.ts` is the single entry point; a maintenance agent must not touch this field.
- `ajv: ^8.20.0` is a direct dev dependency (used for JSON schema validation in tests). It is NOT a transitive dep of pi-coding-agent.

**What NOT to touch (hard wall)**
- `pi.extensions` manifest in package.json.
- Any file under `src/`, `test/`, `tool-descriptions/`, or `index.ts` (extension code).
- `package.json` dependency ranges, `overrides`, or `scripts`.
- This SKILL.md's Goal & hard rules and Procedure sections (canonical content).

**Evidence location**
- Commit evidence files to `agent/dep-refresh-YYYYMMDD.md` at the repo root.
- The `agent/` directory does not yet exist; create it on first use.
