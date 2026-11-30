"use client";

import { useMemo, useState } from "react";
import type { EmployeeReportCollaboration, EmployeeReportCollaborator, EmployeeReportDetail, EmployeeReportSaveResponse, EmployeeReportSupply } from "@adam/types";

type EmployeeReportFormProps = {
  report: EmployeeReportDetail;
};

const fieldClass =
  "min-h-12 w-full rounded-full border border-[color:var(--dipendenti-glass-border)] bg-[var(--dipendenti-glass-muted)] px-4 text-dipendenti-text outline-none focus:border-dipendenti-primary dark:text-dipendenti-dark-100";

export function EmployeeReportForm({ report }: EmployeeReportFormProps) {
  const [startAt, setStartAt] = useState(report.startAt);
  const [stopAt, setStopAt] = useState(report.stopAt);
  const [pause, setPause] = useState(report.pause);
  const [note, setNote] = useState(report.note);
  const [supplies, setSupplies] = useState(report.supplies);
  const [collaborations, setCollaborations] = useState(report.collaborations);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<EmployeeReportCollaborator[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [savedDuration, setSavedDuration] = useState(report.duration);
  const [pending, setPending] = useState(false);
  const duration = useMemo(() => previewDuration(startAt, stopAt, pause) || savedDuration, [pause, savedDuration, startAt, stopAt]);

  async function searchCollaborators(value: string) {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    const response = await fetch(`/api/employee/reports/collaborators?q=${encodeURIComponent(value.trim())}`, { cache: "no-store" });
    if (!response.ok) {
      setResults([]);
      return;
    }
    setResults((await response.json()) as EmployeeReportCollaborator[]);
  }

  function addCollaborator(collaborator: EmployeeReportCollaborator) {
    if (collaborations.some((item) => item.userId === collaborator.id)) return;
    setCollaborations((current) => [...current, { userId: collaborator.id, name: collaborator.name, startAt, stopAt, pause }]);
    setQuery("");
    setResults([]);
  }

  async function saveReport() {
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/employee/reports/${report.housekeepingId}`, {
        body: JSON.stringify({ startAt, stopAt, pause, note, supplies, collaborations }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      const payload = (await response.json()) as EmployeeReportSaveResponse | { message?: string | string[] };
      if (!response.ok) {
        const errorMessage = "message" in payload ? payload.message : null;
        setMessage(Array.isArray(errorMessage) ? errorMessage.join(" ") : errorMessage || "Report non salvato.");
        return;
      }
      if ("duration" in payload) {
        setSavedDuration(payload.duration);
        setMessage("Report salvato.");
      }
    } catch {
      setMessage("Report non salvato. Riprova.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void saveReport();
      }}
    >
      <section className="dipendenti-glass-strong grid gap-4 rounded-3xl border p-5">
        <h2 className="text-lg">Orari</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <TimeField label="Inizio" onChange={setStartAt} value={startAt} />
          <TimeField label="Fine" onChange={setStopAt} value={stopAt} />
          <TimeField label="Pausa" onChange={setPause} value={pause} />
        </div>
        <p className="text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">Durata calcolata: {duration || "—"}</p>
      </section>

      <section className="dipendenti-glass-strong grid gap-3 rounded-3xl border p-5">
        <h2 className="text-lg">Nota</h2>
        <textarea
          className="min-h-32 rounded-3xl border border-[color:var(--dipendenti-glass-border)] bg-[var(--dipendenti-glass-muted)] px-4 py-3 text-dipendenti-text outline-none focus:border-dipendenti-primary dark:text-dipendenti-dark-100"
          maxLength={5000}
          onChange={(event) => setNote(event.target.value)}
          value={note}
        />
      </section>

      <section className="dipendenti-glass-strong grid gap-4 rounded-3xl border p-5">
        <h2 className="text-lg">Forniture</h2>
        <div className="grid gap-4">
          {supplies.map((supply) => (
            <SupplyFields key={supply.id} onChange={(next) => setSupplies((current) => current.map((item) => (item.id === next.id ? next : item)))} supply={supply} />
          ))}
        </div>
      </section>

      <section className="dipendenti-glass-strong grid gap-3 rounded-3xl border p-5">
        <h2 className="text-lg">Collaboratori</h2>
        <label className="grid gap-1.5 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
          <span className="pl-4">Cerca per nome</span>
          <input className={fieldClass} onChange={(event) => void searchCollaborators(event.target.value)} value={query} />
        </label>
        {results.length > 0 ? (
          <ul className="grid gap-2">
            {results.map((result) => (
              <li key={result.id}>
                <button className="min-h-11 w-full rounded-full border border-[color:var(--dipendenti-glass-border)] px-4 text-left" onClick={() => addCollaborator(result)} type="button">
                  {result.name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {collaborations.map((collaboration) => (
          <CollaborationFields
            key={collaboration.userId}
            collaboration={collaboration}
            onChange={(next) => setCollaborations((current) => current.map((item) => (item.userId === next.userId ? next : item)))}
            onRemove={() => setCollaborations((current) => current.filter((item) => item.userId !== collaboration.userId))}
          />
        ))}
      </section>

      {message ? <p className="rounded-2xl border border-[color:var(--dipendenti-glass-border)] px-4 py-3 text-sm">{message}</p> : null}
      <button className="min-h-12 rounded-full bg-dipendenti-primary px-5 text-dipendenti-on-primary disabled:opacity-65 dark:bg-dipendenti-dark-300 dark:text-dipendenti-dark-950" disabled={pending} type="submit">
        {pending ? "Salvataggio" : "Salva report"}
      </button>
    </form>
  );
}

function TimeField({ label, onChange, value }: { label: string; onChange: (value: string) => void; value: string }) {
  return (
    <label className="grid gap-1.5 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
      <span className="pl-4">{label}</span>
      <input className={fieldClass} onChange={(event) => onChange(event.target.value)} type="time" value={value} />
    </label>
  );
}

function SupplyFields({ onChange, supply }: { onChange: (supply: EmployeeReportSupply) => void; supply: EmployeeReportSupply }) {
  return (
    <fieldset className="grid gap-2 border-t border-[color:var(--dipendenti-glass-border)] pt-3">
      <legend className="text-sm">{supply.name}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <NumberSupply label="Puliti" onChange={(clean) => onChange({ ...supply, clean })} value={supply.clean} />
        <NumberSupply label="Sporchi" onChange={(dirty) => onChange({ ...supply, dirty })} value={supply.dirty} />
        <NumberSupply label="Quantità" onChange={(quantity) => onChange({ ...supply, quantity })} value={supply.quantity} />
        <NumberSupply label="Numero" onChange={(number) => onChange({ ...supply, number })} value={supply.number} />
        <TextSupply label="Marca" onChange={(brand) => onChange({ ...supply, brand })} value={supply.brand} />
        <TextSupply label="Testo" onChange={(text) => onChange({ ...supply, text })} value={supply.text} />
      </div>
    </fieldset>
  );
}

function NumberSupply({ label, onChange, value }: { label: string; onChange: (value: number) => void; value: number | null }) {
  if (value === null) return null;
  return (
    <label className="grid gap-1 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
      <span className="pl-4">{label}</span>
      <input className={fieldClass} min={0} onChange={(event) => onChange(Number(event.target.value))} type="number" value={value} />
    </label>
  );
}

function TextSupply({ label, onChange, value }: { label: string; onChange: (value: string) => void; value: string | null }) {
  if (value === null) return null;
  return (
    <label className="grid gap-1 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
      <span className="pl-4">{label}</span>
      <input className={fieldClass} onChange={(event) => onChange(event.target.value)} value={value} />
    </label>
  );
}

function CollaborationFields({
  collaboration,
  onChange,
  onRemove,
}: {
  collaboration: EmployeeReportCollaboration;
  onChange: (collaboration: EmployeeReportCollaboration) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid gap-2 rounded-3xl border border-[color:var(--dipendenti-glass-border)] p-3">
      <div className="flex items-center justify-between gap-3">
        <p>{collaboration.name}</p>
        <button className="text-sm text-dipendenti-primary dark:text-dipendenti-dark-100" onClick={onRemove} type="button">
          Rimuovi
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <TimeField label="Inizio" onChange={(startAt) => onChange({ ...collaboration, startAt })} value={collaboration.startAt} />
        <TimeField label="Fine" onChange={(stopAt) => onChange({ ...collaboration, stopAt })} value={collaboration.stopAt} />
        <TimeField label="Pausa" onChange={(pause) => onChange({ ...collaboration, pause })} value={collaboration.pause} />
      </div>
    </div>
  );
}

function previewDuration(startAt: string, stopAt: string, pause: string): string {
  const start = minutesOf(startAt);
  const stop = minutesOf(stopAt);
  if (start === null || stop === null) return "";
  const pauseMinutes = pause ? minutesOf(pause) ?? 0 : 0;
  let minutes = stop - start;
  if (minutes < 0) minutes += 24 * 60;
  minutes = Math.max(0, minutes - pauseMinutes);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

function minutesOf(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}
