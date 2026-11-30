# Docs Move + Dependency Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the four non-root docs into `docs/` and upgrade every direct dependency in `app/web/package.json` to its latest published version without breaking typecheck, lint or build.

**Architecture:** Docs move is a `git mv` plus reference rewrites; root keeps only `README.md`, `AGENTS.md`, `RTK.md`. Dependency upgrade is a direct-range edit followed by `npm install`, then minimal call-site fixes for any major-version API changes.

**Tech Stack:** Next 16 / React 19 / TypeScript / npm workspaces.

**Spec:** `docs/superpowers/specs/2026-11-30-docs-move-and-dependency-upgrade-design.md`

## Global Constraints

- Only `README.md`, `AGENTS.md`, `RTK.md` remain at repo root.
- `WATCH_PARTY.md`, `AUDIT.md`, `UI-CSS-SSR.md` → `docs/`; `.claude/claude.md` → `docs/claude.md`.
- All direct deps go to absolute latest published versions, including majors.
- `package-lock.json` changes only via npm.
- Never track generated files (`node_modules`, `.next`, `next-env.d.ts`, `tsbuildinfo`) or `.env*`.
- Verification: fresh `rtk tsc --noEmit -p app/web/tsconfig.json`, `rtk npm run lint`, `rtk npm run build`; all must exit 0.
- No test suite exists; "tests" below means these verification commands.

## Review Focus

- **TypeScript 7 strictness / lib changes** — `tsc` must still compile all app and package files without new suppressions.
- **ESLint 10 flat-config compatibility** — `eslint` must run with 0 errors under the existing `app/web/eslint.config.mjs`.
- **Next 16 + React 19.3 API drift** — `next build` must still generate all routes, including the dynamic BFF handlers.
- **`framer-motion` 14 / `lucide-react` 1 / `@supabase/ssr` 0.12 breaking imports** — no runtime import errors and no unresolved named exports.
- **Broken doc links after the move** — no reference to a root-level path for moved docs remains in tracked markdown.

---

### Task 1: Move docs and rewrite references

**Files:**
- Move: `WATCH_PARTY.md` → `docs/WATCH_PARTY.md`
- Move: `AUDIT.md` → `docs/AUDIT.md`
- Move: `UI-CSS-SSR.md` → `docs/UI-CSS-SSR.md`
- Move: `.claude/claude.md` → `docs/claude.md`
- Modify: `AGENTS.md`, `docs/superpowers/plans/2026-11-07-audit-fixes.md`, `docs/claude.md`, `README.md` (only if it links to moved files)

- [ ] **Step 1: Move the files with git so history is preserved**

```bash
git mv WATCH_PARTY.md docs/WATCH_PARTY.md
git mv AUDIT.md docs/AUDIT.md
git mv UI-CSS-SSR.md docs/UI-CSS-SSR.md
git mv .claude/claude.md docs/claude.md
```

Expected: `git status --short` shows four renames; `.claude/` is empty and can be removed.

- [ ] **Step 2: Rewrite every tracked reference to the new paths**

Replace `WATCH_PARTY.md` → `docs/WATCH_PARTY.md`, `AUDIT.md` → `docs/AUDIT.md`, `UI-CSS-SSR.md` → `docs/UI-CSS-SSR.md`, `.claude/claude.md` → `docs/claude.md`. Check with:

```bash
grep -rn "WATCH_PARTY.md\|AUDIT.md\|UI-CSS-SSR.md\|claude.md" --include='*.md' . | grep -v node_modules
```

Expected: every match points at the new `docs/...` path (the design doc's historical "from" paths are fine).

- [ ] **Step 3: Verify no markdown remains at root except the three allowed files**

```bash
find . -maxdepth 1 -name '*.md' -print
```

Expected: `./AGENTS.md`, `./README.md`, `./RTK.md` only.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "docs: move feature and agent docs into docs/"
```

### Task 2: Upgrade all direct dependencies and fix fallout

**Files:**
- Modify: `app/web/package.json`, `package-lock.json`
- Modify as needed: only call sites that break under the new versions

- [ ] **Step 1: Set every direct dependency range in `app/web/package.json` to its latest published version**

Use the exact versions from `npm view <pkg> version` (2026-11-30): `@gsap/react` 2.1.2, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.119.2, `@vercel/analytics` 2.0.1, `axios` 1.21.1, `framer-motion` 14.14.0, `gsap` 3.15.1, `lenis` 1.3.29, `lucide-react` 1.84.0, `next` 16.4.6, `react` 19.3.1, `react-dom` 19.3.1, `react-loading-skeleton` 3.5.0, `three` 0.187.0, `@tailwindcss/postcss` 4.3.5, `@types/node` 26.6.11, `@types/react` 19.3.3, `@types/react-dom` 19.3.0, `@types/three` 0.187.0, `baseline-browser-mapping` 2.11.41, `eslint` 10.16.0, `eslint-config-next` 16.4.6, `tailwindcss` 4.3.5, `typescript` 7.0.2. Prefix each with `^`, preserving the existing key order.

- [ ] **Step 2: Install from npm so the lockfile is regenerated**

```bash
npm install
```

Expected: exit 0; no `ERESOLVE` peer conflicts; `git diff --stat package-lock.json` is non-empty.

- [ ] **Step 3: Run the verification gate**

```bash
rtk tsc --noEmit -p app/web/tsconfig.json
rtk npm run lint
rtk npm run build
```

Expected: all exit 0. If any fails, fix only the failing call site with the smallest change that restores the original behavior; do not add compatibility shims or downgrade a dependency.

- [ ] **Step 4: Check the security advisory state and report it**

```bash
npm audit --omit=dev
npm audit
```

Expected: both commands run; report the exact counts, do not apply `npm audit fix` blindly.

- [ ] **Step 5: Confirm the tree is clean of generated artifacts**

```bash
git status --short
git ls-files | grep -E '(^|/)\.env|\.next/|tsbuildinfo'
```

Expected: no generated or env files tracked; only intended source/lockfile/doc changes.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore(deps): upgrade all direct dependencies to latest"
```
