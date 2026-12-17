package com.cenksolac.istatistik;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.World;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.io.Reader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.logging.Level;

/**
 * Oyuncu istatistiklerini (dünyanın players/stats klasöründeki dosyalardan) birkaç dakikada bir okur,
 * sitede gösterilecek özeti çıkarır ve cenksolac.com'un Cloudflare sunucusuna gönderir.
 * Sunucuya ek port gerekmez, site sunucuya hiç bağlanmaz.
 */
public final class IstatistikEklentisi extends JavaPlugin {
    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");
    private static final Set<String> GURULTU = Set.of("short_grass", "tall_grass", "bush", "leaf_litter", "fern", "large_fern",
            "short_dry_grass", "tall_dry_grass", "seagrass", "tall_seagrass", "firefly_bush");
    private static final String[] YOL = {"walk_one_cm", "sprint_one_cm", "crouch_one_cm", "swim_one_cm", "walk_on_water_one_cm",
            "walk_under_water_one_cm", "climb_one_cm", "boat_one_cm", "horse_one_cm", "minecart_one_cm", "pig_one_cm",
            "strider_one_cm", "aviate_one_cm"};

    private final Gson gson = new GsonBuilder().disableHtmlEscaping().create();
    private final AtomicBoolean calisiyor = new AtomicBoolean();
    private HttpClient http;
    private volatile byte[] sonOzet;
    private volatile String sonDurum = "henüz gönderilmedi";
    private volatile String sonZaman = "-";

    private record Kayit(UUID uuid, String ad, long sonGiris, boolean cevrimici) {}

    @Override
    public void onEnable() {
        saveDefaultConfig();
        if (getConfig().getString("anahtar", "").isBlank()) {
            byte[] b = new byte[24];
            new SecureRandom().nextBytes(b);
            getConfig().set("anahtar", HexFormat.of().formatHex(b));
            saveConfig();
        }
        http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
        long periyot = 20L * 60 * Math.max(1, getConfig().getInt("dakika", 5));
        Bukkit.getScheduler().runTaskTimer(this, () -> topla(false), 20L * 60, periyot);
        getLogger().info("CenkIstatistik açıldı: " + getConfig().getInt("dakika", 5) + " dakikada bir gönderilecek.");
    }

    /** Ana iş parçacığında: oyuncu listesini toplar, okuma ve gönderimi arka plana verir. */
    private void topla(boolean zorla) {
        if (!calisiyor.compareAndSet(false, true)) return;
        try {
            World dunya = Bukkit.getWorld(getConfig().getString("dunya", "sehir"));
            if (dunya == null) { sonDurum = "dünya bulunamadı"; calisiyor.set(false); return; }
            File statKlasoru = statKlasoruBul(dunya);
            if (statKlasoru == null) { sonDurum = "istatistik klasörü bulunamadı (" + dunya.getWorldFolder() + ")"; calisiyor.set(false); return; }
            File[] dosyalar = statKlasoru.listFiles((d, n) -> n.endsWith(".json"));
            List<Kayit> kayitlar = new ArrayList<>();
            if (dosyalar != null) {
                for (File f : dosyalar) {
                    UUID u;
                    try { u = UUID.fromString(f.getName().substring(0, f.getName().length() - 5)); } catch (IllegalArgumentException e) { continue; }
                    OfflinePlayer op = Bukkit.getOfflinePlayer(u);
                    Player p = op.getPlayer();
                    String ad = p != null ? p.getName() : op.getName();
                    if (ad == null || ad.isBlank()) continue; // adı bilinmeyen oyuncuyu gösterme
                    long son = p != null ? System.currentTimeMillis() : Math.max(op.getLastSeen(), op.getLastLogin());
                    kayitlar.add(new Kayit(u, ad, son, p != null));
                }
            }
            File klasor = statKlasoru;
            Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
                try {
                    gonder(klasor, kayitlar, zorla);
                } catch (Throwable e) {
                    sonDurum = "hata: " + e.getMessage();
                    getLogger().log(Level.WARNING, "İstatistik gönderilemedi", e);
                } finally {
                    calisiyor.set(false);
                }
            });
        } catch (Throwable e) {
            calisiyor.set(false);
            getLogger().log(Level.WARNING, "İstatistik toplanamadı", e);
        }
    }

    private File bulunan;

    /** 26.x'te dünya klasörü "sehir/dimensions/..." gibi alt klasör olabiliyor; players/stats'ı yukarı doğru arar. */
    private File statKlasoruBul(World dunya) {
        if (bulunan != null && bulunan.isDirectory()) return bulunan;
        List<File> adaylar = new ArrayList<>();
        for (File f = dunya.getWorldFolder(); f != null && adaylar.size() < 12; f = f.getParentFile()) {
            adaylar.add(new File(f, "players/stats"));
            adaylar.add(new File(f, "stats"));
        }
        adaylar.add(new File(Bukkit.getWorldContainer(), dunya.getName() + "/players/stats"));
        adaylar.add(new File(Bukkit.getWorldContainer(), getConfig().getString("dunya", "sehir") + "/players/stats"));
        for (File a : adaylar) {
            File[] d = a.listFiles((x, n) -> n.endsWith(".json"));
            if (d != null && d.length > 0) {
                bulunan = a;
                getLogger().info("İstatistik klasörü: " + a.getPath());
                return a;
            }
        }
        return null;
    }

    private void gonder(File klasor, List<Kayit> kayitlar, boolean zorla) throws Exception {
        JsonArray oyuncular = new JsonArray();
        List<JsonObject> liste = new ArrayList<>();
        JsonArray cevrimici = new JsonArray();
        for (Kayit k : kayitlar) {
            File f = new File(klasor, k.uuid() + ".json");
            JsonObject ham;
            try (Reader r = Files.newBufferedReader(f.toPath(), StandardCharsets.UTF_8)) {
                ham = JsonParser.parseReader(r).getAsJsonObject();
            } catch (Exception e) {
                continue;
            }
            JsonObject o = ozet(ham);
            JsonObject sirali = new JsonObject();
            sirali.addProperty("ad", k.ad());
            sirali.addProperty("bedrock", k.ad().startsWith("."));
            sirali.addProperty("cevrimici", k.cevrimici());
            if (k.sonGiris() > 0) sirali.addProperty("son_giris", Instant.ofEpochMilli(k.sonGiris()).toString());
            for (Map.Entry<String, JsonElement> e : o.entrySet()) sirali.add(e.getKey(), e.getValue());
            liste.add(sirali);
            if (k.cevrimici()) cevrimici.add(k.ad());
        }
        if (liste.isEmpty()) { sonDurum = "oyuncu bulunamadı, gönderilmedi"; return; }
        liste.sort(Comparator.comparingInt((JsonObject j) -> j.get("oynama_dk").getAsInt()).reversed());
        liste.forEach(oyuncular::add);

        // Değişiklik kontrolü güncelleme saati olmadan yapılır
        JsonObject govde = new JsonObject();
        govde.add("oyuncular", oyuncular);
        govde.add("cevrimici", cevrimici);
        byte[] ozet = MessageDigest.getInstance("SHA-256").digest(gson.toJson(govde).getBytes(StandardCharsets.UTF_8));
        if (!zorla && Arrays.equals(ozet, sonOzet)) return;

        govde.addProperty("guncelleme", Instant.now().toString());
        byte[] json = gson.toJson(govde).getBytes(StandardCharsets.UTF_8);
        String adres = getConfig().getString("adres", "").trim();
        if (adres.isEmpty()) { sonDurum = "adres ayarlanmamış"; return; }
        HttpRequest r = HttpRequest.newBuilder(URI.create(adres))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .header("X-Harita-Anahtar", getConfig().getString("anahtar", ""))
                .POST(HttpRequest.BodyPublishers.ofByteArray(json))
                .build();
        HttpResponse<String> c = http.send(r, HttpResponse.BodyHandlers.ofString());
        sonZaman = ZonedDateTime.now(TR).format(DateTimeFormatter.ofPattern("dd.MM HH:mm:ss"));
        if (c.statusCode() / 100 == 2) {
            sonOzet = ozet;
            sonDurum = "gönderildi (" + oyuncular.size() + " oyuncu)";
        } else {
            sonDurum = "reddedildi: HTTP " + c.statusCode() + " " + c.body();
            getLogger().warning("İstatistik reddedildi: HTTP " + c.statusCode() + " " + c.body());
        }
    }

    // --------------------------------------------------------------- özet (sitedeki sunucu/minecraft-istatistik.mjs ile aynı)
    private static long al(JsonObject o, String k) {
        if (o == null) return 0;
        JsonElement e = o.get(k.contains(":") ? k : "minecraft:" + k);
        try { return e == null ? 0 : e.getAsLong(); } catch (Exception ex) { return 0; }
    }

    private static JsonObject grup(JsonObject s, String ad) {
        JsonElement e = s.get("minecraft:" + ad);
        return e != null && e.isJsonObject() ? e.getAsJsonObject() : new JsonObject();
    }

    private static List<Map.Entry<String, Long>> enCok(JsonObject o, int n, Set<String> filtre) {
        List<Map.Entry<String, Long>> l = new ArrayList<>();
        for (Map.Entry<String, JsonElement> e : o.entrySet()) {
            String ad = e.getKey().replace("minecraft:", "");
            if (filtre != null && filtre.contains(ad)) continue;
            long v;
            try { v = e.getValue().getAsLong(); } catch (Exception ex) { continue; }
            l.add(Map.entry(ad, v));
        }
        l.sort((a, b) -> Long.compare(b.getValue(), a.getValue()));
        return l.size() > n ? l.subList(0, n) : l;
    }

    private static JsonObject nesne(Map.Entry<String, Long> e) {
        JsonObject j = new JsonObject();
        j.addProperty("ad", e.getKey());
        j.addProperty("sayi", e.getValue());
        return j;
    }

    static JsonObject ozet(JsonObject ham) {
        JsonObject s = ham.has("stats") ? ham.getAsJsonObject("stats") : ham;
        JsonObject c = grup(s, "custom");
        JsonObject kazilan = grup(s, "mined");
        long kirilan = 0;
        for (Map.Entry<String, JsonElement> e : kazilan.entrySet()) try { kirilan += e.getValue().getAsLong(); } catch (Exception ignored) {}
        long yol = 0;
        for (String k : YOL) yol += al(c, k);

        JsonObject o = new JsonObject();
        o.addProperty("oynama_dk", Math.round(al(c, "play_time") / 1200.0));
        o.addProperty("olum", al(c, "deaths"));
        o.addProperty("yaratik", al(c, "mob_kills"));
        o.addProperty("oyuncu", al(c, "player_kills"));
        o.addProperty("kirilan", kirilan);
        o.addProperty("elmas", al(kazilan, "minecraft:diamond_ore") + al(kazilan, "minecraft:deepslate_diamond_ore"));
        o.addProperty("yol_m", Math.round(yol / 100.0));
        o.addProperty("zipla", al(c, "jump"));
        o.addProperty("uyku", al(c, "sleep_in_bed"));
        JsonArray k = new JsonArray();
        for (Map.Entry<String, Long> e : enCok(kazilan, 3, GURULTU)) k.add(nesne(e));
        o.add("en_cok_kirilan", k);
        List<Map.Entry<String, Long>> olduren = enCok(grup(s, "killed_by"), 1, null);
        o.add("en_cok_olduren", olduren.isEmpty() ? null : nesne(olduren.get(0)));
        List<Map.Entry<String, Long>> oldurulen = enCok(grup(s, "killed"), 1, null);
        o.add("en_cok_oldurulen", oldurulen.isEmpty() ? null : nesne(oldurulen.get(0)));
        o.add("detay", detay(s));
        return o;
    }

    /** Tüm istatistik grupları (custom, mined, killed, crafted, used, picked_up, ...), "minecraft:" öneki atılmış, büyükten küçüğe. */
    static JsonObject detay(JsonObject s) {
        JsonObject d = new JsonObject();
        for (Map.Entry<String, JsonElement> g : s.entrySet()) {
            if (!g.getValue().isJsonObject()) continue;
            List<Map.Entry<String, Long>> l = enCok(g.getValue().getAsJsonObject(), Integer.MAX_VALUE, null);
            if (l.isEmpty()) continue;
            JsonObject grp = new JsonObject();
            for (Map.Entry<String, Long> e : l) if (e.getValue() != 0) grp.addProperty(e.getKey(), e.getValue());
            d.add(g.getKey().replace("minecraft:", ""), grp);
        }
        return d;
    }

    @Override
    public boolean onCommand(CommandSender gonderen, Command komut, String etiket, String[] arg) {
        if (arg.length > 0 && arg[0].equalsIgnoreCase("gonder")) {
            topla(true);
            gonderen.sendMessage("§aİstatistikler şimdi gönderiliyor.");
        } else {
            gonderen.sendMessage("§b[CenkIstatistik] §fSon gönderim: " + sonZaman + " - " + sonDurum);
        }
        return true;
    }
}
