import { useState } from "react";
import { daysBetween, frenStatus, tl, today, uid } from "./store.js";

export default function Fren({ state, update, openForm, notify }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const fren = frenStatus(state);
  const wait = state.fren.waitDays;
  const waiting = state.wishes.filter((w) => w.status === "bekliyor");
  const saved = state.wishes.filter((w) => w.status === "vazgecildi").reduce((a, w) => a + (w.price || 0), 0);

  const add = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    update((s) => ({ wishes: [...s.wishes, { id: uid(), name: name.trim(), price: Number(price) || 0, addedAt: today(), status: "bekliyor" }] }));
    setName("");
    setPrice("");
    notify(`${wait} gün bekleyecek`);
  };
  const setStatus = (id, status) => update((s) => ({ wishes: s.wishes.map((w) => (w.id === id ? { ...w, status } : w)) }));
  const bought = (w) => {
    setStatus(w.id, "alindi");
    openForm({ type: "gider", cat: "alisveris", kind: "istek", amount: w.price || "", note: w.name });
  };

  return (
    <>
      <h2 className="page-h">Fren</h2>
      <div className={"card " + (fren.on ? "alert" : "")}>
        <b>{fren.on ? "Fren açık" : "Fren kapalı"}</b>
        <p className="small">
          Son 7 günde {fren.count} istek alımı, {tl(fren.total)}. Sınır {state.fren.max7}; aşınca yeni istekler {wait} gün listede bekler.
        </p>
      </div>

      <form className="card" onSubmit={add}>
        <h3>Almak istediğim</h3>
        <p className="muted small">Önce buraya yaz. {wait} gün sonra hâlâ istiyorsan al.</p>
        <div className="row gap">
          <input className="grow" placeholder="Ne?" value={name} onChange={(e) => setName(e.target.value)} />
          <input style={{ width: 110 }} inputMode="decimal" placeholder="₺" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} />
          <button className="btn primary">Ekle</button>
        </div>
      </form>

      {waiting.length > 0 && (
        <section className="card">
          {waiting.map((w) => {
            const left = wait - daysBetween(w.addedAt, today());
            return (
              <div key={w.id} className="wish">
                <div className="grow">
                  <b>{w.name}</b>
                  <span className="muted small">{w.price ? tl(w.price) + " · " : ""}{left > 0 ? `${left} gün daha bekle` : "Bekleme bitti"}</span>
                </div>
                <button className="btn small-btn" disabled={left > 0} onClick={() => bought(w)}>Aldım</button>
                <button className="btn small-btn" onClick={() => { setStatus(w.id, "vazgecildi"); notify("Güzel, cebinde kaldı"); }}>Vazgeçtim</button>
              </div>
            );
          })}
        </section>
      )}

      <div className="card">
        <h3>Vazgeçince cebinde kalan</h3>
        <p className="big-num good">{tl(saved)}</p>
      </div>
    </>
  );
}
