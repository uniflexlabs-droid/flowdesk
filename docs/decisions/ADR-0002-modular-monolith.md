# ADR-0002: Modular monolith and module boundaries

**Status:** Accepted · 2026-11-29

## Context

One developer can't run a distributed system well, but a single app without boundaries turns into code where every rule is written three times.

## Decision

- One Next.js application. Business code lives in `modules/<module>/` at the repo root (no `src/`).
- Each module exposes `index.ts`; nothing else in a module may be imported from outside it.
- Layers inside a module: `domain/` (pure rules, no Next.js or Supabase) ← `application/` (one use case per business operation) → `data/` (Supabase reads and writes). Server actions are thin: parse, authorise, call one use case, revalidate, return a `Result`.
- Routes in `app/` import module entry points and components, never Supabase directly.
- An operation that must be atomic across modules is one database function called by one use case.

Module list and ownership: mvp-plan §2.3. Layer rules: §2.4.

## Consequences

- A boundary lint rule (U01) fails the build on a forbidden import.
- Screens, jobs and webhooks that perform the same operation share the same use case.
