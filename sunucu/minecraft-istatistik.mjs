// Minecraft sunucusundaki oyuncu istatistiklerini panelden okuyup veri/minecraft.json dosyasına yazar.
// GitHub Actions (.github/workflows/minecraft-istatistik.yml) bunu düzenli olarak çalıştırır.
// Gerekli ortam değişkeni: PANEL_ANAHTAR (Batihost panelinde Hesap > API Anahtarları'ndan alınan anahtar).
// Bu klasör sitede yayınlanmaz (_config.yml'de hariç). Sunucunun IP adresi hiçbir yere yazılmaz.

import { writeFile, readFile } from "node:fs/promises";

const PANEL = process.env.PANEL_ADRES || "https://web.batihost.com";
const SUNUCU = process.env.SUNUCU_ID || "abe016c8";
const ANAHTAR = process.env.PANEL_ANAHTAR;
const DUNYA = process.env.DUNYA || "sehir";
const CIKTI = new URL("../veri/minecraft.json", import.meta.url);

async function istek(yol) {
  const r = await fetch(`${PANEL}/api/client/servers/${SUNUCU}/${yol}`, {
    headers: { Authorization: `Bearer ${ANAHTAR}`, Accept: "application/json" },
  });
  if (!r.ok) throw new Error(`${yol}: HTTP ${r.status}`);
  return r;
}
const dosya = async (yol) => (await istek("files/contents?file=" + encodeURIComponent(yol))).text();
const liste = async (klasor) =>
  ((await (await istek("files/list?directory=" + encodeURIComponent(klasor))).json()).data || []).map((f) => f.attributes);

// Oyuncunun ham istatistiklerinden sitede gösterilecek özet
export function ozet(ham) {
  const s = ham.stats || ham;
  const c = s["minecraft:custom"] || {};
  const al = (k) => Number(c["minecraft:" + k]) || 0;
  const topla = (o) => Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const gurultu = new Set(["short_grass", "tall_grass", "bush", "leaf_litter", "fern", "large_fern", "short_dry_grass", "tall_dry_grass", "seagrass", "tall_seagrass", "firefly_bush"]);
  const enCok = (o, n, filtre) =>
    Object.entries(o || {})
      .map(([k, v]) => [k.replace("minecraft:", ""), Number(v) || 0])
      .filter(([k]) => !filtre || !filtre.has(k))
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([ad, sayi]) => ({ ad, sayi }));
  const kazilan = s["minecraft:mined"] || {};
  const yol = ["walk_one_cm", "sprint_one_cm", "crouch_one_cm", "swim_one_cm", "walk_on_water_one_cm", "walk_under_water_one_cm", "climb_one_cm", "boat_one_cm", "horse_one_cm", "minecart_one_cm", "pig_one_cm", "strider_one_cm", "aviate_one_cm"]
    .reduce((a, k) => a + al(k), 0);
  return {
    oynama_dk: Math.round(al("play_time") / 1200),
    olum: al("deaths"),
    yaratik: al("mob_kills"),
    oyuncu: al("player_kills"),
    kirilan: topla(kazilan),
    elmas: (Number(kazilan["minecraft:diamond_ore"]) || 0) + (Number(kazilan["minecraft:deepslate_diamond_ore"]) || 0),
    yol_m: Math.round(yol / 100),
    zipla: al("jump"),
    uyku: al("sleep_in_bed"),
    en_cok_kirilan: enCok(kazilan, 3, gurultu),
    en_cok_olduren: enCok(s["minecraft:killed_by"], 1)[0] || null,
    en_cok_oldurulen: enCok(s["minecraft:killed"], 1)[0] || null,
  };
}

async function main() {
  if (!ANAHTAR) throw new Error("PANEL_ANAHTAR tanımlı değil.");
  const onbellek = JSON.parse(await dosya("/usercache.json"));
  const adlar = Object.fromEntries(onbellek.map((u) => [u.uuid, u]));
  const statlar = (await liste(`/${DUNYA}/players/stats`)).filter((f) => f.is_file && f.name.endsWith(".json"));

  const oyuncular = [];
  for (const f of statlar) {
    const uuid = f.name.replace(/\.json$/, "");
    const kayit = adlar[uuid];
    if (!kayit) continue; // adı bilinmeyen oyuncuyu gösterme
    const ham = JSON.parse(await dosya(`/${DUNYA}/players/stats/${f.name}`));
    // usercache'teki son kullanma tarihi son girişten 1 ay sonrasıdır
    const bitis = Date.parse(String(kayit.expiresOn || "").replace(" +0000", "Z").replace(" ", "T"));
    let sonGiris = f.modified_at || null;
    if (Number.isFinite(bitis)) {
      const t = new Date(bitis);
      t.setUTCMonth(t.getUTCMonth() - 1);
      sonGiris = t.toISOString();
    }
    oyuncular.push({ ad: kayit.name, bedrock: kayit.name.startsWith("."), son_giris: sonGiris, ...ozet(ham) });
  }
  oyuncular.sort((a, b) => b.oynama_dk - a.oynama_dk);

  const yeni = { oyuncular };
  // Değişiklik yoksa dosyaya dokunma (gereksiz commit olmasın)
  try {
    const eski = JSON.parse(await readFile(CIKTI, "utf8"));
    if (JSON.stringify(eski.oyuncular) === JSON.stringify(oyuncular)) {
      console.log("Değişiklik yok.");
      return;
    }
  } catch {}
  yeni.guncelleme = new Date().toISOString();
  await writeFile(CIKTI, JSON.stringify({ guncelleme: yeni.guncelleme, oyuncular }, null, 1) + "\n");
  console.log(`${oyuncular.length} oyuncu yazıldı.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((h) => {
    console.error(h.message);
    process.exit(1);
  });
}
