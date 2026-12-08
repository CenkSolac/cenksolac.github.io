# Minecraft harita sunucusu kurulumu (Cloudflare, bir kere)

Kod: `sunucu/harita-sunucu.js`. Sitede yayınlanmaz.

1. dash.cloudflare.com > Workers & Pages > Create > Create Worker. Adı: `cenksolac-harita`. Deploy.
2. Worker > Edit code: içindekileri sil, `harita-sunucu.js` dosyasının tamamını yapıştır. Deploy.
3. Storage & databases > KV > Create namespace (ad: `harita`).
4. Worker > Settings > Bindings > Add > KV namespace. Variable name: `HARITA`. Namespace: `harita`. Deploy.
5. Minecraft sunucusunda `plugins/CenkHarita/config.yml` içindeki `yukleme-adresi` alanına
   `https://cenksolac-harita.HESAP.workers.dev/harita` yaz ve sunucuyu yeniden başlat.

Eklentinin ilk yüklemesi anahtarı otomatik kaydeder. Anahtarı sıfırlamak gerekirse KV'deki `anahtar` kaydını sil.

Sitede resim adresi: `https://cenksolac-harita.HESAP.workers.dev/harita.jpg` (minecraft.html içinde).

Not: Ücretsiz Cloudflare'de KV'ye günde 1000 yazma hakkı var. Eklenti resmi sadece değiştiğinde yükler
(yani oyunda biri varken dakikada bir) ve günde en fazla 700 kez yükler (`gunluk-sinir`).
