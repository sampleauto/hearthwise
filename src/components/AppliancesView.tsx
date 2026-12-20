import { useState, type FormEvent } from "react";
import { diffDays, formatDate, isValidISODate } from "../lib/dates";
import { warrantyStatus, type WarrantyStatus } from "../lib/recurrence";
import { newId, type Appliance } from "../lib/types";
import { useStore } from "../store";
import { WarrantyPill } from "./Badges";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

const WARRANTY_ORDER: Record<WarrantyStatus, number> = {
  "ending-soon": 0,
  active: 1,
  none: 2,
  expired: 3,
};

export function AppliancesView({ notify }: { notify(message: string): void }) {
  const { data, today } = useStore();
  const [editing, setEditing] = useState<Appliance | "new" | null>(null);

  const appliances = data.appliances
    .map((a) => ({ ...a, warranty: warrantyStatus(a.warrantyEnd, today) }))
    .sort(
      (a, b) =>
        WARRANTY_ORDER[a.warranty] - WARRANTY_ORDER[b.warranty] ||
        (a.warrantyEnd ?? "").localeCompare(b.warrantyEnd ?? "") ||
        a.name.localeCompare(b.name),
    );
  const endingSoon = appliances.filter((a) => a.warranty === "ending-soon").length;

  return (
    <section aria-labelledby="appliances-heading">
      <div className="section-head">
        <div>
          <h1 id="appliances-heading">Appliances</h1>
          <p className="muted">
            Model and serial numbers, manuals and warranties in one place.
            {endingSoon > 0 && (
              <strong className="warn-text">
                {" "}
                {endingSoon === 1 ? "1 warranty ends soon." : `${endingSoon} warranties end soon.`}
              </strong>
            )}
          </p>
        </div>
        <div className="actions">
          <button className="button primary" onClick={() => setEditing("new")}>
            <Icon name="plus" /> New appliance
          </button>
        </div>
      </div>

      {appliances.length === 0 ? (
        <div className="empty-card">
          <Icon name="box" size={28} />
          <p>
            Add your furnace, fridge, water heater and other appliances to keep model numbers and
            warranty dates handy.
          </p>
        </div>
      ) : (
        <ul className="appliance-grid" role="list">
          {appliances.map((a) => {
            const linked = data.tasks.filter((t) => t.applianceId === a.id).length;
            return (
              <li key={a.id} className={`appliance-card warranty-${a.warranty}`}>
                <div className="appliance-top">
                  <div>
                    <h2 className="appliance-name">{a.name}</h2>
                    <p className="muted">{[a.brand, a.model].filter(Boolean).join(" · ") || "—"}</p>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={`Edit ${a.name}`}
                    onClick={() => setEditing(a)}
                  >
                    <Icon name="edit" />
                  </button>
                </div>
                <WarrantyPill status={a.warranty} />
                <dl className="appliance-facts">
                  {a.warrantyEnd && (
                    <div>
                      <dt>Warranty ends</dt>
                      <dd>
                        <time dateTime={a.warrantyEnd}>{formatDate(a.warrantyEnd)}</time>
                        {a.warranty === "ending-soon" && (
                          <span className="muted"> ({diffDays(today, a.warrantyEnd)} days)</span>
                        )}
                      </dd>
                    </div>
                  )}
                  {a.purchaseDate && (
                    <div>
                      <dt>Purchased</dt>
                      <dd>
                        <time dateTime={a.purchaseDate}>{formatDate(a.purchaseDate)}</time>
                      </dd>
                    </div>
                  )}
                  {a.serialNumber && (
                    <div>
                      <dt>Serial</dt>
                      <dd className="mono">{a.serialNumber}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Tasks</dt>
                    <dd>{linked === 0 ? "None linked" : linked}</dd>
                  </div>
                </dl>
                {a.notes && <p className="notes small">{a.notes}</p>}
                {a.manualUrl && (
                  <a className="text-link" href={a.manualUrl} target="_blank" rel="noreferrer">
                    <Icon name="link" size={15} /> Manual
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <Modal
          title={editing === "new" ? "New appliance" : "Edit appliance"}
          onClose={() => setEditing(null)}
        >
          <ApplianceForm
            appliance={editing === "new" ? undefined : editing}
            onDone={(message) => {
              setEditing(null);
              if (message) notify(message);
            }}
          />
        </Modal>
      )}
    </section>
  );
}

function ApplianceForm({
  appliance,
  onDone,
}: {
  appliance?: Appliance;
  onDone(message?: string): void;
}) {
  const { saveAppliance, deleteAppliance } = useStore();
  const [form, setForm] = useState({
    name: appliance?.name ?? "",
    brand: appliance?.brand ?? "",
    model: appliance?.model ?? "",
    serialNumber: appliance?.serialNumber ?? "",
    purchaseDate: appliance?.purchaseDate ?? "",
    warrantyEnd: appliance?.warrantyEnd ?? "",
    manualUrl: appliance?.manualUrl ?? "",
    notes: appliance?.notes ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return setError("Give the appliance a name.");
    for (const key of ["purchaseDate", "warrantyEnd"] as const) {
      if (form[key] && !isValidISODate(form[key])) return setError("Check the dates.");
    }
    const url = form.manualUrl.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      return setError("The manual link should start with http:// or https://");
    }
    await saveAppliance({
      id: appliance?.id ?? newId(),
      createdAt: appliance?.createdAt ?? new Date().toISOString(),
      name: form.name.trim(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      serialNumber: form.serialNumber.trim(),
      purchaseDate: form.purchaseDate || null,
      warrantyEnd: form.warrantyEnd || null,
      manualUrl: url,
      notes: form.notes.trim(),
    });
    onDone(appliance ? undefined : `Added ${form.name.trim()}`);
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Name</span>
        <input
          value={form.name}
          onChange={set("name")}
          placeholder="e.g. Furnace"
          autoFocus
          required
        />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Brand</span>
          <input value={form.brand} onChange={set("brand")} />
        </label>
        <label className="field">
          <span>Model</span>
          <input value={form.model} onChange={set("model")} />
        </label>
      </div>
      <label className="field">
        <span>Serial number</span>
        <input value={form.serialNumber} onChange={set("serialNumber")} className="mono" />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Purchase date</span>
          <input type="date" value={form.purchaseDate} onChange={set("purchaseDate")} />
        </label>
        <label className="field">
          <span>Warranty ends</span>
          <input type="date" value={form.warrantyEnd} onChange={set("warrantyEnd")} />
        </label>
      </div>
      <label className="field">
        <span>Manual link</span>
        <input
          type="url"
          value={form.manualUrl}
          onChange={set("manualUrl")}
          placeholder="https://"
        />
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea
          value={form.notes}
          onChange={set("notes")}
          rows={3}
          placeholder="Filter sizes, installer, parts…"
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions spread">
        {appliance ? (
          <button
            type="button"
            className="button danger ghost"
            onClick={async () => {
              if (confirm(`Delete ${appliance.name}? Linked tasks are kept.`)) {
                await deleteAppliance(appliance.id);
                onDone(`Deleted ${appliance.name}`);
              }
            }}
          >
            <Icon name="trash" /> Delete
          </button>
        ) : (
          <span />
        )}
        <div className="actions">
          <button type="button" className="button ghost" onClick={() => onDone()}>
            Cancel
          </button>
          <button type="submit" className="button primary">
            {appliance ? "Save changes" : "Add appliance"}
          </button>
        </div>
      </div>
    </form>
  );
}
