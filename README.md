# VetKlinik Pro — Veteriner Klinik & Hasta Takip Sistemi

Hayvanların aşılarını, hastalık/tedavi geçmişlerini, randevularını ve hem kullanıcı oturum hem de hasta klinik giriş-çıkış kayıtlarını yönetmek için geliştirilmiş sıfır-bağımlılıklı web uygulamasıdır.

## Özellikler

- **Sisteme Giriş / Kayıt / Çıkış (Rol Bazlı Yetkilendirme):**
  - Veteriner Hekim, Klinik Asistanı ve Hayvan Sahibi rolleri
  - Yeni hesap oluşturma ve tek tıkla demo giriş butonları
  - Kullanıcı giriş-çıkış ve hasta klinik giriş-çıkış denetim kayıtları
- **Genel Bakış Paneli:** Günlük randevu akışı, yaklaşan/gecikmiş aşı uyarıları ve özet istatistikler
- **Hayvanlar & Sahipler:** Tür filtresi (Kedi, Köpek, Kuş, Tavşan, Diğer), detaylı Hasta Kartı modalı, çip ve alerji bilgileri
- **Aşı Takip Sistemi:** Yaklaşan (14 gün) ve gecikmiş aşı bildirimleri, tek tıkla "Uygula / Yenile"
- **Hastalık & Tedaviler:** Hazır yaygın hastalık şablonları, teşhis, ilaç/tedavi planı ve iyileşme takibi
- **Randevu Yönetimi:** Çakışma kontrollü randevu oluşturma ve `Planlandı -> Klinikte (Giriş Yapıldı) -> Tamamlandı (Çıkış Yapıldı)` akışı
- **Kalıcı Veri Saklama:** `start.bat` / `server.ps1` üzerinden çalıştırıldığında verileri `data/db.json` dosyasına kaydeder; doğrudan `index.html` açıldığında ise tarayıcı `localStorage` üzerinden çalışmaya devam eder.

## Çalıştırma

### Yöntem 1 (Önerilen — Dosya Veritabanı ile Yerel Sunucu)
`start.bat` dosyasına çift tıklayın veya PowerShell üzerinden çalıştırın:
```powershell
powershell -ExecutionPolicy Bypass -File .\server.ps1 -Port 8080
```
Ardından tarayıcıda `http://localhost:8080` adresini açın.

### Yöntem 2 (Doğrudan Tarayıcıda Açma)
Ek kurulum gerektirmeden `index.html` dosyasına çift tıklayarak Chrome/Edge üzerinde doğrudan kullanabilirsiniz.

## Hazır Demo Hesapları

| Rol | E-posta | Şifre |
|---|---|---|
| Veteriner Hekim | `vet@vetklinik.com` | `123456` |
| Klinik Asistanı | `asistan@vetklinik.com` | `123456` |
| Hayvan Sahibi | `sahip@vetklinik.com` | `123456` |
