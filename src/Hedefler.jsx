import { useState } from "react";
import { tl, uid } from "./store.js";

export default function Hedefler({ state, update, notify }) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [adding, setAdding] = useState({});

  const create = (e) => {
    e.preventDefault();
    if (!name.trim() || !(Number(target) > 0)) return;
    update((s) => ({ goals: [...s.goals, { id: uid(), name: name.trim(), target: Number(target), saved: 0 }] }));
    setName("");
    setTarget("");
  };
  const addTo = (id) => {
    const n = Number(adding[id]);
    if (!n) return;
    update((s) => ({ goals: s.goals.map((g) => (g.id === id ? { ...g, saved: Math.max(0, g.saved + n) } : g)) }));
    setAdding((a) => ({ ...a, [id]: "" }));
    notify(n > 0 ? "Eklendi" : "Düşüldü");
  };
  const remove = (id) => update((s) => ({ goals: s.goals.filter((g) => g.id !== id) }));

  return (
    <>
      <h2 className="page-h">Hedefler</h2>
      <p className="muted small">Tatil, ödül, acil durum fonu. Biriktirdikçe ekle.</p>
      {state.goals.map((g) => {
        const p = g.target > 0 ? Math.min(1, g.saved / g.target) : 0;
        return (
          <section className="card" key={g.id}>
            <div className="row between">
              <h3>{g.name}</h3>
              <span className="muted small">%{Math.round(p * 100)}</span>
            </div>
            <div className={"bar big" + (p >= 1 ? " done" : "")}><i style={{ width: `${p * 100}%` }} /></div>
            <p className="small">{tl(g.saved)} / {tl(g.target)} · {p >= 1 ? "Tamam 🎉" : `${tl(g.target - g.saved)} kaldı`}</p>
            <div className="row gap">
              <input className="grow" inputMode="numeric" placeholder="Tutar (eksi ile düş)" value={adding[g.id] || ""} onChange={(e) => setAdding((a) => ({ ...a, [g.id]: e.target.value.replace(/[^\d-]/g, "") }))} />
              <button className="btn" onClick={() => addTo(g.id)}>Ekle</button>
              <button className="btn icon" aria-label={`${g.name} hedefini sil`} onClick={() => remove(g.id)}>×</button>
            </div>
          </section>
        );
      })}
      <form className="card" onSubmit={create}>
        <h3>Yeni hedef</h3>
        <div className="row gap">
          <input className="grow" placeholder="Ad" value={name} onChange={(e) => setName(e.target.value)} />
          <input style={{ width: 120 }} inputMode="numeric" placeholder="Hedef ₺" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d]/g, ""))} />
          <button className="btn primary">Ekle</button>
        </div>
      </form>
    </>
  );
}
