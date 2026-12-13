import { useRef, useState } from "react";
import { signIn, signUp, signOut, errText } from "./sync.js";
import { DEFAULTS, sampleState, today } from "./store.js";

export default function Ayarlar({ state, update, replace, notify, setMonth, sync }) {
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

      <Esitleme sync={sync} notify={notify} />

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
        <p className="muted small">{sync?.user ? "Veriler bu cihazda ve hesabında; değişiklikler diğer cihazlara geçer." : "Veriler yalnızca bu cihazın tarayıcısında. Eşitleme açık değilken başka cihaza geçmek için yedek indir, orada yükle."}</p>
        <div className="row gap wrap">
          <button className="btn" onClick={exportJson}>Yedek indir</button>
          <button className="btn" onClick={() => file.current.click()}>Yedek yükle</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={importJson} />
          {!sync?.user && <button className="btn" onClick={() => { if (confirm("Mevcut veri örnek veriyle değişsin mi?")) { replace(sampleState()); notify("Örnek veri yüklendi"); } }}>Örnek veri</button>}
          <button className="btn danger" onClick={() => { if (confirm(sync?.user ? "Tüm kayıtlar bu cihazdan ve hesabından, yani tüm cihazlarından silinsin mi? Geri alınamaz." : "Tüm kayıtlar silinsin mi? Geri alınamaz.")) { replace(DEFAULTS); notify("Her şey silindi"); } }}>Tümünü sil</button>
        </div>
        <p className="muted small">{state.tx.length} kayıt</p>
      </section>
    </>
  );
}

function Esitleme({ sync, notify }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!sync) return null;
  const { user, status, syncNow } = sync;

  const run = async (fn) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy(false);
  };

  if (user) {
    const at = status.at ? status.at.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : null;
    return (
      <section className="card">
        <h3>Eşitleme</h3>
        <p className="small">Giriş: <b>{user.email}</b></p>
        <p className="muted small">
          {status.kind === "busy" && "Eşitleniyor…"}
          {status.kind === "ok" && `Eşitlendi${at ? `, ${at}` : ""}`}
          {status.kind === "err" && <span className="neg">{status.msg}</span>}
        </p>
        <div className="row gap wrap">
          <button className="btn" onClick={syncNow}>Şimdi eşitle</button>
          <button className="btn" onClick={() => run(async () => { await signOut(); notify("Çıkış yapıldı, veriler bu cihazda kaldı"); })}>Çıkış yap</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <h3>Eşitleme</h3>
      <p className="muted small">Telefon ve bilgisayarda aynı veriyi görmek için iki cihazda da aynı hesapla giriş yap. Veri yalnızca senin hesabına açık.</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => signIn(email.trim(), pass)); }}>
        <input type="email" autoComplete="username" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" autoComplete="current-password" placeholder="Şifre (en az 6 karakter)" value={pass} onChange={(e) => setPass(e.target.value)} required minLength={6} />
        <div className="row gap wrap">
          <button className="btn primary" type="submit" disabled={busy}>Giriş yap</button>
          <button className="btn" type="button" disabled={busy || !email || pass.length < 6} onClick={() => run(async () => {
            const r = await signUp(email.trim(), pass);
            setMsg(r.needsConfirm ? "Hesap açıldı. E-postandaki onay bağlantısına bas, sonra buraya dönüp giriş yap." : "Hesap açıldı, giriş yapıldı.");
          })}>Hesap aç</button>
        </div>
      </form>
      {msg && <p className="small">{msg}</p>}
    </section>
  );
}
