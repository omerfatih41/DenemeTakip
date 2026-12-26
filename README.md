# Deneme konu takibi

XYS deneme sonuçlarından konu eksiklerini, matematik boşlarını ve hızlı net kazandıracak konuları gösteren site: https://omerfatih41.github.io/DenemeTakip/

- `site/index.html`: site ve analiz.
- `site/oku.js`: "XYS'den güncelle" yer iminin çalıştırdığı okuyucu. Kullanıcının kendi XYS oturumunda yalnız okur.
- `site/veri.json`: kayıtlı denemeler. Herkese açıktır; isim, TC numarası ve giriş bilgisi içermez.

XYS'nin güvenlik duvarı GitHub'dan gelen istekleri engellediği için güncelleme yer imiyle yapılır. Yer imiyle eklenen denemeler yalnız o cihazda saklanır.

`site/` değişince **Siteyi yayınla** iş akışı siteyi yeniler. Bunun için **Settings → Pages → Source** ayarı **GitHub Actions** olmalı.
