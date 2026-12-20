# Contributing to Hearthwise

Thanks for helping! Hearthwise is a small, friendly project, and every contribution counts: bug reports, new starter templates, design polish, docs and code.

## Ground rules

- Hearthwise is **local-first**. Features must work without a server or account, and data must never leave the user's device unless they export it themselves.
- Keep it a consumer app for people looking after their homes.
- Be kind. Assume good intent and help newcomers.

## Getting set up

You need Node 24 and pnpm 11 (`corepack enable` or `npm i -g pnpm@11`).

```sh
pnpm install
pnpm dev
```

Before opening a pull request, run the same checks as CI:

```sh
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm test:e2e   # first time: pnpm exec playwright install chromium
```

## Project layout

```
src/
  lib/          Pure logic: dates, recurrence, forecast, .ics, backup, templates (tested)
  components/   React views and forms
  store.tsx     App state, backed by IndexedDB
e2e/            Playwright smoke test
```

Date and recurrence rules belong in `src/lib` as pure functions with Vitest tests. Please add tests for any edge case you touch, especially month ends and leap years.

## Adding a starter template

Templates live in [`src/lib/templates.ts`](src/lib/templates.ts). Give each one a stable `id`, a clear name, an area, an interval and a short practical note.

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Keep each pull request focused on one change.
3. Add or update tests and docs.
4. Describe what changed and why. Screenshots help for UI changes.

## Reporting bugs and ideas

Use the [issue templates](https://github.com/sampleauto/hearthwise/issues/new/choose). For bugs, include your browser and steps to reproduce. Please don't attach a backup file with personal details.
