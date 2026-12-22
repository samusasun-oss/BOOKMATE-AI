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

Gemini API anahtarı **yalnızca sunucu tarafında** (`api/` Vercel Serverless Functions) okunur ve hiçbir zaman tarayıcıya veya istemci bundle'ına gönderilmez.

1. [Vercel Dashboard](https://vercel.com/dashboard) üzerinden **BOOKMATE AI** projenizi açın.
2. **Settings > Environment Variables** sekmesine gidin.
3. Aşağıdaki ortam değişkenini ekleyin:
   - **Key:** `EVREN_API_KEY`
   - **Value:** Google AI Studio'dan aldığınız geçerli Gemini API anahtarınız
   - **Environments:** `Production`, `Preview` ve `Development` seçeneklerini işaretleyin.
4. *(İsteğe bağlı)* Farklı bir Gemini modeli kullanmak isterseniz ayrıca `GEMINI_MODEL` değişkenini tanımlayabilirsiniz (varsayılan: `gemini-helium`).
5. **Save** butonuna tıklayın ve **Deployments** sekmesinden en son dağıtımı **Redeploy** edin.

> **Güvenlik Notu:** API anahtarını asla `VITE_` önekiyle tanımlamayın ve `.env` dosyasını GitHub deposuna göndermeyin.

## Sunucu Tarafı API Uç Noktaları

- `GET /api/health/ai` — `EVREN_API_KEY` varlığını ve gerçek Gemini API bağlantısını test eder (`connected`, `not_configured`, `unauthorized`, `error`).
- `POST /api/ai/chat` — BookMate AI sohbet yanıtı üretir.
- `POST /api/ai/recommendations` — Öğrenci tercihlerine göre 5 gerçek kitap önerisi üretir.

## Yerel Geliştirme

```bash
npm install
cp .env.example .env
# .env dosyasındaki EVREN_API_KEY alanına kendi Gemini API anahtarınızı yazın
npm run dev
```
