package com.cenksolac.harita;

import org.bukkit.Bukkit;
import org.bukkit.Chunk;
import org.bukkit.ChunkSnapshot;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.logging.Level;

public final class HaritaEklentisi extends JavaPlugin {
    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");
    private static final int KARE_BASINA_ANLIK = 24;     // bir tick'te en fazla kaç yüklü chunk'ın fotoğrafı alınsın
    private static final int AYNI_ANDA_YUKLEME = 4;       // yüklü olmayan chunk'lardan aynı anda kaç tane açılsın
    private static final int DONGU_BASINA_YENI = 96;      // bir turda en fazla kaç çizilmemiş chunk açılsın

    private ExecutorService cizimIsi;
    private Dokular dokular;
    private Cizici cizici;
    private World dunya;
    private File veriKlasoru;

    private final ArrayDeque<long[]> sira = new ArrayDeque<>(); // {cx, cz, yuklu mu (1/0)}
    private final AtomicInteger bekleyen = new AtomicInteger();
    private int ucusta;
    private volatile List<Cizici.Oyuncu> turOyunculari = List.of();
    private volatile boolean zorlaGonder = true;

    private HttpClient http;
    private final byte[][] sonOzetler = new byte[2][];
    private volatile String sonDurum = "henüz yüklenmedi";
    private volatile String sonZaman = "-";
    private volatile int bugunYukleme;
    private volatile LocalDate bugun = LocalDate.now(TR);
    private int turSayisi;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        if (getConfig().getString("anahtar", "").isBlank()) {
            byte[] b = new byte[24];
            new SecureRandom().nextBytes(b);
            getConfig().set("anahtar", HexFormat.of().formatHex(b));
            saveConfig();
        }
        System.setProperty("java.awt.headless", "true");
        veriKlasoru = new File(getDataFolder(), "veri");
        http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();

        String dunyaAdi = getConfig().getString("dunya", "sehir");
        dunya = Bukkit.getWorld(dunyaAdi);
        if (dunya == null) {
            getLogger().severe("Dünya bulunamadı: " + dunyaAdi + ". Eklenti çalışmayacak.");
            return;
        }
        int yaricap = Math.max(32, Math.min(512, getConfig().getInt("yaricap", 160)));
        String surum = Bukkit.getMinecraftVersion();
        dokular = new Dokular(getLogger(), getDataFolder(), surum, 16);
        cizici = new Cizici(getConfig().getInt("merkez-x", 0), getConfig().getInt("merkez-z", -40), yaricap, dokular);

        cizimIsi = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "CenkHarita-cizim");
            t.setDaemon(true);
            t.setPriority(Thread.MIN_PRIORITY);
            return t;
        });
        cizimIsi.submit(() -> {
            try {
                if (cizici.oku(veriKlasoru)) getLogger().info("Kayıtlı harita yüklendi (" + cizici.cizilenSayisi() + "/" + cizici.toplamChunk() + " chunk).");
                dokular.yukle(surum);
            } catch (Throwable e) {
                getLogger().log(Level.SEVERE, "Dokular yüklenemedi, harita çizilemeyecek", e);
            }
        });

        long periyot = 20L * 60 * Math.max(1, getConfig().getInt("dakika", 1));
        Bukkit.getScheduler().runTaskTimer(this, this::tur, 20L * 30, periyot);
        Bukkit.getScheduler().runTaskTimer(this, this::isle, 40L, 1L);
        getLogger().info("CenkHarita açıldı: " + (2 * yaricap) + "x" + (2 * yaricap) + " blok, görünüm: " + getConfig().getString("gorunum", "3d"));
    }

    @Override
    public void onDisable() {
        if (cizimIsi == null) return;
        cizimIsi.shutdown();
        try {
            cizimIsi.awaitTermination(15, TimeUnit.SECONDS);
        } catch (InterruptedException ignored) {
        }
        try {
            if (cizici != null && cizici.cizilenSayisi() > 0) cizici.kaydet(veriKlasoru);
        } catch (Exception e) {
            getLogger().warning("Harita kaydedilemedi: " + e.getMessage());
        }
    }

    /** Her dakika (ana iş parçacığı): bu turda çizilecek chunk'ları sıraya koyar. */
    private void tur() {
        if (dunya == null || !dokular.hazir() || !sira.isEmpty() || bekleyen.get() > 0) return;
        List<Cizici.Oyuncu> oyuncular = new ArrayList<>();
        boolean goster = getConfig().getBoolean("oyunculari-goster", true);
        for (Player p : dunya.getPlayers()) {
            if (!goster) break;
            Location l = p.getLocation();
            oyuncular.add(new Cizici.Oyuncu(p.getName(), l.getX(), l.getY(), l.getZ()));
        }
        boolean kimseYok = dunya.getPlayers().isEmpty();

        int yeni = 0;
        for (int i = 0; i < cizici.chunkGenislik; i++) {
            for (int j = 0; j < cizici.chunkGenislik; j++) {
                int cx = cizici.minCx + i, cz = cizici.minCz + j;
                if (dunya.isChunkLoaded(cx, cz)) {
                    if (!kimseYok || !cizici.cizildiMi(cx, cz)) sira.add(new long[]{cx, cz, 1});
                } else if (!cizici.cizildiMi(cx, cz) && yeni < DONGU_BASINA_YENI && dunya.isChunkGenerated(cx, cz)) {
                    sira.add(new long[]{cx, cz, 0});
                    yeni++;
                }
            }
        }
        turOyunculari = oyuncular;
        if (sira.isEmpty()) {
            if (!kimseYok || zorlaGonder) cizimIsi.submit(this::gonder);
            return;
        }
        bekleyen.set(sira.size());
    }

    /** Her tick (ana iş parçacığı): sıradaki chunk'ların anlık görüntüsünü alıp çizime yollar. */
    private void isle() {
        int alinan = 0;
        while (!sira.isEmpty() && alinan < KARE_BASINA_ANLIK) {
            long[] k = sira.peek();
            int cx = (int) k[0], cz = (int) k[1];
            if (dunya.isChunkLoaded(cx, cz)) {
                sira.poll();
                alinan++;
                ciz(dunya.getChunkAt(cx, cz).getChunkSnapshot(true, false, false));
            } else if (k[2] == 1 || !dunya.isChunkGenerated(cx, cz)) {
                sira.poll(); // bu arada boşaltılmış; sonraki turda tekrar denenir
                bitti();
            } else if (ucusta < AYNI_ANDA_YUKLEME) {
                sira.poll();
                ucusta++;
                dunya.getChunkAtAsync(cx, cz).whenComplete((Chunk c, Throwable h) -> {
                    ucusta--;
                    if (h != null || c == null) { bitti(); return; }
                    ciz(c.getChunkSnapshot(true, false, false));
                });
            } else {
                break;
            }
        }
    }

    private void ciz(ChunkSnapshot s) {
        int minY = dunya.getMinHeight(), maxY = dunya.getMaxHeight();
        cizimIsi.submit(() -> {
            try {
                cizici.ciz(s, minY, maxY);
            } catch (Throwable e) {
                getLogger().log(Level.WARNING, "Chunk çizilemedi " + s.getX() + "," + s.getZ(), e);
            }
            bitti();
        });
    }

    private void bitti() {
        if (bekleyen.decrementAndGet() == 0) cizimIsi.submit(this::gonder);
    }

    /** Çizim iş parçacığında: resmi oluşturur, değiştiyse siteye gönderir. */
    private void gonder() {
        try {
            if (++turSayisi % 10 == 0) cizici.kaydet(veriKlasoru);
            String adres = getConfig().getString("yukleme-adresi", "").trim();
            if (adres.isEmpty()) { sonDurum = "yükleme adresi ayarlanmamış"; return; }
            LocalDate b = LocalDate.now(TR);
            if (!b.equals(bugun)) { bugun = b; bugunYukleme = 0; }
            if (bugunYukleme >= getConfig().getInt("gunluk-sinir", 700)) { sonDurum = "günlük yükleme sınırı doldu"; return; }
            float kalite = (float) getConfig().getDouble("kalite", 0.85);
            // 3D görünüm "/harita"ya, tam üstten (2D) görünüm "/harita2d"ye gider; site ikisi arasında geçiş yapar
            boolean zorla = zorlaGonder;
            String durum3 = yukle(adres, cizici.jpeg(turOyunculari, kalite, true, Math.max(4, Math.min(32, getConfig().getInt("blok-boyutu-3d", 12)))), 0, zorla);
            String durum2 = getConfig().getBoolean("iki-boyut-da-gonder", true)
                    ? yukle(adres + "2d", cizici.jpeg(turOyunculari, kalite, false, Math.max(2, Math.min(32, getConfig().getInt("piksel", 8)))), 1, zorla)
                    : "kapalı";
            if (durum3 == null && durum2 == null) return; // ikisi de değişmemiş
            zorlaGonder = false;
            sonZaman = ZonedDateTime.now(TR).format(DateTimeFormatter.ofPattern("dd.MM HH:mm:ss"));
            sonDurum = "3D: " + (durum3 == null ? "aynı" : durum3) + ", 2D: " + (durum2 == null ? "aynı" : durum2);
        } catch (Throwable e) {
            sonDurum = "hata: " + e.getMessage();
            getLogger().warning("Harita gönderilemedi: " + e);
        }
    }

    /** Resim değiştiyse gönderir. Değişmediyse null döner. */
    private String yukle(String adres, byte[] jpg, int sira, boolean zorla) throws Exception {
        byte[] ozet = MessageDigest.getInstance("SHA-256").digest(jpg);
        if (!zorla && Arrays.equals(ozet, sonOzetler[sira])) return null;
        HttpRequest r = HttpRequest.newBuilder(URI.create(adres))
                .timeout(Duration.ofSeconds(60))
                .header("Content-Type", "image/jpeg")
                .header("X-Harita-Anahtar", getConfig().getString("anahtar", ""))
                .POST(HttpRequest.BodyPublishers.ofByteArray(jpg))
                .build();
        HttpResponse<String> c = http.send(r, HttpResponse.BodyHandlers.ofString());
        if (c.statusCode() / 100 == 2) {
            sonOzetler[sira] = ozet;
            bugunYukleme++;
            return "yüklendi (" + jpg.length / 1024 + " KB)";
        }
        getLogger().warning("Harita yüklenemedi (" + adres + "): HTTP " + c.statusCode() + " " + c.body());
        return "reddedildi HTTP " + c.statusCode();
    }

    @Override
    public boolean onCommand(CommandSender gonderen, Command komut, String etiket, String[] arg) {
        String a = arg.length == 0 ? "durum" : arg[0].toLowerCase();
        switch (a) {
            case "yenile" -> {
                if (cizimIsi == null) return true;
                cizimIsi.submit(() -> { cizici.hepsiniSifirla(); zorlaGonder = true; });
                gonderen.sendMessage("§aHarita baştan çizilecek (birkaç dakika sürebilir).");
            }
            case "gonder" -> {
                if (cizimIsi == null) return true;
                zorlaGonder = true;
                cizimIsi.submit(this::gonder);
                gonderen.sendMessage("§aHarita şimdi gönderiliyor.");
            }
            default -> {
                gonderen.sendMessage("§b[CenkHarita] §fDokular: " + (dokular != null && dokular.hazir() ? "§ahazır" : "§eyükleniyor"));
                if (cizici != null)
                    gonderen.sendMessage("§fÇizilen: " + cizici.cizilenSayisi() + "/" + cizici.toplamChunk() + " chunk, sırada: " + sira.size());
                gonderen.sendMessage("§fSon yükleme: " + sonZaman + " - " + sonDurum + " (bugün " + bugunYukleme + ")");
            }
        }
        return true;
    }
}
