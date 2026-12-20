<div align="center">

# Hearthwise

**A local-first home maintenance tracker. Your data never leaves your device.**

Never forget the furnace filter, the smoke detector test or the gutters again.

[Live demo](https://example.com/hearthwise) _(coming soon)_ · [Quick start](#quick-start) · [Roadmap](#roadmap) · [Contributing](CONTRIBUTING.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png" />
  <img alt="Hearthwise showing recurring maintenance tasks sorted by due date, with overdue, due soon and on track counts" src="docs/screenshot-light.png" width="900" />
</picture>

</div>

## Features

- **Recurring tasks.** Give each task a name, an area (HVAC, Plumbing, Safety, Appliances, Exterior, Yard or Other), a repeat interval in days, weeks, months or years, and notes. Tasks are sorted by due date and marked **overdue**, **due soon** or **OK**.
- **One-tap "done".** Log a completion with its date, an optional cost and a note. The next due date moves forward from the day you did it, and every task keeps its full history and total spent.
- **See what's coming up.** A forecast shows the jobs due over the next 3, 6 or 12 months, the spending to expect, based on what each task cost you before, and a **shopping list** of the supplies those jobs need. Add a filter size or battery type to a task once, and it shows up on the list with how many you'll need. Copy the list into your notes before you head to the store.
- **Starter templates.** Pick from common jobs on first run: HVAC filters, smoke detectors, water heater flush, dryer vent, gutters, fridge filter, GFCI outlets, fire extinguisher and more.
- **Appliances.** Keep brand, model, serial number, purchase date, warranty end date, a manual link and notes together. Warranties that end within 60 days are flagged, and tasks can link to an appliance.
- **Calendar reminders.** Export upcoming due dates as an `.ics` file that works in Google Calendar, Apple Calendar, Outlook and others.
- **Backup and restore.** Export everything to a JSON file and import it on any browser.
- **Pleasant to use.** Responsive, keyboard-friendly and screen-reader-friendly, with light and dark themes.

<p align="center">
  <img alt="The forecast view: expected spending by month and a shopping list of filters and batteries" src="docs/forecast-light.png" width="800" />
</p>

## Your data stays local

Hearthwise has no backend, no accounts, no analytics and no tracking. Everything is stored in your browser with IndexedDB, and **your data never leaves your device**. The app is a set of static files, so you can host it anywhere or run it on your own machine.

Because data lives in one browser, export a backup now and then (see [Backup and restore](#backup-and-restore)).

## Quick start

### With pnpm

Requires Node 24 and pnpm 11.

```sh
git clone https://github.com/sampleauto/hearthwise.git
cd hearthwise
pnpm install
pnpm dev
```

Open http://localhost:5173.

### With Docker

```sh
git clone https://github.com/sampleauto/hearthwise.git
cd hearthwise
docker compose up -d
```

Open http://localhost:8080. The image builds the app and serves the static files with nginx.

## Backup and restore

Open the **Data** page:

- **Export backup** downloads `hearthwise-backup-YYYY-MM-DD.json` with all tasks, completions and appliances.
- **Import backup** checks the file and, after you confirm, replaces what is stored in this browser.
- **Export .ics** downloads each task's next due date as an all-day event with a 9:00 reminder. Overdue tasks are placed on today. Re-export after marking tasks done; events keep stable IDs, so calendar apps that support updates will refresh them.

## How due dates work

- A task's next due date is its **latest completion plus its interval**. A task that was never done is due on its first due date.
- Month and year intervals keep the day of the month, clamped to the end of shorter months: done on Jan 31 with a monthly interval means due on Feb 28 (Feb 29 in a leap year). A yearly task done on Feb 29 is next due on Feb 28.
- A task is **due soon** within about a fifth of its interval before the due date (between 1 and 14 days).

The forecast assumes each job is done on its due date, estimates its cost as the average of the last three logged costs, and leaves out tasks that have no cost logged yet.

This logic lives in pure modules in [`src/lib`](src/lib) with thorough unit tests.

## Development

| Script              | What it does                            |
| ------------------- | --------------------------------------- |
| `pnpm dev`          | Start the dev server                    |
| `pnpm build`        | Typecheck and build to `dist/`          |
| `pnpm typecheck`    | Run TypeScript                          |
| `pnpm lint`         | Run oxlint                              |
| `pnpm format`       | Format with Prettier                    |
| `pnpm format:check` | Check formatting                        |
| `pnpm test`         | Run unit tests with Vitest              |
| `pnpm test:e2e`     | Build and run the Playwright smoke test |

Built with React 19, TypeScript, Vite and plain CSS. Storage is a small IndexedDB wrapper with no dependencies.

## Roadmap

- [ ] Installable PWA with offline support
- [ ] Browser notifications for due tasks
- [ ] Seasonal tasks (only in spring and fall, for example)
- [ ] Attach photos and receipts to completions
- [ ] Multiple homes or properties
- [ ] Cost summaries by area and year
- [ ] More starter templates and translations
- [ ] Optional sync between your own devices, without a central server

Have an idea? [Open a feature request](https://github.com/sampleauto/hearthwise/issues/new/choose).

## Contributing

Contributions are welcome, from new templates to bug fixes. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## License

[MIT](LICENSE)
