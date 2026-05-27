# ⚡ Life RPG — Deploy Talimatları

## Vercel'e Deploy (5 dakika)

### Yöntem 1: Sürükle-Bırak (En Kolay)
1. vercel.com → giriş yap (GitHub/Google ile)
2. Dashboard → "Add New Project"
3. "Or deploy without a Git repository" → **"Deploy"** butonuna tıkla  
4. Bu klasörü sürükle-bırak yap
5. Build ayarları otomatik algılanır → **Deploy** et
6. URL'in hazır! Hem PC hem telefonda açılır.

### Yöntem 2: GitHub ile (Otomatik güncelleme)
1. github.com → "New repository" → "life-rpg" adıyla oluştur
2. Bu klasörü GitHub'a yükle
3. vercel.com → "Import Git Repository" → seç → Deploy

---

## Lokal Test (isteğe bağlı)
```bash
npm install
npm run dev
```
Tarayıcıda: http://localhost:5173

---

## Supabase Bilgileri (zaten kodda mevcut)
- URL: https://xtekvfwgjbxlkpexgerd.supabase.co
- Tablo: user_state

## Notlar
- Her cihazdan aynı URL'i aç → veri otomatik senkron
- İnternetsizken localStorage'dan çalışır, bağlantı gelince senkronize eder
- Sağ üstteki nokta: 🟡 kaydediliyor → 🟢 senkron tamam
