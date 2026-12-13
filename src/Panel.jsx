import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { KINDS, catOf, frenStatus, loans, monthShort, pct, shiftMonth, summary, tl } from "./store.js";
import MonthPicker from "./MonthPicker.jsx";

export default function Panel({ state, month, setMonth }) {
  const s = summary(state, month);
  const fren = frenStatus(state);
  const open = loans(state).filter((l) => l.open > 0);
  const trend = Array.from({ length: 6 }, (_, i) => {
    const ym = shiftMonth(month, i - 5);
    const m = summary(state, ym);
    return { ay: monthShort(ym), Gelir: m.gelir, Gider: m.netGider, Birikim: m.birikim };
  });
  const cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
  const maxCat = cats[0]?.[1] || 1;
  const kindTotal = Object.values(s.byKind).reduce((a, b) => a + b, 0);
  const limitUsed = s.limit > 0 ? Math.min(1, s.esnek / s.limit) : 0;
  const over = s.limit > 0 && s.esnek > s.limit;

  return (
    <>
      <MonthPicker month={month} setMonth={setMonth} />

      <section className="kpis">
        <Kpi label="Gelir" value={tl(s.gelir)} />
        <Kpi label="Net gider" value={tl(s.netGider)} sub={pct(s.netGider, s.gelir) + " gelirin"} />
        <Kpi label="Birikim" value={tl(s.birikim)} sub={pct(s.birikim, s.gelir) + " gelirin"} />
        <Kpi label="Kalan" value={tl(s.kalan)} tone={s.kalan < 0 ? "bad" : "good"} />
      </section>

      {fren.on && (
        <div className="card alert">
          <b>Fren açık.</b> Son 7 günde {fren.count} istek alımı ({tl(fren.total)}). Yeni istek almadan önce Fren listesine ekle.
        </div>
      )}

      <section className="card">
        <div className="row between">
          <h3>Harcama limiti</h3>
          <span className="muted small">Kira ve fatura hariç</span>
        </div>
        {s.limit > 0 ? (
          <>
            <div className={"bar big" + (over ? " over" : "")}>
              <i style={{ width: `${limitUsed * 100}%` }} />
            </div>
            <p className="small">
              {tl(s.esnek)} / {tl(s.limit)} ·{" "}
              {over ? <b className="bad">{tl(s.esnek - s.limit)} aşıldı</b> : <b className="good">{tl(s.limit - s.esnek)} kaldı</b>}
            </p>
          </>
        ) : (
          <p className="muted small">Limit yok. Ayarlar'dan ₺ ya da gelir yüzdesi olarak koy.</p>
        )}
      </section>

      <section className="card">
        <h3>Son 6 ay</h3>
        <div style={{ height: 190 }}>
          <ResponsiveContainer>
            <BarChart data={trend} barGap={2} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="ay" tickLine={false} axisLine={false} tick={{ fill: "var(--mute)", fontSize: 12 }} />
              <Tooltip formatter={(v) => tl(v)} cursor={{ fill: "var(--line)" }} contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 10 }} />
              <Bar dataKey="Gelir" fill="var(--need)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Gider" fill="var(--waste)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Birikim" fill="var(--accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="legend small">
          <span><i style={{ background: "var(--need)" }} />Gelir</span>
          <span><i style={{ background: "var(--waste)" }} />Net gider</span>
          <span><i style={{ background: "var(--accent)" }} />Birikim</span>
        </div>
      </section>

      <div className="grid2">
        <section className="card">
          <h3>Ev gideri</h3>
          <p className="big-num">{tl(s.netEv)}</p>
          <p className="muted small">
            Kira ve fatura {tl(s.ev)}, kiracılardan {tl(s.kiraci)} düşüldü · {pct(s.netEv, s.gelir)} gelirin
          </p>
        </section>

        <section className="card">
          <h3>İhtiyaç, istek, gereksiz</h3>
          {kindTotal > 0 ? (
            <>
              <div className="bar stack">
                {Object.entries(KINDS).map(([k, v]) => (
                  <i key={k} style={{ width: `${(s.byKind[k] / kindTotal) * 100}%`, background: v.color }} />
                ))}
              </div>
              <div className="legend small">
                {Object.entries(KINDS).map(([k, v]) => (
                  <span key={k}><i style={{ background: v.color }} />{v.label} {tl(s.byKind[k])}</span>
                ))}
              </div>
            </>
          ) : (
            <p className="muted small">Bu ay etiketli gider yok.</p>
          )}
        </section>
      </div>

      <section className="card">
        <h3>Kategoriler</h3>
        {cats.length === 0 && <p className="muted small">Bu ay gider yok.</p>}
        {cats.map(([id, v]) => {
          const c = catOf("gider", id);
          return (
            <div className="hrow" key={id}>
              <span>{c.icon} {c.label}</span>
              <div className="bar"><i style={{ width: `${(v / maxCat) * 100}%` }} /></div>
              <span className="num">{tl(v)}</span>
            </div>
          );
        })}
      </section>

      {open.length > 0 && (
        <section className="card">
          <h3>Geri alınacak borçlar</h3>
          {open.map((l) => (
            <div className="row between line" key={l.person}>
              <span>{l.person}</span>
              <b className="num">{tl(l.open)}</b>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function Kpi({ label, value, sub, tone }) {
  return (
    <div className="card kpi">
      <span className="muted small">{label}</span>
      <b className={tone || ""}>{value}</b>
      {sub && <span className="muted small">{sub}</span>}
    </div>
  );
}
