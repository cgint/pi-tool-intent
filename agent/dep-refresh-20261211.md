# Dependency refresh evidence — 2026-12-11

Scope: direct dev-dependency upgrade to latest stable, override revision, lockfile
regeneration, verification. No commit/push performed (parent owns publication).

## Before / after (direct dependencies)

| Package | Task-start baseline (given) | After FF pull (observed) | Final |
|---|---|---|---|
| @earendil-works/pi-ai | ^0.84.2 (installed 0.84.2) | ^1.0.0 (lockfile 1.8.0) | **^1.9.1** (npm latest) |
| @earendil-works/pi-coding-agent | ^0.84.2 (installed 0.84.2) | ^1.0.0 (lockfile 1.8.0) | **^1.9.1** (npm latest) |
| @earendil-works/pi-tui | ^0.84.2 (installed 0.84.2) | ^1.0.0 (lockfile 1.8.0) | **^1.9.1** (npm latest) |
| @sinclair/typebox | ^0.34.52 | ^0.34.52 | ^0.34.52 (already latest) |
| @types/node | ^26.2.0 | ^26.6.3 (lockfile 26.6.11) | **^26.6.12** (npm latest) |
| ajv | ^8.20.0 | ^8.20.0 | ^8.20.0 (already latest) |
| typescript | ^7.0.2 | ^7.0.2 | ^7.0.2 (already latest) |
| vitest | ^4.1.10 | ^5.0.2 (lockfile 5.1.2) | **^5.1.2** (npm latest) |

Registry queries via `npm view <pkg> version` on 2026-12-11: pi trio latest = 1.9.1
(dist-tags: latest 1.9.1, legacy-node20 0.74.2 — no newer stable), typebox 0.34.52,
@types/node 26.6.12, ajv 8.20.0, typescript 7.0.2, vitest 5.1.2.

## Overrides

- Upstream commit `345729e` removed the stale `fast-uri`/`nanoid`/`postcss` pins; audit
  confirms no advisory resolves to those packages now. Not re-added.
- **Added (scoped):** `"@earendil-works/pi-coding-agent": { "minimatch": "11.0.12" }`.
  - Root cause: pi-coding-agent 1.9.1 pins `minimatch: 11.0.9` exactly (regular
    `dependencies`); GHSA-3924-r96c-gp9w affects 11.0.6–11.0.9. `npm audit fix`'s only
    suggestion was downgrading pi-coding-agent to 1.7.0 — forbidden (downgrade-to-dodge,
    `--force`). The override upgrades the vulnerable package itself to 11.0.12.
  - Narrowness: `npm ls minimatch --all` and lockfile scan show exactly one minimatch
    instance and one dependent (pi-coding-agent). No cross-major consumer exists; the
    override is nonetheless scoped to the parent so future consumers are never forced.
  - Compatibility: dist diff 11.0.9 → 11.0.12 (commonjs+esm) contains only the
    cache-key fix (`jsonKey`/`copyOptions`, `Object.create(null)`) and `limit` option
    validation; public exports identical (`package.json` exports diff empty). Used by
    pi-coding-agent `find.js`/`model-resolver.js`/`package-manager.js` via the stable
    `Minimatch` API. Real Pi 1.9.1 session harness ran green (below).
  - **Removal condition:** remove when an upstream pi-coding-agent release's
    `dependencies.minimatch` range admits >= 11.0.10 (verify
    `npm view @earendil-works/pi-coding-agent@latest dependencies.minimatch`), then
    `npm install && npm audit` must show 0 vulnerabilities without it.

## Peer dependencies (unchanged, re-verified)

`@earendil-works/pi-ai`/`pi-coding-agent` `>=0.74.0`, `pi-tui` `*`, `@sinclair/typebox` `*`.
Verified at export/signature level against the packed 0.74.0 tarball: `createBashTool`,
`createWriteTool`, `createEditTool`, `createReadToolDefinition`, `ExtensionAPI`,
`ToolDefinition` (incl. `renderShell`, `promptSnippet`, `promptGuidelines`,
`prepareArguments`, 5-arg `execute`) all present in 0.74.0. `outputSchema` is absent in
0.74.0 and is feature-detected at runtime, so the pending structured-output work does
not break the floor. Caveat: export-level verification only; no runtime matrix run
against 0.74.0 itself.

## Audit

- After FF pull (pi 1.8.0 lockfile): 2 low (minimatch 11.0.9 via pi-coding-agent
  >= 1.8.0); `--audit-level=moderate` exit 0, plain exit 1.
- Task-start baseline (pre-pull, 0.84.2): 17 vulnerabilities incl. 2 critical (given;
  not re-observed after upstream commits `e5a35d2`/`345729e` landed).
- Final (1.9.1 + scoped minimatch override): `npm audit` **0 vulnerabilities**, plain
  exit 0, moderate exit 0. No audit level lowered, no suppressions, no `--force`.

## Gates (exit statuses captured with pipefail, not tail-masked)

- `npm ci` from clean node_modules: exit 0 (lockfile reproducible).
- `npm run precommit` (tsc --noEmit && vitest && audit moderate): exit 0.
- Tests: 4 files, **39/39 passed** — identical count/verdict before (1.8.0 tree) and
  after (1.9.1 tree); includes untracked `test/tools/bash-structured-output.test.ts`.
  No test altered; no regression.
- Codemode runtime harness (in-repo scratch copy of the external read-only verification
  harness; original kept outside the repo): fixed / prefix / stock
  all **OVERALL: PASS**, run-all exit 0. Real Pi 1.9.1 SDK session, faux provider,
  real QuickJS codemode sandbox, real nested dispatch: 2 nested bash calls with
  parentToolCallId referencing the codemode call; exit-0 and exit-7 both resolve to
  structuredContent; no-intent probe rejected at validation; 14/14 assertions.
  Harness hardcode (installed release 1.9.1) remains accurate: installed release ==
  new devDep == npm latest. Pre-fix baseline regenerates from current HEAD via
  `git archive` (pull did not touch src/bash.ts, so HEAD is still pre-fix).

## Compatibility edits (separable from dependency changes)

- `src/bash.ts` (pending uncommitted structured-output work): type-only fix for
  TS2322 at the `outputSchema` mirror assignment. Pi 1.x `ToolDefinition` declares
  `outputSchema?: TSchema`; the previous `& { outputSchema?: unknown }` intersection
  collapsed that member to `TSchema`, rejecting the assignment. Fix: drop the
  `unknown` member, type the delegate probe as `{ outputSchema?: TSchema }`
  (type-only import, erased at runtime; feature detection unchanged). No behavior change.
  This belongs to the bash-structured-output work stream, not the dependency stream.

## Verification addendum (final polish, same day)

- **Dependency-only snapshot:** clean `git archive HEAD` checkout in scratch + the two
  dependency files overlaid (no stash, no source mutation; working-tree pending files
  verified untouched afterwards). `npm ci` exit 0; `npm run precommit` exit 0 with
  **3 files / 34 tests passed** (HEAD predates the untracked `bash-structured-output.test.ts`,
  whose 5 tests bring the full tree to 39) and audit 0 vulnerabilities. Proves the
  dependency changes stand alone against HEAD source; the `src/bash.ts` type fix is needed
  only by the pending structured-output work, not by the upgrade itself.
- **Final-tree re-verification after comment/typing simplification in `src/bash.ts`:**
  `npm run precommit` exit 0 (4 files / 39 tests, audit 0 vulns); harness fixed/prefix/stock
  all OVERALL PASS, run-all exit 0. Feature detection (`outputSchema !== undefined` guard)
  preserved; inferred `createBashTool` outputSchema destructured directly with a single
  `as TSchema` cast (1.9.1 types it as `object`, so cast-free assignment is not possible).
- **Finding (not changed, out of scope):** `vitest.config.ts` sets
  `exclude: ["profiling/**", "node_modules/**"]`, which replaces vitest's defaults and is
  root-anchored. Any nested `node_modules` inside the repo (e.g. a scratch checkout) makes
  `npm run test` collect third-party `*.test.js` files and fail the gate. Hardening would be
  `"**/node_modules/**"`; left to the maintainer since test config is outside this change's
  scope. The failure above was scratch pollution, removed before the final green run.
- **Docs:** skill's `@types/node` claim corrected — types 26.x declare the Node 26 API surface
  for typechecking only (caret never selects 27.x); actual runtime is the CI matrix 22/24
  (pi-* engines >= 22.19.0); no narrower types baseline needed for current long-stable API
  usage. This note contains no host-specific paths or secrets; harness references are generic.

## Residual risks

1. minimatch override rides on an upstream exact pin; becomes stale (harmlessly) if
   upstream bumps minimatch — removal condition documented in the skill.
2. Vitest 5 / Vite config-loader-native warning (`vitest.config.ts` ESM-as-CJS) —
   pre-existing cosmetic warning, unchanged by this refresh.
3. `@types/node` 26 types on Node 22 runtime: typecheck green locally and in CI, but a
   future types-vs-runtime drift window is possible (documented in skill).
4. CI does not run `npm audit`; audit is local-precommit-only (documented in skill).
5. Peer floor `>=0.74.0` verified at export/signature level, not by running against
   0.74.0.
6. Pending uncommitted work (README.md, src/bash.ts, test/tools/bash-structured-output.test.ts)
   preserved untouched except the type-only fix above; publication is the parent's decision.