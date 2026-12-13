// Veri modeli, kategoriler, hesaplar ve kalıcılık (yalnızca bu cihazın localStorage'ı).
// Repo herkese açık: burada gerçek tutar yok, örnek veri rastgele üretilir.

export const STORAGE_KEY = "finans_v1";

export const TYPES = {
  gider: { label: "Gider", sign: -1 },
  gelir: { label: "Gelir", sign: 1 },
  birikim: { label: "Birikim", sign: -1 },
};

export const CATS = {
  gider: [
    { id: "kira", label: "Kira", icon: "🏠", fixed: true },
    { id: "fatura", label: "Fatura", icon: "💡", fixed: true },
    { id: "market", label: "Market", icon: "🛒" },
    { id: "yemek", label: "Yemek", icon: "🍔" },
    { id: "ulasim", label: "Ulaşım", icon: "🚕" },
    { id: "saglik", label: "Sağlık", icon: "💊" },
    { id: "sigara", label: "Sigara", icon: "🚬" },
    { id: "abonelik", label: "Abonelik", icon: "🔁" },
    { id: "alisveris", label: "Alışveriş", icon: "🛍️" },
    { id: "bakim", label: "Berber/Bakım", icon: "✂️" },
    { id: "havale", label: "Kişilere havale", icon: "↗️" },
    { id: "eglence", label: "Eğlence", icon: "🎟️" },
    { id: "seyahat", label: "Seyahat", icon: "✈️" },
    { id: "borc_verildi", label: "Borç verdim", icon: "🤝", loan: true },
    { id: "diger", label: "Diğer", icon: "•" },
  ],
  gelir: [
    { id: "maas", label: "Maaş", icon: "💼" },
    { id: "ikramiye", label: "İkramiye/Prim", icon: "🎁" },
    { id: "kiraci", label: "Kiracı payı", icon: "🔑", offset: true },
    { id: "borc_dondu", label: "Borç geri geldi", icon: "↩️", loan: true },
    { id: "diger_gelir", label: "Diğer gelir", icon: "•" },
  ],
  birikim: [
    { id: "yatirim", label: "Yatırım/Fon", icon: "📈" },
    { id: "altin", label: "Altın", icon: "🪙" },
    { id: "doviz", label: "Döviz", icon: "💱" },
    { id: "nakit", label: "Nakit birikim", icon: "🏦" },
  ],
};

export const KINDS = {
  ihtiyac: { label: "İhtiyaç", color: "var(--need)" },
  istek: { label: "İstek", color: "var(--want)" },
  gereksiz: { label: "Gereksiz", color: "var(--waste)" },
};

export const catOf = (type, id) =>
  (CATS[type] || []).find((c) => c.id === id) || { id, label: id, icon: "•" };

export const DEFAULTS = {
  v: 1,
  tx: [],
  limit: { mode: "tl", value: 0 },
  fren: { max7: 2, waitDays: 3 },
  wishes: [],
  goals: [],
};

export function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return null;
  }
}

export function persist(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ── Tarih yardımcıları ─────────────────────────────────────────────
export const today = () => new Date().toISOString().slice(0, 10);
export const monthOf = (date) => date.slice(0, 7);
export const thisMonth = () => today().slice(0, 7);
const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const AYLAR_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const monthShort = (ym) => AYLAR[Number(ym.slice(5, 7)) - 1];
export const monthLong = (ym) => `${AYLAR_UZUN[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export function shiftMonth(ym, n) {
  const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export const daysBetween = (a, b) => Math.floor((new Date(b) - new Date(a)) / 86400000);

const fmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
export const tl = (n) => `${fmt.format(Math.round(n || 0))} ₺`;
export const pct = (a, b) => (b > 0 ? `%${Math.round((a / b) * 100)}` : "–");

// ── Aylık özet ─────────────────────────────────────────────────────
export function summary(state, ym) {
  const tx = state.tx.filter((t) => monthOf(t.date) === ym);
  const s = {
    gelir: 0, // maaş, ikramiye, diğer gelir (kiracı payı ve dönen borç hariç)
    gider: 0, // borç verme hariç tüm gider
    ev: 0, // kira + fatura
    kiraci: 0,
    birikim: 0,
    esnek: 0, // limit için: ev dışı gider
    byCat: {},
    byKind: { ihtiyac: 0, istek: 0, gereksiz: 0 },
    count: tx.length,
  };
  for (const t of tx) {
    const c = catOf(t.type, t.cat);
    if (t.type === "gelir") {
      if (c.offset) s.kiraci += t.amount;
      else if (!c.loan) s.gelir += t.amount;
    } else if (t.type === "birikim") {
      s.birikim += t.amount;
    } else if (!c.loan) {
      s.gider += t.amount;
      s.byCat[t.cat] = (s.byCat[t.cat] || 0) + t.amount;
      if (c.fixed) s.ev += t.amount;
      else s.esnek += t.amount;
      if (t.kind) s.byKind[t.kind] += t.amount;
    }
  }
  s.netEv = s.ev - s.kiraci;
  s.netGider = s.gider - s.kiraci;
  s.kalan = s.gelir - s.netGider - s.birikim;
  s.limit = state.limit.mode === "yuzde" ? (s.gelir * state.limit.value) / 100 : state.limit.value;
  return s;
}

// Verilen borçlar: kişi başına açık bakiye.
export function loans(state) {
  const by = {};
  for (const t of state.tx) {
    if (t.cat === "borc_verildi") by[t.person || "?"] = (by[t.person || "?"] || 0) + t.amount;
    if (t.cat === "borc_dondu") by[t.person || "?"] = (by[t.person || "?"] || 0) - t.amount;
  }
  return Object.entries(by)
    .map(([person, open]) => ({ person, open }))
    .filter((l) => Math.abs(l.open) > 0.5)
    .sort((a, b) => b.open - a.open);
}

// Fren: son 7 günde istek/gereksiz alım sayısı.
export function frenStatus(state, date = today()) {
  const recent = state.tx.filter(
    (t) => t.type === "gider" && (t.kind === "istek" || t.kind === "gereksiz") && daysBetween(t.date, date) >= 0 && daysBetween(t.date, date) < 7,
  );
  const total = recent.reduce((a, t) => a + t.amount, 0);
  return { count: recent.length, total, on: state.fren.max7 > 0 && recent.length >= state.fren.max7 };
}

// ── Örnek veri (gerçek değil) ──────────────────────────────────────
export function sampleState() {
  const r = (a, b) => Math.round((a + Math.random() * (b - a)) / 10) * 10;
  const tx = [];
  const add = (date, type, cat, amount, extra = {}) => tx.push({ id: uid(), date, type, cat, amount, ...extra });
  const now = thisMonth();
  for (let i = 4; i >= 0; i--) {
    const ym = shiftMonth(now, -i);
    const d = (day) => `${ym}-${String(day).padStart(2, "0")}`;
    const maxDay = i === 0 ? Math.max(1, Number(today().slice(8, 10))) : 28;
    const day = (n) => d(Math.min(n, maxDay));
    add(day(1), "gelir", "maas", 60000, { note: "Örnek maaş" });
    add(day(2), "gider", "kira", 30000, { kind: "ihtiyac" });
    add(day(3), "gelir", "kiraci", 12000, { person: "Kiracı A" });
    add(day(4), "gider", "fatura", r(2500, 4000), { kind: "ihtiyac" });
    add(day(5), "gider", "abonelik", 350, { kind: "istek", note: "Müzik" });
    for (let k = 0; k < 4; k++) add(day(6 + k * 5), "gider", "market", r(900, 2200), { kind: "ihtiyac" });
    for (let k = 0; k < 5; k++) add(day(3 + k * 5), "gider", "yemek", r(300, 700), { kind: k % 2 ? "istek" : "ihtiyac" });
    add(day(9), "gider", "sigara", r(1800, 2600), { kind: "gereksiz" });
    add(day(12), "gider", "ulasim", r(600, 1400), { kind: "ihtiyac" });
    add(day(15), "birikim", "yatirim", 5000);
    add(day(18), "gider", "alisveris", r(1500, 4500), { kind: i % 2 ? "istek" : "gereksiz", note: "Örnek ürün" });
    add(day(20), "gider", "bakim", 700, { kind: "ihtiyac" });
    if (i === 3) add(day(22), "gider", "borc_verildi", 5000, { person: "Arkadaş B" });
    if (i === 1) add(day(22), "gelir", "borc_dondu", 2000, { person: "Arkadaş B" });
  }
  return {
    ...DEFAULTS,
    tx,
    limit: { mode: "yuzde", value: 30 },
    wishes: [
      { id: uid(), name: "Kulaklık", price: 3500, addedAt: today(), status: "bekliyor" },
      { id: uid(), name: "Mont", price: 4200, addedAt: shiftMonth(now, 0) + "-01", status: "bekliyor" },
    ],
    goals: [
      { id: uid(), name: "Tatil", target: 40000, saved: 12000 },
      { id: uid(), name: "Acil durum fonu", target: 100000, saved: 35000 },
    ],
  };
}
