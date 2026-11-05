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
- No `engines` pin in package.json. `@types/node: ^26.6.3` in devDependencies implies Node ≥ 26 at typecheck time, but no runtime constraint is enforced. A maintenance agent should verify `node --version` before running anything; if Node is below 26, typecheck may pass with type warnings only.

**Existing overrides (package.json, verified 2026-11-05)**
- `nanoid: 3.3.18` and `postcss: 8.5.28` are pinned via `overrides` in package.json. Both are transitive dev dependencies (introduced by `@earendil-works/pi-coding-agent` or its peer deps, not direct). The lockfile confirms both resolve to exactly those versions with `"peer": true`. They were added in commit `e669cb2` ("chore(deps): update dependencies to latest").
- **Why they exist:** nanoid had a CVE (GHSA-89c7-fmwh-5v5m, "Regular Expression Denial of Service") affecting < 3.3.18. postcss had a CVE (GHSA-4q5h-c632-5c5c, "Malicious URL injection in comments") affecting < 8.5.28. The overrides pin the minimum non-vulnerable versions while letting the rest of the tree stay at latest.
- **Maintenance rule:** If either override's version is no longer the minimum non-vulnerable, upgrade that pin (not remove the override) so `npm audit` stays green without loosening anything. Removing the override without upgrading the transitive dep is NOT a valid fix.

**Known issues**
- `@types/node: ^26.6.3` is a caret range; if Node 27 types appear and the repo is tested on Node 22 (current system), there may be a type mismatch window. This is not a blocker but an agent running on an old Node may see spurious type errors that are not regressions.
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
