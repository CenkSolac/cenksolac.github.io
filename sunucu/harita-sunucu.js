// CenkSolac Minecraft görüntü sunucusu: Cloudflare Worker, TEK dosya, dış paket yok.
// /harita, /harita2d : CenkHarita eklentisinin kuş bakışı haritası (3D ve tam üstten 2D)
// /kamera  : CenkKamera modunun oyuncu gözünden ekran görüntüsü
// /istatistik : CenkIstatistik eklentisinin gönderdiği oyuncu istatistikleri (JSON), site /istatistik.json'dan okur
// Kurulum: sunucu/HARITA-KURULUM.md   Gereken: KV namespace bağlantısı, adı tam olarak HARITA
// Güvenlik: Her görüntü türü için ilk yüklemede gönderilen anahtar kaydedilir, sonra sadece o kabul edilir.
// Anahtarı sıfırlamak için KV'de "anahtar" (harita) ya da "kamera-anahtar" kaydını sil.

const IZINLI = ["https://cenksolac.com", "https://www.cenksolac.com", "https://cenksolac.github.io"];
const EN_BUYUK = 20 * 1024 * 1024;
const TURLER = { harita: "anahtar", harita2d: "anahtar", kamera: "kamera-anahtar", istatistik: "istatistik-anahtar" };

function cors(req) {
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": IZINLI.includes(o) ? o : IZINLI[0], "Access-Control-Expose-Headers": "X-Zaman, X-Oyuncu", Vary: "Origin" };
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

async function yukle(req, env, tur) {
  const anahtar = req.headers.get("X-Harita-Anahtar") || "";
  if (anahtar.length < 32) return new Response("anahtar yok", { status: 401 });
  const gelen = await ozet(anahtar);
  const kayitli = await env.HARITA.get(TURLER[tur]);
  if (!kayitli) await env.HARITA.put(TURLER[tur], gelen);
  else if (!esit(kayitli, gelen)) return new Response("anahtar yanlis", { status: 403 });
  if (!(req.headers.get("Content-Type") || "").startsWith("image/jpeg")) return new Response("jpeg bekleniyor", { status: 415 });
  const govde = await req.arrayBuffer();
  if (govde.byteLength < 100 || govde.byteLength > EN_BUYUK) return new Response("boyut hatali", { status: 413 });
  const b = new Uint8Array(govde);
  if (b[0] !== 0xff || b[1] !== 0xd8) return new Response("jpeg degil", { status: 415 });
  const oyuncu = (req.headers.get("X-Kamera-Oyuncu") || "").replace(/[^A-Za-z0-9_.]/g, "").slice(0, 32);
  await env.HARITA.put(tur, govde, { metadata: { zaman: new Date().toISOString(), oyuncu } });
  return new Response("ok");
}

async function istatistikYukle(req, env) {
  const anahtar = req.headers.get("X-Harita-Anahtar") || "";
  if (anahtar.length < 32) return new Response("anahtar yok", { status: 401 });
  const gelen = await ozet(anahtar);
  const kayitli = await env.HARITA.get(TURLER.istatistik);
  if (!kayitli) await env.HARITA.put(TURLER.istatistik, gelen);
  else if (!esit(kayitli, gelen)) return new Response("anahtar yanlis", { status: 403 });
  const metin = await req.text();
  if (metin.length < 2 || metin.length > 1024 * 1024) return new Response("boyut hatali", { status: 413 });
  let veri;
  try { veri = JSON.parse(metin); } catch (e) { return new Response("json degil", { status: 400 }); }
  if (!veri || !Array.isArray(veri.oyuncular)) return new Response("oyuncular yok", { status: 400 });
  await env.HARITA.put("istatistik", JSON.stringify(veri));
  return new Response("ok");
}

async function istatistikGoster(req, env) {
  const v = await env.HARITA.get("istatistik", { cacheTtl: 60 });
  if (!v) return new Response("henuz yok", { status: 404, headers: cors(req) });
  return new Response(v, { headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" } });
}

async function goster(req, env, ctx, tur) {
  const onbellek = caches.default;
  const anahtar = new Request(new URL("/" + tur + ".jpg", req.url).toString());
  let c = await onbellek.match(anahtar);
  if (!c) {
    const { value, metadata } = await env.HARITA.getWithMetadata(tur, { type: "arrayBuffer", cacheTtl: 30 });
    if (!value) return new Response("henuz goruntu yok", { status: 404, headers: cors(req) });
    c = new Response(value, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=30", "X-Zaman": (metadata && metadata.zaman) || "", "X-Oyuncu": (metadata && metadata.oyuncu) || "" } });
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
      if (yol === "/istatistik" && req.method === "POST") return await istatistikYukle(req, env);
      if (yol === "/istatistik.json" && req.method === "GET") return await istatistikGoster(req, env);
      const m = yol.match(/^\/(harita2d|harita|kamera)(\.jpg)?$/);
      if (m && !m[2] && req.method === "POST") return await yukle(req, env, m[1]);
      if (m && m[2] && (req.method === "GET" || req.method === "HEAD")) return await goster(req, env, ctx, m[1]);
      if (yol === "/") return new Response("CenkSolac harita sunucusu", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      return new Response("yok", { status: 404 });
    } catch (e) {
      return new Response("hata", { status: 500 });
    }
  },
};
