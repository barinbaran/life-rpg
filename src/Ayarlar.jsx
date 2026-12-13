import { useRef } from "react";
import { DEFAULTS, sampleState, today } from "./store.js";

export default function Ayarlar({ state, update, replace, notify, setMonth }) {
  const file = useRef(null);
  const setLimit = (k, v) => update((s) => ({ limit: { ...s.limit, [k]: v } }));
  const setFren = (k, v) => update((s) => ({ fren: { ...s.fren, [k]: v } }));

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `finans-yedek-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importJson = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.tx)) throw new Error("tx yok");
      replace({ ...DEFAULTS, ...data });
      const last = data.tx.filter((t) => t.type === "gelir" && !["kiraci", "borc_dondu"].includes(t.cat)).map((t) => t.date.slice(0, 7)).sort().pop();
      if (last) setMonth(last);
      notify(`${data.tx.length} kayıt yüklendi`);
      location.hash = "panel";
    } catch {
      notify("Dosya okunamadı");
    }
    e.target.value = "";
  };

  return (
    <>
      <h2 className="page-h">Ayarlar</h2>

      <section className="card">
        <h3>Aylık harcama limiti</h3>
        <p className="muted small">Kira ve fatura hariç giderlere uygulanır.</p>
        <div className="row gap">
          <div className="seg">
            <button aria-pressed={state.limit.mode === "tl"} onClick={() => setLimit("mode", "tl")}>₺</button>
            <button aria-pressed={state.limit.mode === "yuzde"} onClick={() => setLimit("mode", "yuzde")}>% gelir</button>
          </div>
          <input className="grow" inputMode="numeric" value={state.limit.value || ""} placeholder="0 = limit yok" onChange={(e) => setLimit("value", Number(e.target.value.replace(/[^\d]/g, "")) || 0)} />
        </div>
      </section>

      <section className="card">
        <h3>Fren</h3>
        <label className="row between line">
          <span>7 günde en çok istek alımı</span>
          <input style={{ width: 80 }} inputMode="numeric" value={state.fren.max7} onChange={(e) => setFren("max7", Number(e.target.value.replace(/[^\d]/g, "")) || 0)} />
        </label>
        <label className="row between line">
          <span>Listede bekleme (gün)</span>
          <input style={{ width: 80 }} inputMode="numeric" value={state.fren.waitDays} onChange={(e) => setFren("waitDays", Number(e.target.value.replace(/[^\d]/g, "")) || 0)} />
        </label>
      </section>

      <section className="card">
        <h3>Veri</h3>
        <p className="muted small">Veriler yalnızca bu cihazın tarayıcısında. Başka cihaza geçmek için yedek indir, orada yükle.</p>
        <div className="row gap wrap">
          <button className="btn" onClick={exportJson}>Yedek indir</button>
          <button className="btn" onClick={() => file.current.click()}>Yedek yükle</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={importJson} />
          <button className="btn" onClick={() => { if (confirm("Mevcut veri örnek veriyle değişsin mi?")) { replace(sampleState()); notify("Örnek veri yüklendi"); } }}>Örnek veri</button>
          <button className="btn danger" onClick={() => { if (confirm("Tüm kayıtlar silinsin mi? Geri alınamaz.")) { replace(DEFAULTS); notify("Her şey silindi"); } }}>Tümünü sil</button>
        </div>
        <p className="muted small">{state.tx.length} kayıt</p>
      </section>
    </>
  );
}
