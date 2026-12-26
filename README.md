# Deneme konu takibi

XYS'deki deneme sonuçlarını günde üç kez okuyup konu analizini GitHub Pages'te gösterir. Sonuçlar `site/veri.json` içinde herkese açık durur; isim, TC numarası ve giriş bilgisi yer almaz.

## Kurulum

1. **Settings → Secrets and variables → Actions → New repository secret** ile iki gizli değişken ekle:
   - `XYS_KULLANICI`: XYS'ye girerken yazdığın kullanıcı bilgisi
   - `XYS_SIFRE`: XYS şifren
2. **Settings → Pages → Source** ayarını **GitHub Actions** yap.
3. **Actions → Analizi güncelle → Run workflow** ile ilk güncellemeyi başlat.

Bu bilgileri dosyalara, commit mesajlarına veya issue'lara yazma.

## Bilmekte yarar var

- Hemen güncellemek için aynı **Run workflow** düğmesini kullan.
- Güncelleme başarısız olursa nedeni Actions sayfasında yazar.
- Çalıştım işaretleri, eklenen konular ve süreler yalnız kullanılan cihazda saklanır.
- "Hızlı net kazanma" listesi kendiliğinden güncellenmez.
