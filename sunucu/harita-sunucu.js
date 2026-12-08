// CenkSolac Minecraft harita sunucusu: Cloudflare Worker, TEK dosya, dış paket yok.
// Minecraft sunucusundaki CenkHarita eklentisi kuş bakışı haritayı buraya yükler, site de buradan gösterir.
// Kurulum: sunucu/HARITA-KURULUM.md
//
// Gerekenler:
//   KV namespace bağlantısı, adı tam olarak: HARITA
//
// Güvenlik: Eklentinin ilk yüklemesinde gönderdiği anahtar kaydedilir; sonra sadece o anahtarla yükleme kabul edilir.
// Anahtarı sıfırlamak için KV'de "anahtar" kaydını sil.

const IZINLI = ["https://cenksolac.com", "https://www.cenksolac.com", "https://cenksolac.github.io"];
const EN_BUYUK = 20 * 1024 * 1024;

function cors(req) {
  const o = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": IZINLI.includes(o) ? o : IZINLI[0],
    "Access-Control-Expose-Headers": "X-Harita-Zaman",
    Vary: "Origin",
  };
}

async function ozet(metin) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(metin));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function esit(a, b) {
  if (a.length !== b.length) return false;
  let f = 0;
  for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return f === 0;
}

async function yukle(req, env) {
  const anahtar = req.headers.get("X-Harita-Anahtar") || "";
  if (anahtar.length < 32) return new Response("anahtar yok", { status: 401 });
  const gelen = await ozet(anahtar);
  const kayitli = await env.HARITA.get("anahtar");
  if (!kayitli) await env.HARITA.put("anahtar", gelen); // ilk yükleme: anahtarı kaydet
  else if (!esit(kayitli, gelen)) return new Response("anahtar yanlış", { status: 403 });

  if (!(req.headers.get("Content-Type") || "").startsWith("image/jpeg")) return new Response("jpeg bekleniyor", { status: 415 });
  const govde = await req.arrayBuffer();
  if (govde.byteLength < 100 || govde.byteLength > EN_BUYUK) return new Response("boyut hatalı", { status: 413 });
  const b = new Uint8Array(govde);
  if (b[0] !== 0xff || b[1] !== 0xd8) return new Response("jpeg değil", { status: 415 });

  const zaman = new Date().toISOString();
  await env.HARITA.put("harita", govde, { metadata: { zaman } });
  return new Response("ok");
}

async function goster(req, env, ctx) {
  const onbellek = caches.default;
  const anahtar = new Request(new URL("/harita.jpg", req.url).toString());
  let c = await onbellek.match(anahtar);
  if (!c) {
    const { value, metadata } = await env.HARITA.getWithMetadata("harita", { type: "arrayBuffer", cacheTtl: 30 });
    if (!value) return new Response("henüz harita yok", { status: 404, headers: cors(req) });
    c = new Response(value, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=30",
        "X-Harita-Zaman": (metadata && metadata.zaman) || "",
      },
    });
    ctx.waitUntil(onbellek.put(anahtar, c.clone()));
  }
  const h = new Headers(c.headers);
  for (const [k, v] of Object.entries(cors(req))) h.set(k, v);
  return new Response(req.method === "HEAD" ? null : c.body, { status: 200, headers: h });
}

export default {
  async fetch(req, env, ctx) {
    try {
      if (!env.HARITA) return new Response("KV baglantisi (HARITA) yok", { status: 500 });
      const yol = new URL(req.url).pathname;
      if (req.method === "OPTIONS") return new Response(null, { headers: { ...cors(req), "Access-Control-Allow-Methods": "GET, HEAD" } });
      if (yol === "/harita" && req.method === "POST") return await yukle(req, env);
      if (yol === "/harita.jpg" && (req.method === "GET" || req.method === "HEAD")) return await goster(req, env, ctx);
      if (yol === "/") return new Response("CenkSolac harita sunucusu", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      return new Response("yok", { status: 404 });
    } catch (e) {
      return new Response("hata", { status: 500 });
    }
  },
};
