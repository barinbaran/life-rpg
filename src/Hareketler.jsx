import { useState } from "react";
import { CATS, KINDS, TYPES, catOf, monthOf, tl } from "./store.js";
import MonthPicker from "./MonthPicker.jsx";

export default function Hareketler({ state, month, setMonth, openForm }) {
  const [type, setType] = useState("hepsi");
  const [cat, setCat] = useState("hepsi");
  const [q, setQ] = useState("");

  const rows = state.tx
    .filter((t) => monthOf(t.date) === month)
    .filter((t) => type === "hepsi" || t.type === type)
    .filter((t) => cat === "hepsi" || t.cat === cat)
    .filter((t) => !q || `${t.note || ""} ${t.person || ""} ${catOf(t.type, t.cat).label}`.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const groups = rows.reduce((acc, t) => {
    (acc[t.date] ||= []).push(t);
    return acc;
  }, {});
  const allCats = type === "hepsi" ? [] : CATS[type];

  return (
    <>
      <MonthPicker month={month} setMonth={setMonth} />
      <div className="filters">
        <div className="seg">
          {["hepsi", ...Object.keys(TYPES)].map((k) => (
            <button key={k} aria-pressed={type === k} onClick={() => { setType(k); setCat("hepsi"); }}>
              {k === "hepsi" ? "Hepsi" : TYPES[k].label}
            </button>
          ))}
        </div>
        {allCats.length > 0 && (
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori">
            <option value="hepsi">Tüm kategoriler</option>
            {allCats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        )}
        <input type="search" placeholder="Ara: not, kişi, kategori" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {rows.length === 0 && <p className="muted center">Bu ay için kayıt yok.</p>}
      {Object.entries(groups).map(([date, list]) => (
        <section key={date} className="card list">
          <h4 className="muted small">{new Date(date).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "short" })}</h4>
          {list.map((t) => {
            const c = catOf(t.type, t.cat);
            return (
              <button key={t.id} className="txrow" onClick={() => openForm(t)}>
                <span className="ic" aria-hidden="true">{c.icon}</span>
                <span className="grow">
                  <b>{c.label}</b>
                  <span className="muted small">
                    {[t.person, t.note].filter(Boolean).join(" · ")}
                    {t.kind && <em className="tag" style={{ color: KINDS[t.kind].color }}> {KINDS[t.kind].label}</em>}
                  </span>
                </span>
                <span className={"num " + (t.type === "gelir" ? "good" : "")}>
                  {t.type === "gelir" ? "+" : "−"}{tl(t.amount)}
                </span>
              </button>
            );
          })}
        </section>
      ))}
    </>
  );
}
