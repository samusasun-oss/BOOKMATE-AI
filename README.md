# BOOKMATE AI

Lise öğrencileri için kişiselleştirilmiş yapay zekâ destekli okuma asistanı, dijital kütüphane, okuma takibi ve hedef yönetimi uygulaması.

## Özellikler

- **AI Kitap Önerileri:** Öğrencinin favori türleri, yazarları, yaş aralığı, zorluk tercihi ve okuma amacına göre Gemini destekli gerçek kitap önerileri.
- **BookMate AI Sohbet Asistanı:** Kütüphane ve okuma istatistiklerine duyarlı Türkçe okuma danışmanı.
- **Kişisel Dijital Kütüphane:** Okumakta Olduklarım, Okumak İstediklerim ve Tamamladıklarım rafları; kitap ekleme, düzenleme, silme ve sayfa ilerlemesi takibi.
- **Okuma Takibi ve Grafikler:** Günlük, haftalık ve aylık okuma verilerinden hesaplanan canlı grafikler.
- **Okuma Hedefleri ve Notlar:** Günlük/haftalık sayfa ve aylık kitap hedefleri, alıntılar, notlar ve 1–5 yıldız incelemeler.
- **Gerçek Zamanlı AI Bağlantı Kontrolü:** `/api/health/ai` uç noktası üzerinden gerçek Gemini API testi ve arayüzde anlık durum göstergesi.

## Vercel Ortam Değişkeni Tanımlama Talimatı

Gemini API anahtarları **yalnızca sunucu tarafında** (`api/` Vercel Serverless Functions) okunur ve hiçbir zaman tarayıcıya veya istemci bundle'ına gönderilmez. Uygulama hem `EVREN_API_KEY` hem de `GEMINI_API_KEY` değişkenlerini destekler; arayüzdeki **API Anahtarı Kaynağı** seçicisinden `Otomatik (EVREN → GEMINI)`, `EVREN_API_KEY` veya `GEMINI_API_KEY` arasında geçiş yapabilirsiniz.

1. [Vercel Dashboard](https://vercel.com/dashboard) üzerinden **BOOKMATE AI** projenizi açın.
2. **Settings > Environment Variables** sekmesine gidin.
3. Kullanmak istediğiniz ortam değişkenlerinden birini veya her ikisini ekleyin:
   - **Key:** `EVREN_API_KEY` — **Value:** Google AI Studio Gemini API anahtarınız
   - **Key:** `GEMINI_API_KEY` — **Value:** Google AI Studio Gemini API anahtarınız
   - **Environments:** `Production`, `Preview` ve `Development` seçeneklerini işaretleyin.
4. *(İsteğe bağlı)* Farklı bir Gemini modeli kullanmak isterseniz ayrıca `GEMINI_MODEL` değişkenini tanımlayabilirsiniz (varsayılan: `gemini-2.5-flash`).
5. **Save** butonuna tıklayın ve **Deployments** sekmesinden en son dağıtımı **Redeploy** edin.

> **Güvenlik Notu:** API anahtarlarını asla `VITE_` önekiyle tanımlamayın ve `.env` dosyasını GitHub deposuna göndermeyin.

## Sunucu Tarafı API Uç Noktaları

- `GET /api/health/ai?keySource=auto|EVREN_API_KEY|GEMINI_API_KEY` — Seçili API anahtarının varlığını ve gerçek Gemini API bağlantısını test eder (`connected`, `not_configured`, `unauthorized`, `error`).
- `POST /api/ai/chat` — Seçili `keySource` ile BookMate AI sohbet yanıtı üretir.
- `POST /api/ai/recommendations` — Seçili `keySource` ile öğrenci tercihlerine göre 5 gerçek kitap önerisi üretir.

## Yerel Geliştirme

```bash
npm install
cp .env.example .env
# .env dosyasındaki EVREN_API_KEY ve/veya GEMINI_API_KEY alanına Gemini API anahtarınızı yazın
npm run dev
```
