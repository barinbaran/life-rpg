import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULTS, load, persist, sampleState, thisMonth } from "./store.js";
import Panel from "./Panel.jsx";
import Hareketler from "./Hareketler.jsx";
import TxForm from "./TxForm.jsx";
import Fren from "./Fren.jsx";
import Hedefler from "./Hedefler.jsx";
import Ayarlar from "./Ayarlar.jsx";
import useSync from "./useSync.js";

const TABS = [
  { id: "panel", label: "Panel", icon: "◉" },
  { id: "hareket", label: "Hareketler", icon: "≡" },
  { id: "fren", label: "Fren", icon: "✋" },
  { id: "hedef", label: "Hedefler", icon: "◎" },
  { id: "ayar", label: "Ayarlar", icon: "⚙" },
];

export default function App() {
  const [state, setState] = useState(() => load() || DEFAULTS);
  const [tab, setTab] = useState(() => location.hash.slice(1) || "panel");
  // İlk açılışta gelir kaydı olan en son aya git (ay ortasında panel boş görünmesin).
  const [month, setMonth] = useState(() => {
    const s = load();
    const last = (s?.tx || []).filter((t) => t.type === "gelir" && !["kiraci", "borc_dondu"].includes(t.cat) && t.date.slice(0, 7) <= thisMonth()).map((t) => t.date.slice(0, 7)).sort().pop();
    return last || thisMonth();
  });
  const [form, setForm] = useState(null); // null | {} (yeni) | tx (düzenle)
  const [toast, setToast] = useState(null);

  useEffect(() => persist(state), [state]);
  useEffect(() => {
    const on = () => setTab(location.hash.slice(1) || "panel");
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  // Kullanıcı değişikliklerine zaman damgası: eşitlemede yeni olan kazanır.
  const update = useCallback((fn) => setState((s) => ({ ...s, ...fn(s), savedAt: Date.now() })), []);
  const replace = useCallback((next) => setState({ ...next, savedAt: Date.now() }), []);
  const sync = useSync(state, setState);
  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(window.__t);
    window.__t = setTimeout(() => setToast(null), 2600);
  }, []);

  const saveTx = (tx) => {
    update((s) => ({
      tx: s.tx.some((t) => t.id === tx.id) ? s.tx.map((t) => (t.id === tx.id ? tx : t)) : [...s.tx, tx],
    }));
    setForm(null);
    notify("Kaydedildi");
  };
  const deleteTx = (id) => {
    update((s) => ({ tx: s.tx.filter((t) => t.id !== id) }));
    setForm(null);
    notify("Silindi");
  };

  const empty = state.tx.length === 0;
  const ctx = useMemo(() => ({ state, update, month, setMonth, openForm: setForm, notify }), [state, update, month, notify]);

  return (
    <div className="app">
      <header className="top">
        <h1>Finans</h1>
        <a className="muted small sync-chip" href="#ayar">{syncLabel(sync)}</a>
      </header>

      <main>
        {empty && tab !== "ayar" ? (
          <div className="card hello">
            <h2>Başlayalım</h2>
            <p className="muted">İlk gelirini ya da giderini ekle, ya da yedek dosyanı Ayarlar'dan yükle. Önce nasıl göründüğüne bakmak istersen örnek veriyle aç; sonra Ayarlar'dan silebilirsin.</p>
            <div className="row gap wrap">
              <button className="btn primary" onClick={() => setForm({})}>İlk kaydı ekle</button>
              <a className="btn" href="#ayar">Yedek dosyası yükle</a>
              <button className="btn" onClick={() => { replace(sampleState()); notify("Örnek veri yüklendi"); }}>Örnek veriyle aç</button>
            </div>
          </div>
        ) : null}
        {!empty || tab === "ayar" ? (
          <>
            {tab === "panel" && <Panel {...ctx} />}
            {tab === "hareket" && <Hareketler {...ctx} />}
            {tab === "fren" && <Fren {...ctx} />}
            {tab === "hedef" && <Hedefler {...ctx} />}
            {tab === "ayar" && <Ayarlar {...ctx} replace={replace} sync={sync} />}
          </>
        ) : null}
      </main>

      <button className="fab" aria-label="Kayıt ekle" onClick={() => setForm({})}>+</button>

      <nav className="tabbar" aria-label="Bölümler">
        {TABS.map((t) => (
          <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined}>
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </a>
        ))}
      </nav>

      {form && <TxForm state={state} initial={form} onSave={saveTx} onDelete={deleteTx} onClose={() => setForm(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function syncLabel({ user, status }) {
  if (!user) return "Veriler bu cihazda";
  if (status.kind === "busy") return "Eşitleniyor…";
  if (status.kind === "err") return "Eşitleme hatası";
  return "Eşitlendi";
}
