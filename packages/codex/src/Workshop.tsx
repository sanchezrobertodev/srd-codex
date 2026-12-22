import { useEffect, useRef, useState } from "react";
import { cap, chapterName } from "./entries";
import { SPECS } from "./filters";
import { CODEX_CHAPTERS, type CodexChapter } from "./route";
import { CreatureMark, SchoolMark, SizeMark, Price } from "./Marks";
import { Art, Dialog, hasViewer, standalone, useStudio, ViewModel } from "./Studio";
import { findModel, models, selectedModel } from "./models";
import { decodeBook, encodeBook, fields, fieldText, kinds, makeBrew, summary, validateBrew, type Brew, type Field } from "./homebrew";

const artOptions = Object.fromEntries(
  CODEX_CHAPTERS.map(({ id }) => [
    id,
    [...SPECS[id].items].map((it) => ({ id: it.id, name: it.name })).sort((a, b) => a.name.localeCompare(b.name)),
  ]),
) as Record<CodexChapter, { id: string; name: string }[]>;

export function BrewPage({ brew, preview = false }: { brew: Brew; preview?: boolean }) {
  const { chapter, art, name, fields: v } = brew;
  const studio = useStudio();
  const all = fields[chapter];
  const model = hasViewer() ? selectedModel(brew) : undefined;
  const abilities = all.filter((f) => f.ability);
  const secondary =
    chapter === "bestiary"
      ? ["size", "type", "align"]
      : chapter === "spells"
        ? ["lvl", "school"]
        : chapter === "armory"
          ? ["kind", "type"]
          : [];
  const overview = all.filter((f) => !f.ability && !f.long && v[f.key] && !secondary.includes(f.key));
  return (
    <article className="brew-page statblock">
      <div className="brew-byline">
        <span>Homebrew · {kinds[chapter]}</span>
        {!preview && studio && (
          <button className="folio-button" onClick={() => studio.open({ page: "editor", draft: brew })}>
            Edit entry
          </button>
        )}
      </div>
      <header>
        <h2 className="statblock-title">{name.trim() || `Untitled ${kinds[chapter].toLowerCase()}`}</h2>
        {chapter === "bestiary" && (
          <p className="italic">
            <SizeMark size={v.size!} />
            {cap(v.size!)} <CreatureMark type={v.type!} />
            {v.type}
            {v.align && ", " + v.align}
          </p>
        )}
        {chapter === "spells" && (
          <p className="italic">
            <SchoolMark school={v.school!} />
            {summary(brew)}
          </p>
        )}
        {chapter === "armory" && (
          <p className="italic">
            {fieldText(all[0]!, v.kind!)}
            {v.type && " · " + v.type}
          </p>
        )}
      </header>
      {(art || model) && (
        <div className="brew-art">
          {art ? <Art chapter={chapter} id={art} /> : model && <Art chapter={model.chapter} id={model.id} />}
          {!preview && model && <ViewModel chapter={model.chapter} id={model.id} />}
        </div>
      )}
      <dl className="codex-glance" aria-label="At a glance">
        {overview.map((f) => (
          <div key={f.key} className="codex-fact">
            <dt>{f.label}</dt>
            <dd>{f.key === "cost" ? <Price gp={Number(v.cost)} /> : fieldText(f, v[f.key]!)}</dd>
          </div>
        ))}
      </dl>
      <hr className="statblock-rule" />
      {abilities.length > 0 && (
        <table className="codex-abilities">
          <caption className="sr-only">Ability scores</caption>
          <thead>
            <tr>
              {abilities.map((f) => (
                <th key={f.key}>{f.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {abilities.map((f) => {
                const n = v[f.key],
                  mod = Math.floor((Number(n) - 10) / 2);
                return (
                  <td key={f.key}>
                    {n ? (
                      <>
                        {n}{" "}
                        <span>
                          ({mod >= 0 ? "+" : ""}
                          {mod})
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      )}
      {all
        .filter((f) => f.long && v[f.key]?.trim())
        .map((f) => (
          <section key={f.key}>
            <h3 className="statblock-section">{f.label}</h3>
            <p>{v[f.key]}</p>
          </section>
        ))}
    </article>
  );
}

function Input({ field: f, value, change }: { field: Field; value: string; change: (text: string) => void }) {
  const props = { value, onChange: (e: { target: { value: string } }) => change(e.target.value) };
  return (
    <label className={f.long ? "full" : f.ability ? "score" : ""}>
      {f.label}
      {f.long ? (
        <textarea {...props} rows={3} maxLength={12000} placeholder={f.hint} />
      ) : f.options ? (
        <select {...props}>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : f.bounds ? (
        <input {...props} required type="number" min={f.bounds[0]} max={f.bounds[1]} step={f.bounds[2]} />
      ) : (
        <input {...props} maxLength={240} placeholder={f.hint} />
      )}
    </label>
  );
}

function exportBook(entries: Brew[]) {
  const blob = new Blob([encodeBook(entries)], { type: "application/json" });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = "codex-homebrew.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
function newId() {
  return "hb-" + Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, "0")).join("");
}

export function Workshop({ initial, navigate }: { initial: Brew; navigate: (chapter: CodexChapter, id?: string) => void }) {
  const { entries, persist, open, warning } = useStudio()!;
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<"form" | "preview" | "library">("form");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const { chapter, art, id } = draft;
  useEffect(() => {
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  function discard() {
    return !busy && (!dirty || window.confirm("Discard your unsaved changes?"));
  }
  function replace(next: Brew, unsaved = false) {
    if (!discard()) return;
    setDraft(next);
    setDirty(unsaved);
    setTab("form");
    setMessage("");
    form.current?.scrollTo(0, 0);
  }
  function update(changes: Partial<Brew>) {
    setDraft((old) => ({ ...old, ...changes }));
    setDirty(true);
    setMessage("");
  }
  function save() {
    try {
      const item = validateBrew({ ...draft, id: id || newId() });
      persist([item, ...entries.filter((other) => other.id !== item.id)]);
      navigate(item.chapter, item.id);
    } catch (e) {
      setMessage((e as Error).message);
      setTab("form");
    }
  }
  function remove() {
    if (!confirm(`Delete “${entries.find((b) => b.id === id)?.name ?? draft.name}” from this browser?`)) return;
    try {
      persist(entries.filter((other) => other.id !== id));
      navigate(chapter);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  async function readFile(source: File, picture: boolean) {
    setBusy(true);
    try {
      if (picture) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(source.type) || source.size > 290000)
          throw Error("Choose a PNG, JPEG or WebP up to 290 KB.");
        const reader = new FileReader();
        const data = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(Error("Cannot read this image."));
          reader.readAsDataURL(source);
        });
        const img = new Image();
        img.src = data;
        await img.decode();
        update({ art: data });
      } else {
        if (source.size > 6000000) throw Error("Choose a file smaller than 6 MB.");
        const batch = decodeBook(await source.text());
        const add = batch.filter((b) => !entries.some((x) => x.id === b.id));
        if (add.length) persist([...add, ...entries]);
        setMessage(`Imported ${add.length}. Skipped ${batch.length - add.length} existing entries.`);
        setQuery("");
      }
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const matching = entries.filter((b) => b.name.toLowerCase().includes(query.toLowerCase().trim()));
  const custom = art.startsWith("data:");
  const match = findModel(chapter, art);
  const close = () => {
    if (discard()) open(null);
  };
  return (
    <Dialog title="Homebrew" close={close} className="workshop">
      <header className="studio-head">
        <h2>Homebrew</h2>
        <nav aria-label="Homebrew">
          <button aria-pressed={tab === "form"} onClick={() => setTab("form")}>
            {id ? "Edit entry" : "New entry"}
          </button>
          <button className="preview-switch" aria-pressed={tab === "preview"} onClick={() => setTab("preview")}>
            Preview
          </button>
          <button aria-pressed={tab === "library"} onClick={() => setTab("library")}>
            My entries ({entries.length})
          </button>
        </nav>
        <button className="studio-close" aria-label="Close homebrew" onClick={close}>
          ×
        </button>
      </header>
      {tab === "library" ? (
        <section className="brew-library scrollbar-thin">
          <div className="library-bar">
            <input
              type="search"
              aria-label="Find my entries"
              placeholder="Find my entries"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="folio-button" disabled={busy} onClick={() => file.current?.click()}>
              Import JSON
            </button>
            <input
              type="file"
              hidden
              accept=".json,application/json"
              ref={file}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void readFile(f, false);
                e.target.value = "";
              }}
            />
            <button className="folio-button" disabled={!entries.length} onClick={() => exportBook(entries)}>
              Export all
            </button>
            <button className="folio-button primary" onClick={() => replace(makeBrew(chapter))}>
              + New entry
            </button>
          </div>
          <p>
            Saved in this browser. Export your entries to back them up or move them to another device. Imports keep existing entries.
          </p>
          {!matching.length && <h3>{entries.length ? "No matching entries" : "Your first entry will appear here."}</h3>}
          {matching.map((b) => (
            <div key={b.id} className="library-row">
              <button
                onClick={() => {
                  if (discard()) navigate(b.chapter, b.id);
                }}
              >
                {b.art && <Art chapter={b.chapter} id={b.art} small />}
                <span>
                  <strong>{b.name}</strong>
                  <small>
                    {chapterName(b.chapter)} · {summary(b)}
                  </small>
                </span>
              </button>
              <button className="folio-button" onClick={() => replace(b)}>
                Edit
              </button>
              <button className="folio-button" onClick={() => replace({ ...b, id: "", name: (b.name + " copy").slice(0, 80) }, true)}>
                Duplicate
              </button>
            </div>
          ))}
        </section>
      ) : (
        <div className="workshop-body" data-tab={tab}>
          <form
            id="brew-form"
            className="brew-form scrollbar-thin"
            ref={form}
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            onInvalid={(e) => {
              if (tab === "preview") {
                e.preventDefault();
                setTab("form");
                const input = e.target as HTMLInputElement;
                requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(":invalid")?.focus());
                setMessage(input.validationMessage);
              }
            }}
          >
            <div className="form-title">
              <h3>
                {id ? "Edit" : "Create"} {id ? "" : chapter === "armory" ? "an" : "a"} {kinds[chapter].toLowerCase()}
              </h3>
              {!id && (
                <button type="button" className="folio-button" onClick={() => replace(makeBrew(chapter, true), true)}>
                  Use example
                </button>
              )}
            </div>
            <div className="brew-grid">
              <label>
                Entry type
                <select disabled={!!id || busy} value={chapter} onChange={(e) => replace(makeBrew(e.target.value as CodexChapter))}>
                  {CODEX_CHAPTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {kinds[c.id]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Name (required)
                <input
                  autoFocus
                  required
                  maxLength={80}
                  value={draft.name}
                  placeholder={makeBrew(chapter, true).name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              <div className="full art-choice">
                <label>
                  Illustration
                  <select value={custom ? "upload" : art} onChange={(e) => update({ art: e.target.value })}>
                    <option value="">No illustration</option>
                    {custom && <option value="upload">Uploaded picture</option>}
                    {standalone && art && !custom && <option value={art}>Available on the website</option>}
                    {!standalone &&
                      artOptions[chapter].map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                          {findModel(chapter, o.id) ? " · 3D" : ""}
                        </option>
                      ))}
                  </select>
                </label>
                <button type="button" className="folio-button" disabled={busy} onClick={() => upload.current?.click()}>
                  Upload picture
                </button>
                <input
                  type="file"
                  hidden
                  ref={upload}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void readFile(f, true);
                    e.target.value = "";
                  }}
                />
              </div>
              {hasViewer() && (
                <label className="full">
                  3D model
                  <select value={draft.model} onChange={(e) => update({ model: e.target.value })}>
                    <option value="auto">{match ? "Match illustration · " + match.name : "Match illustration when available"}</option>
                    <option value="">None</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {fields[chapter].map((f) => (
                <Input
                  key={f.key}
                  field={f}
                  value={draft.fields[f.key]!}
                  change={(value) => update({ fields: { ...draft.fields, [f.key]: value } })}
                />
              ))}
            </div>
          </form>
          <section tabIndex={0} className="brew-preview scrollbar-thin" aria-label="Live preview">
            <div className="running-title">Live preview</div>
            <BrewPage brew={draft} preview />
            {!standalone && !draft.name && !draft.art && !selectedModel(draft) && (
              <p className="preview-tip">
                Choose an illustration or try the example to see how this page will look in the {chapterName(chapter)}.
              </p>
            )}
          </section>
        </div>
      )}
      <footer className="studio-foot">
        <div role="status">
          {warning || message || (tab === "library" ? "Homebrew stays separate from the SRD." : "Saved only in this browser.")}
        </div>
        {tab !== "library" && (
          <>
            {id && (
              <button className="folio-button" disabled={busy} onClick={remove}>
                Delete
              </button>
            )}
            <button className="folio-button primary" type="submit" form="brew-form" disabled={busy || !!warning}>
              {id ? "Save changes" : "Save entry"}
            </button>
          </>
        )}
      </footer>
    </Dialog>
  );
}
