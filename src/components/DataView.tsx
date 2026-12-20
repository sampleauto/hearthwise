import { useRef, useState } from "react";
import { BackupError, createBackup, parseBackup } from "../lib/backup";
import { todayISO } from "../lib/dates";
import { buildCalendar } from "../lib/ics";
import { useStore } from "../store";
import { Icon } from "./Icon";

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataView({ notify }: { notify(message: string): void }) {
  const { data, tasks, today, replaceAll } = useStore();
  const fileInput = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  function exportJson() {
    const backup = createBackup(data, new Date());
    download(
      `hearthwise-backup-${todayISO()}.json`,
      JSON.stringify(backup, null, 2),
      "application/json",
    );
    notify("Backup downloaded");
  }

  function exportIcs() {
    const ics = buildCalendar(tasks, today, new Date());
    download("hearthwise-maintenance.ics", ics, "text/calendar");
    notify("Calendar file downloaded");
  }

  async function importFile(file: File) {
    setImportError(null);
    try {
      const restored = parseBackup(await file.text());
      const summary = `${restored.tasks.length} tasks, ${restored.completions.length} completions and ${restored.appliances.length} appliances`;
      if (!confirm(`Replace everything in Hearthwise with this backup (${summary})?`)) return;
      await replaceAll(restored);
      notify("Backup restored");
    } catch (err) {
      setImportError(err instanceof BackupError ? err.message : "Could not read that file.");
    }
  }

  return (
    <section aria-labelledby="data-heading">
      <div className="section-head">
        <div>
          <h1 id="data-heading">Your data</h1>
          <p className="muted">
            Everything is stored in this browser with IndexedDB. Your data never leaves your device.
          </p>
        </div>
      </div>

      <div className="data-grid">
        <article className="data-card">
          <Icon name="download" size={22} />
          <h2>Back up</h2>
          <p className="muted">
            Download all tasks, history and appliances as a JSON file. Keep it somewhere safe, or
            use it to move Hearthwise to another browser.
          </p>
          <button className="button primary" onClick={exportJson}>
            <Icon name="download" /> Export backup
          </button>
        </article>

        <article className="data-card">
          <Icon name="upload" size={22} />
          <h2>Restore</h2>
          <p className="muted">
            Load a Hearthwise backup file. This replaces what is currently stored here.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void importFile(file);
            }}
          />
          <button className="button" onClick={() => fileInput.current?.click()}>
            <Icon name="upload" /> Import backup
          </button>
          {importError && (
            <p className="form-error" role="alert">
              {importError}
            </p>
          )}
        </article>

        <article className="data-card">
          <Icon name="calendar" size={22} />
          <h2>Calendar reminders</h2>
          <p className="muted">
            Export each task's next due date as an .ics file for Google Calendar, Apple Calendar or
            Outlook. Re-export after marking tasks done to update it.
          </p>
          <button className="button" onClick={exportIcs} disabled={tasks.length === 0}>
            <Icon name="calendar" /> Export .ics
          </button>
        </article>

        <article className="data-card danger-zone">
          <Icon name="trash" size={22} />
          <h2>Start over</h2>
          <p className="muted">
            Erase every task, completion and appliance from this browser. Export a backup first if
            you might want it back.
          </p>
          <button
            className="button danger"
            onClick={async () => {
              if (confirm("Erase all Hearthwise data from this browser? This can't be undone.")) {
                await replaceAll({ tasks: [], completions: [], appliances: [] });
                notify("All data erased");
              }
            }}
          >
            <Icon name="trash" /> Erase all data
          </button>
        </article>
      </div>
    </section>
  );
}
