package com.cenksolac.harita;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.logging.Logger;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Minecraft'ın kendi blok dokularını (client jar içinden) indirir ve harita için küçültür.
 * Dokular eklenti klasöründe saklanır, her açılışta yeniden indirilmez.
 */
final class Dokular {
    private static final String MANIFEST = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

    // Gri gelen ve biyoma göre boyanan dokular
    private static final int CIM = 0x91BD59, YAPRAK = 0x77AB2F, SU = 0x3F76E4;
    private static final Map<String, Integer> BOYA = new HashMap<>();
    static {
        for (String s : new String[]{"grass_block_top", "short_grass", "tall_grass_top", "fern", "large_fern_top", "sugar_cane", "pink_petals"})
            BOYA.put(s, CIM);
        for (String s : new String[]{"oak_leaves", "jungle_leaves", "acacia_leaves", "dark_oak_leaves", "mangrove_leaves", "vine"})
            BOYA.put(s, YAPRAK);
        BOYA.put("birch_leaves", 0x80A755);
        BOYA.put("spruce_leaves", 0x619961);
        BOYA.put("lily_pad", 0x208030);
        BOYA.put("water_still", SU);
    }

    private final Logger log;
    private final File klasor;
    private final int piksel;
    private final Map<String, int[]> dokular = new ConcurrentHashMap<>();
    private final Map<String, int[]> sonuc = new ConcurrentHashMap<>(); // blok adı -> üst doku (önbellek)
    private final Map<String, int[]> yanSonuc = new ConcurrentHashMap<>(); // blok adı -> yan doku
    private static final int[] YOK = new int[0];
    private volatile boolean hazir;

    Dokular(Logger log, File eklentiKlasoru, String surum, int piksel) {
        this.log = log;
        this.klasor = new File(eklentiKlasoru, "dokular/" + surum.replaceAll("[^0-9A-Za-z._-]", "_"));
        this.piksel = piksel;
    }

    boolean hazir() { return hazir; }

    /** Ana iş parçacığında ÇAĞIRMA: indirme yapabilir. */
    void yukle(String surum) throws Exception {
        File[] var = klasor.listFiles((d, n) -> n.endsWith(".png"));
        if (var == null || var.length < 200) {
            log.info("Blok dokuları indiriliyor (Minecraft " + surum + ")...");
            indir(surum);
        }
        File[] dosyalar = klasor.listFiles((d, n) -> n.endsWith(".png"));
        if (dosyalar == null) throw new IOException("Doku klasörü okunamadı");
        for (File f : dosyalar) {
            try {
                BufferedImage im = ImageIO.read(f);
                if (im == null) continue;
                String ad = f.getName().substring(0, f.getName().length() - 4);
                dokular.put(ad, kucult(im, BOYA.get(ad)));
            } catch (Exception ignored) {
            }
        }
        hazir = true;
        log.info(dokular.size() + " blok dokusu hazır.");
    }

    private void indir(String surum) throws Exception {
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20))
                .followRedirects(HttpClient.Redirect.NORMAL).build();
        JsonObject manifest = json(http, MANIFEST);
        String surumAdresi = null;
        for (JsonElement e : manifest.getAsJsonArray("versions")) {
            JsonObject v = e.getAsJsonObject();
            if (surum.equals(v.get("id").getAsString())) { surumAdresi = v.get("url").getAsString(); break; }
        }
        if (surumAdresi == null) {
            // Tam eşleşme yoksa en yeni sürümü kullan
            JsonArray l = manifest.getAsJsonArray("versions");
            surumAdresi = l.get(0).getAsJsonObject().get("url").getAsString();
            log.warning("Minecraft " + surum + " listede bulunamadı, en yeni sürümün dokuları kullanılacak.");
        }
        String jar = json(http, surumAdresi).getAsJsonObject("downloads").getAsJsonObject("client").get("url").getAsString();
        Files.createDirectories(klasor.toPath());
        HttpRequest r = HttpRequest.newBuilder(URI.create(jar)).timeout(Duration.ofMinutes(5)).GET().build();
        HttpResponse<InputStream> cevap = http.send(r, HttpResponse.BodyHandlers.ofInputStream());
        if (cevap.statusCode() != 200) throw new IOException("Client jar indirilemedi: HTTP " + cevap.statusCode());
        int sayi = 0;
        try (ZipInputStream zip = new ZipInputStream(cevap.body())) {
            ZipEntry g;
            String onEk = "assets/minecraft/textures/block/";
            while ((g = zip.getNextEntry()) != null) {
                String ad = g.getName();
                if (ad.startsWith(onEk) && ad.endsWith(".png") && ad.indexOf('/', onEk.length()) < 0) {
                    Files.copy(zip, new File(klasor, ad.substring(onEk.length())).toPath(), StandardCopyOption.REPLACE_EXISTING);
                    sayi++;
                }
            }
        }
        log.info(sayi + " doku indirildi.");
    }

    private static JsonObject json(HttpClient http, String adres) throws Exception {
        HttpResponse<InputStream> c = http.send(HttpRequest.newBuilder(URI.create(adres)).timeout(Duration.ofSeconds(30)).GET().build(),
                HttpResponse.BodyHandlers.ofInputStream());
        if (c.statusCode() != 200) throw new IOException(adres + ": HTTP " + c.statusCode());
        try (InputStreamReader rd = new InputStreamReader(c.body(), StandardCharsets.UTF_8)) {
            return JsonParser.parseReader(rd).getAsJsonObject();
        }
    }

    /** Dokuyu piksel x piksel boyutuna küçültür; şeffaf yerleri dokunun ortalama renginin koyusuyla doldurur. */
    private int[] kucult(BufferedImage im, Integer boya) {
        int w = im.getWidth();
        int h = Math.min(im.getHeight(), w); // animasyonlu dokularda ilk kare
        int p = piksel;
        int[] out = new int[p * p];
        long tr = 0, tg = 0, tb = 0, tn = 0;
        int[][] ham = new int[p * p][];
        for (int py = 0; py < p; py++) {
            for (int px = 0; px < p; px++) {
                int x0 = px * w / p, x1 = Math.max(x0 + 1, (px + 1) * w / p);
                int y0 = py * h / p, y1 = Math.max(y0 + 1, (py + 1) * h / p);
                long r = 0, g = 0, b = 0, a = 0, n = 0;
                for (int y = y0; y < y1; y++)
                    for (int x = x0; x < x1; x++) {
                        int c = im.getRGB(x, y);
                        int al = (c >>> 24);
                        n++;
                        if (al < 100) continue;
                        a++;
                        r += (c >> 16) & 255; g += (c >> 8) & 255; b += c & 255;
                    }
                if (a * 2 >= n && a > 0) {
                    int[] v = {(int) (r / a), (int) (g / a), (int) (b / a)};
                    ham[py * p + px] = v;
                    tr += v[0]; tg += v[1]; tb += v[2]; tn++;
                }
            }
        }
        int ort = tn == 0 ? 0x7F7F7F : (int) ((tr / tn) * 7 / 10) << 16 | (int) ((tg / tn) * 7 / 10) << 8 | (int) ((tb / tn) * 7 / 10);
        for (int i = 0; i < out.length; i++) {
            int c = ham[i] == null ? ort : (ham[i][0] << 16 | ham[i][1] << 8 | ham[i][2]);
            if (boya != null) c = carp(c, boya);
            out[i] = c;
        }
        return out;
    }

    static int carp(int c, int boya) {
        int r = ((c >> 16) & 255) * ((boya >> 16) & 255) / 255;
        int g = ((c >> 8) & 255) * ((boya >> 8) & 255) / 255;
        int b = (c & 255) * (boya & 255) / 255;
        return r << 16 | g << 8 | b;
    }

    /** Blok adına (ör. "oak_stairs") göre üstten görünen doku. Bulunamazsa null. */
    int[] bul(String blok) {
        int[] v = sonuc.get(blok);
        if (v != null) return v == YOK ? null : v;
        int[] d = ara(blok, false);
        sonuc.put(blok, d == null ? YOK : d);
        return d;
    }

    /** Bloğun yandan görünen dokusu (ör. çimen bloğunun yanı toprak+çimen). */
    int[] bulYan(String blok) {
        int[] v = yanSonuc.get(blok);
        if (v != null) return v == YOK ? null : v;
        int[] d = ara(blok, true);
        if (d == null) d = bul(blok);
        yanSonuc.put(blok, d == null ? YOK : d);
        return d;
    }

    int boyut() { return piksel; }

    private int[] ilk(String... adaylar) {
        for (String c : adaylar) { int[] d = dokular.get(c); if (d != null) return d; }
        return null;
    }

    private int[] ara(String n, boolean yan) {
        if (yan) {
            String ozelYan = switch (n) {
                case "crafting_table" -> "crafting_table_front";
                case "furnace", "smoker", "blast_furnace" -> n + "_front";
                case "pumpkin", "carved_pumpkin", "jack_o_lantern" -> n.equals("pumpkin") ? "pumpkin_side" : n;
                case "bookshelf" -> "bookshelf";
                case "snow_block", "snow" -> "snow";
                default -> null;
            };
            if (ozelYan != null && dokular.containsKey(ozelYan)) return dokular.get(ozelYan);
            if (n.equals("water") || n.equals("lava") || n.equals("farmland")) return null; // üst dokusu kullanılır
        }
        String ozel = switch (n) {
            case "water", "bubble_column" -> "water_still";
            case "lava" -> "lava_still";
            case "farmland" -> "farmland_moist";
            case "snow", "snow_block", "powder_snow" -> "snow";
            case "bookshelf", "chest", "trapped_chest", "barrel" -> n.equals("barrel") ? "barrel_top" : "oak_planks";
            case "ender_chest" -> "obsidian";
            case "glass_pane" -> "glass";
            case "dirt_path" -> "dirt_path_top";
            case "cauldron", "water_cauldron", "lava_cauldron" -> "cauldron_top";
            default -> null;
        };
        if (ozel != null && dokular.containsKey(ozel)) return dokular.get(ozel);

        String t = n;
        if (t.endsWith("_bed")) t = t.substring(0, t.length() - 4) + "_wool";
        else if (t.endsWith("_carpet")) t = t.substring(0, t.length() - 7) + "_wool";
        else if (t.endsWith("_stained_glass_pane")) t = t.substring(0, t.length() - 5);
        else if (t.endsWith("_wood") || t.endsWith("_hyphae")) t = t.replaceAll("_(wood|hyphae)$", t.endsWith("_wood") ? "_log" : "_stem");

        int[] d0 = yan ? ilk(t + "_side", t, t + "_top") : ilk(t + "_top", t);
        if (d0 != null) return d0;

        String kok = t.replaceAll("_(slab|stairs|wall|fence_gate|fence|pressure_plate|button|wall_sign|sign|wall_hanging_sign|hanging_sign|door|trapdoor)$", "");
        if (!kok.equals(t)) {
            if (t.endsWith("_door") && dokular.containsKey(t + "_top")) return dokular.get(t + "_top");
            int[] d1 = yan ? ilk(kok + "_side", kok, kok + "s", kok + "_planks", kok + "_block", kok + "_bricks", kok + "_top")
                    : ilk(kok + "_top", kok, kok + "s", kok + "_planks", kok + "_block", kok + "_bricks");
            if (d1 != null) return d1;
            // smooth_sandstone -> sandstone_top, cut_copper -> cut_copper
            String sade = kok.replaceFirst("^(smooth|polished|cut|chiseled)_", "");
            for (String c : new String[]{sade + "_top", sade, sade + "s"})
                if (dokular.containsKey(c)) return dokular.get(c);
        }
        String sade = t.replaceFirst("^(smooth|polished|chiseled|cut)_", "");
        return yan ? ilk(sade + "_side", sade, sade + "_top") : ilk(sade + "_top", sade);
    }

    static String ad(org.bukkit.Material m) {
        return m.name().toLowerCase(Locale.ROOT);
    }
}
