# Anı Çamı — Kişisel 3D Yılbaşı Ağacı

Kendi fotoğraflarınızı karlar altındaki etkileşimli bir 3D yılbaşı ağacına çerçeveli süslemeler olarak ekleyebileceğiniz, Google hesabı tabanlı ve gizlilik odaklı web uygulaması.

## Özellikler

- **Google ile Giriş & Gizlilik**: Her kullanıcının yılbaşı ağacı ve fotoğrafları varsayılan olarak yalnızca kendisine açıktır.
- **Özel Gruplar ve E-posta Davetleri**: Kullanıcılar özel gruplar oluşturup e-posta adresiyle davet gönderebilir. Davet edilen kişi yalnızca kendi hesabıyla daveti **kabul ettiğinde** davet edenin 3D ağacını salt okunur olarak görüntüleyebilir; erişim istendiği an tek tıkla iptal edilebilir.
- **Etkileşimli 3D Yılbaşı Ağacı**: Çok katmanlı karlı çam ağacı, 3 farklı ışık teması, hafif/yoğun kar yağışı, tepe yıldızı seçenekleri ve 4 farklı çerçeve stili (Altın, Polaroid, Yakut, Kar Kristali).

## GitHub Pages ile Statik Yayına Alma

1. Bu projeyi GitHub hesabınızda **`newyear`** adında **public** bir depo olarak oluşturup gönderin (`main` dalına).
2. Depo ayarlarından **Settings → Pages → Build and deployment → Source** bölümünü **GitHub Actions** olarak seçin.
3. `.github/workflows/deploy-pages.yml` iş akışı projeyi `/newyear` alt yoluna uygun şekilde statik olarak derleyip `https://<kullanici-adin>.github.io/newyear/` adresinde otomatik yayınlayacaktır.
4. **Firebase Yetkili Alan Adı (Authorized Domains)**: Google ile girişin canlı sitede çalışması için Firebase Console → **Authentication → Settings → Authorized domains** listesine `<kullanici-adin>.github.io` alan adını ekleyin.

## Yerel Geliştirme

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.
