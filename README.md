# Finans

Kişisel gelir, gider ve birikim takibi. React + Vite, Vercel'de yayında.

## Neler var
- **Panel:** aylık gelir, net gider, birikim, kalan; harcama limiti (₺ ya da gelirin %'si, kira ve fatura hariç); son 6 ay grafiği; kiracı payları düşülmüş ev gideri; ihtiyaç / istek / gereksiz dağılımı; kategoriler; geri alınacak borçlar.
- **Hareketler:** aya göre liste, tür ve kategori filtresi, arama, dokununca düzenle/sil.
- **Fren:** son 7 günde istek alımı sınırı ve "almak istediğim" listesi (bekleme süresi dolmadan Aldım açılmaz; vazgeçilen tutarlar toplanır).
- **Hedefler:** tatil, ödül, acil fon gibi hedeflere birikim.
- **Ayarlar:** limit, fren, JSON yedek indir/yükle, örnek veri.

## Veri
Veriler yalnızca tarayıcının localStorage'ında (`finans_v1`). Repo herkese açık olduğu için kodda gerçek tutar yoktur. Cihazlar arası geçiş için Ayarlar > Yedek indir / yükle.

Eski Life RPG kodu `legacy/LifeRPG.jsx` içinde duruyor (derlemeye girmez).

## Lokal
```bash
npm install
npm run dev
```

## Eşitleme (isteğe bağlı)

Telefon ve bilgisayarda aynı veriyi görmek için Supabase e-posta/şifre girişi kullanılır.

1. Supabase projesinde SQL Editor'da `supabase/finans_state.sql` dosyasını çalıştır.
2. Uygulamada Ayarlar > Eşitleme'den hesap aç (gerekirse e-postadaki onaya bas), sonra giriş yap.
3. Diğer cihazda aynı hesapla giriş yap.

Kural: en son değiştirilen veri kazanır. Giriş yapılmadıysa veri yalnızca o cihazda kalır.
