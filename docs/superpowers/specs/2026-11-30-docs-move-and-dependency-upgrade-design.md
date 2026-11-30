# Docs move + latest dependencies

## Intent

Move the human-facing docs out of the repo root into the existing `docs/` folder, and bring every direct dependency in `app/web/package.json` to its current latest published version (including Next.js). Leave a clean, compiling repo on `feat/monorepo-migration`.

## Goals

- `WATCH_PARTY.md`, `AUDIT.md`, `UI-CSS-SSR.md` and `.claude/claude.md` live in `docs/`, with all references updated.
- Only `README.md`, `AGENTS.md` and `RTK.md` remain at the repo root.
- All direct deps pinned to latest (`npm view <pkg> version` as of 2026-11-30), including major bumps.
- Fresh `tsc`, `lint`, `build` pass; no generated files tracked; working tree clean.

## Non-goals / anti-goals

- No migration of `AGENTS.md`, `README.md` or `RTK.md`.
- No update of transitive packages individually — npm resolves them from the new direct ranges.
- No framework rewrite to accommodate a major bump; fix only what the upgrade actually breaks.

## Constraints

- Next 16 serves static files from `public/` in `app/web`; keep the symlink as-is.
- `eslint-config-next@16.4.6` accepts ESLint ≥9 and TS ≥3.3.1; React 19 satisfies the peers of the upgraded libs.
- No test suite exists, so verification is typecheck + lint + build only.
- `package-lock.json` changes only through npm.

## Approaches

1. **Docs — chosen (user correction):** move `WATCH_PARTY.md`, `AUDIT.md`, `UI-CSS-SSR.md` and `.claude/claude.md` into `docs/` (as `docs/claude.md`). Update references in `AGENTS.md` and `docs/claude.md` itself. Only README/AGENTS/RTK stay at root.
2. **Docs — rejected:** move every markdown into a new `doc/` and add root stubs. Breaks `@RTK.md`, agent-rule discovery and README conventions for no gain.

3. **Deps — chosen:** set every direct dependency to its latest published version, including majors (Next 16.4.6, React 19.3.1, TypeScript 7.0.2, ESLint 10, framer-motion 14, lucide-react 1.84, `@supabase/ssr` 0.12.7, `@vercel/analytics` 2.0.1, and the smaller patches). Highest chance of drift, but matches "latest" and is verifiable by build.
4. **Deps — rejected:** latest within current majors only. Would leave Next 16.4.6 but skip the majors the user explicitly asked for.

## Decisions left to the builder

- Exact fixes for whatever breaks under TypeScript 7 / ESLint 10 / framer-motion 14: handle at the smallest call site, no compatibility shims.
- Commit shape: one docs commit, one dependency commit, both on `feat/monorepo-migration`.
- Report any advisories remaining after the upgrade rather than silently applying `npm audit fix`.
