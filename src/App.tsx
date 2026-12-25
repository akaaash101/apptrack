import { useEffect, useRef, useState, type FormEvent } from "react";
import { reminders, safeLink, STAGES, stats, today, type Application, type Stage } from "./lib/apps";
import { sample } from "./lib/sample";
import { clean, importFile, toCsv } from "./lib/storage";
import { download, Shell, Stat } from "./ui";

const KEY = "apptrack.v1";
const blank = (): Application => ({ id: "", company: "", role: "", stage: "Applied", applied: today(), deadline: "", updated: today(), link: "", notes: "", interviewed: false });

function load(): Application[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown[]).map(clean).filter((a) => a !== null);
  } catch {
    return [];
  }
}

function Editor({ initial, onSave, onDelete, onClose }: { initial: Application; onSave: (a: Application) => void; onDelete: () => void; onClose: () => void }) {
  const [draft, setDraft] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const field = (key: "company" | "role" | "applied" | "deadline" | "link", label: string, type = "text", required = false) => (
    <label className="block text-sm text-muted">{label}
      <input type={type} required={required} className="input mt-1 text-ink" value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </label>
  );
  function submit(e: FormEvent) {
    e.preventDefault();
    if (draft.company.trim()) onSave(draft);
  }
  return (
    <dialog ref={dialog} onClose={onClose} aria-label="Application" className="card m-auto w-[min(32rem,92vw)] text-ink backdrop:bg-black/70">
      <form onSubmit={submit} className="space-y-3">
        <h2 className="text-lg font-semibold">{initial.id ? "Edit application" : "Add application"}</h2>
        {field("company", "Company", "text", true)}
        {field("role", "Role")}
        <label className="block text-sm text-muted">Stage
          <select className="input mt-1 text-ink" value={draft.stage} onChange={(e) => setDraft({ ...draft, stage: e.target.value as Stage })}>
            {STAGES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">{field("applied", "Date applied", "date")}{field("deadline", "Deadline", "date")}</div>
        {field("link", "Posting link (https://...)", "url")}
        <label className="block text-sm text-muted">Notes
          <textarea rows={3} className="input mt-1 text-ink" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary">Save</button>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          {initial.id && <button type="button" className="btn ml-auto text-bad" onClick={() => (confirming ? onDelete() : setConfirming(true))}>{confirming ? "Really delete?" : "Delete"}</button>}
        </div>
      </form>
    </dialog>
  );
}

export default function App() {
  const [apps, setApps] = useState<Application[]>(load);
  const [editing, setEditing] = useState<Application | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"board" | "table">("board");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(apps));
    } catch {
      setMessage("Your browser blocked saving. Export a backup before closing.");
    }
  }, [apps]);

  const s = stats(apps);
  const due = reminders(apps, today());
  const shown = apps.filter((a) => `${a.company} ${a.role} ${a.notes}`.toLowerCase().includes(query.toLowerCase()));

  function save(next: Application) {
    const old = apps.find((a) => a.id === next.id);
    const item = clean({
      ...next,
      id: next.id || crypto.randomUUID(),
      updated: !old || old.stage !== next.stage ? today() : old.updated,
      applied: next.stage === "Wishlist" ? next.applied : next.applied || today(),
      interviewed: next.interviewed || next.stage === "Interview" || next.stage === "Offer",
    });
    if (!item) return;
    setApps(old ? apps.map((a) => (a.id === item.id ? item : a)) : [item, ...apps]);
    setEditing(null);
  }
  const move = (app: Application, stage: Stage) => save({ ...app, stage });

  async function upload(file?: File) {
    if (!file) return;
    try {
      const added = importFile(await file.text());
      const have = new Set(apps.map((a) => a.id));
      setApps([...apps, ...added.map((a) => (have.has(a.id) ? { ...a, id: crypto.randomUUID() } : a))]);
      setMessage(`Imported ${added.length} application${added.length === 1 ? "" : "s"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? `Import failed: ${error.message}` : "Import failed.");
    }
  }

  const card = (a: Application) => (
    <li key={a.id} className="card p-3! text-sm">
      <button className="w-full cursor-pointer text-left" onClick={() => setEditing(a)}>
        <span className="block font-semibold">{a.company}</span>
        <span className="block text-muted">{a.role}</span>
        {a.deadline && a.stage === "Wishlist" && <span className="block text-warn">Due {a.deadline}</span>}
      </button>
      <select aria-label={`Stage for ${a.company}`} className="input mt-2" value={a.stage} onChange={(e) => move(a, e.target.value as Stage)}>
        {STAGES.map((x) => <option key={x}>{x}</option>)}
      </select>
      {safeLink(a.link) && <a className="mt-2 inline-block underline" href={a.link} target="_blank" rel="noreferrer">Posting</a>}
    </li>
  );

  return (
    <Shell title="AppTrack" tagline="Track internship applications, deadlines and follow-ups. Saved only in this browser.">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Sent" value={s.sent} />
        <Stat label="Response rate" value={`${s.responseRate}%`} />
        <Stat label="Interview rate" value={`${s.interviewRate}%`} />
        <Stat label="Offers" value={s.offers} tone="text-good" />
      </div>

      {due.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Needs attention</h2>
          <ul className="space-y-1 text-sm">
            {due.map((r) => (
              <li key={r.app.id + r.text}>
                <button className="cursor-pointer text-left" onClick={() => setEditing(r.app)}>
                  <strong>{r.app.company}</strong> <span className={r.urgent ? "text-bad" : "text-warn"}>{r.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => setEditing(blank())}>Add application</button>
        <input aria-label="Search applications" placeholder="Search" className="input w-48!" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn" onClick={() => setView(view === "board" ? "table" : "board")}>{view === "board" ? "Table view" : "Board view"}</button>
        <label className="btn">Import<input type="file" accept=".csv,.json" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
        <button className="btn" disabled={!apps.length} onClick={() => download("applications.csv", toCsv(apps), "text/csv")}>Export CSV</button>
        <button className="btn" disabled={!apps.length} onClick={() => download("apptrack-backup.json", JSON.stringify(apps, null, 2), "application/json")}>Backup</button>
      </div>
      {message && <p role="status" className="text-sm text-muted">{message}</p>}

      {apps.length === 0 ? (
        <section className="card text-center">
          <p className="mb-3">No applications yet.</p>
          <button className="btn" onClick={() => setApps(sample())}>Load sample data</button>
        </section>
      ) : view === "board" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STAGES.map((stage) => {
            const list = shown.filter((a) => a.stage === stage);
            return (
              <section key={stage} aria-label={stage} className="rounded-xl border border-line p-3">
                <h2 className="mb-2 font-semibold">{stage} <span className="text-muted">{list.length}</span></h2>
                <ul className="space-y-2">{list.map(card)}</ul>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted"><tr><th className="p-2">Company</th><th className="p-2">Role</th><th className="p-2">Stage</th><th className="p-2">Applied</th></tr></thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id} className="border-t border-line">
                  <td className="p-2"><button className="cursor-pointer underline" onClick={() => setEditing(a)}>{a.company}</button></td>
                  <td className="p-2">{a.role}</td><td className="p-2">{a.stage}</td><td className="p-2">{a.applied}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && <Editor key={editing.id} initial={editing} onSave={save} onClose={() => setEditing(null)}
        onDelete={() => { setApps(apps.filter((a) => a.id !== editing.id)); setEditing(null); }} />}
    </Shell>
  );
}
