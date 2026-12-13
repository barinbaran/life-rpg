import { useState } from "react";
import { CATS, KINDS, TYPES, frenStatus, today, uid } from "./store.js";

export default function TxForm({ state, initial, onSave, onDelete, onClose }) {
  const editing = Boolean(initial.id);
  const [t, setT] = useState({
    id: initial.id || uid(),
    type: initial.type || "gider",
    date: initial.date || today(),
    amount: initial.amount ?? "",
    cat: initial.cat || "",
    kind: initial.kind || "",
    person: initial.person || "",
    note: initial.note || "",
  });
  const set = (k, v) => setT((p) => ({ ...p, [k]: v }));
  const cat = CATS[t.type].find((c) => c.id === t.cat);
  const needsPerson = cat && (cat.loan || cat.offset);
  const fren = frenStatus(state, t.date);
  const frenWarn = !editing && t.type === "gider" && (t.kind === "istek" || t.kind === "gereksiz") && fren.on;
  const amount = Number(String(t.amount).replace(",", "."));
  const valid = amount > 0 && t.cat && t.date && (!needsPerson || t.person.trim());

  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    const out = { ...t, amount, person: t.person.trim(), note: t.note.trim() };
    if (out.type !== "gider") delete out.kind;
    for (const k of ["kind", "person", "note"]) if (!out[k]) delete out[k];
    onSave(out);
  };

  return (
    <div className="sheet-bg" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit} aria-label={editing ? "Kaydı düzenle" : "Yeni kayıt"}>
        <div className="row between">
          <h2>{editing ? "Kaydı düzenle" : "Yeni kayıt"}</h2>
          <button type="button" className="btn icon" aria-label="Kapat" onClick={onClose}>×</button>
        </div>

        <div className="seg full">
          {Object.entries(TYPES).map(([k, v]) => (
            <button type="button" key={k} aria-pressed={t.type === k} onClick={() => setT((p) => ({ ...p, type: k, cat: "", kind: "" }))}>
              {v.label}
            </button>
          ))}
        </div>

        <label className="amount">
          <span className="sr">Tutar</span>
          <input inputMode="decimal" autoFocus placeholder="0" value={t.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d.,]/g, ""))} />
          <span>₺</span>
        </label>

        <div className="chips" role="group" aria-label="Kategori">
          {CATS[t.type].map((c) => (
            <button type="button" key={c.id} aria-pressed={t.cat === c.id} onClick={() => set("cat", c.id)}>
              <span aria-hidden="true">{c.icon}</span> {c.label}
            </button>
          ))}
        </div>

        {t.type === "gider" && (
          <div className="seg full kinds" role="group" aria-label="Bu harcama">
            {Object.entries(KINDS).map(([k, v]) => (
              <button type="button" key={k} aria-pressed={t.kind === k} style={{ "--c": v.color }} onClick={() => set("kind", t.kind === k ? "" : k)}>
                {v.label}
              </button>
            ))}
          </div>
        )}

        {frenWarn && (
          <div className="alert small">
            Fren açık: son 7 günde {fren.count} istek alımı var. Bunu önce Fren listesine eklemek ister misin?
          </div>
        )}

        <div className="grid2 tight">
          <label>
            <span className="muted small">Tarih</span>
            <input type="date" value={t.date} onChange={(e) => set("date", e.target.value)} />
          </label>
          <label>
            <span className="muted small">Kişi{needsPerson ? " (gerekli)" : ""}</span>
            <input value={t.person} placeholder="İsteğe bağlı" onChange={(e) => set("person", e.target.value)} />
          </label>
        </div>
        <label>
          <span className="muted small">Not</span>
          <input value={t.note} placeholder="Ne için?" onChange={(e) => set("note", e.target.value)} />
        </label>

        <div className="row gap">
          <button className="btn primary grow" disabled={!valid}>Kaydet</button>
          {editing && (
            <button type="button" className="btn danger" onClick={() => onDelete(t.id)}>Sil</button>
          )}
        </div>
      </form>
    </div>
  );
}
