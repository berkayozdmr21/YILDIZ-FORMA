<p align="center">
  <img src="docs/images/kapak.jpg" alt="Yıldız Forma: 3D futbolcu kariyeri oyunu" width="100%">
</p>

<p align="center">
  <b>17 yaşında bir futbolcu olarak başla, maçlarda kritik anları kendin oyna, dünya yıldızlığına yürü.</b><br>
  Three.js ile 3D, Capacitor ile mobil. Kendi top fiziği var.
</p>

## Ekran görüntüleri

| Hücum | Artistik çalım | Gol |
| :---: | :---: | :---: |
| <img src="docs/images/hucum.jpg" alt="Hücum sahnesi" width="260"> | <img src="docs/images/calim.jpg" alt="Çalım anı" width="260"> | <img src="docs/images/gol.jpg" alt="Gol anı" width="260"> |
| **Savunma** | **Karakter oluşturma** | **Kariyer merkezi** |
| <img src="docs/images/savunma.jpg" alt="Savunma sahnesi" width="260"> | <img src="docs/images/karakter.jpg" alt="Görünüm ve fizik ayarı" width="260"> | <img src="docs/images/kariyer.jpg" alt="Kariyer ekranı" width="260"> |

## Neler var

**Maç**
- Bir maçta **6-11 oynanabilir sahne**: hücum, ara pası, orta, frikik, penaltı, savunma ve orta saha mücadelesi.
- Atak, düdükle değil oyunla biter: gol, aut, kalecinin topu alması ya da savunmanın uzaklaştırması. Direkten dönen top oyundadır, kaptırdığın topu geri alabilirsin.
- Pas ver, **PAS İSTE** ile geri al.
- **Yedi artistik çalım:** makas, rulet, elastiko, gökkuşağı, beşik arası, taban çekişi, şut feyki.

**Top fiziği**
- Hava direnci, falso (Magnus etkisi), sekme, yuvarlanma, direkten dönme ve file.

**Kariyer**
- 6 ülkenin iki üst seviyesi: **12 lig, 236 takım**.
- Boy, kilo, kas, ten, yüz, saç ve sakal ayarı. Fizik ölçülerin yeteneklerine yansır.
- Altı oyuncu tipi ve dört kişilik.
- Antrenman, enerji, sakatlık, hoca güveni, taraftar ve moral.
- Puan durumu, transfer teklifleri, maaş, mağaza, hafta arası olayları ve sezon sonu.

## Kontroller

| Hareket | Telefon | Bilgisayar |
| --- | --- | --- |
| Koşma (sonuna kadar itince depar) | Sol çubuk | WASD / oklar, depar için Shift |
| Pas / pas isteme | PAS / PAS İSTE | Q |
| Şut / uzaklaştırma | Sağ alttaki tuş: yerdeki topta basılı tut ve bırak (güç), havadaki topta dokun. Çubuk köşeyi ya da alıcıyı seçer | E veya Enter |
| Elle nişan (isteğe bağlı) | Parmağı kaydır (boy = güç, kavis = falso) | Fareyle sürükle |
| Çalım (top sendeyken) | ÇALIM | Boşluk |
| Müdahale (top rakipteyken) | MÜDAHALE | Boşluk |

## Çalıştırma

[Node.js](https://nodejs.org) kurulu olmalı.

```powershell
git clone https://github.com/berkayozdmr21/YILDIZ-FORMA.git
```

```powershell
cd YILDIZ-FORMA
```

```powershell
npm install
```

```powershell
npm start
```

Sonra tarayıcıda `http://localhost:8130` adresini aç.

### Testler

```powershell
npm test
```

Top fiziğini, sahnelerin sonuçlanmasını, çalımları ve 25 sezonluk bir kariyeri dener.

### Android APK

Android Studio ve Android SDK gerekir. `JAVA_HOME`, Android Studio'nun `jbr` klasörünü gösterebilir.

```powershell
npm run apk
```

Çıktı: `android/app/build/outputs/apk/debug/app-debug.apk`. Bu APK deneme imzalıdır; Google Play için yayın imzalı bir AAB gerekir.

## Proje yapısı

```
www/index.html           Oyun sayfası
www/js/physics.js        Top fiziği
www/js/match.js          Hücum pozisyonları, çalımlar, oyuncu ve kaleci yapay zekâsı
www/js/defense.js        Savunma ve orta saha sahneleri
www/js/career.js         Kariyer, puan durumu, transfer, sezon sonu
www/js/matchview.js      Maç akışı ve dokunmatik kontroller
www/js/render/           3D oyuncular, stadyum, kamera
www/js/data/             Ligler, takımlar, isimler
android/                 Capacitor Android projesi
tests/verify.js          Testler
```

## Yol haritası

- [ ] Gerçek telefonlarda performans ve dokunma ayarı
- [ ] iOS paketi
- [ ] Kupalar, Avrupa maçları ve oynanan milli maçlar
- [ ] Kayıtlı ses efektleri ve müzik
- [ ] Gizlilik politikası, mağaza metinleri ve yayın imzalı paket

## Notlar

Takım adları kurgusaldır ve hiçbir kulüp logosu kullanılmaz. Oyun, hiçbir kulüp, lig ya da federasyonla bağlantılı değildir.

## Lisans

[Apache 2.0](LICENSE). `www/vendor` içindeki [Three.js](https://threejs.org) kendi [MIT lisansıyla](www/vendor/LICENSE) gelir.
