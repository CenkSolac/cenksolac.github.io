package com.cenksolac.kamera;

import com.mojang.blaze3d.platform.NativeImage;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Screenshot;
import net.minecraft.client.multiplayer.ServerData;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.Reader;
import java.io.Writer;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Properties;
import java.util.concurrent.CompletableFuture;

/**
 * CenkSolac sunucusunda oynarken, ayarlanan aralıklarla ekrandaki görüntüyü (HUD olmadan) çekip
 * cenksolac.com'un harita sunucusuna gönderir. Ayarlar: config/cenkkamera.properties
 */
public final class CenkKamera implements ClientModInitializer {
    private static final Logger LOG = LoggerFactory.getLogger("CenkKamera");

    private boolean aktif = true;
    private int aralikSaniye = 120;
    private String sunucu = ""; // config dosyasında ayarlanır (sunucu adresi koda yazılmaz)
    private String adres = "https://cenksolac-harita.mcenksolac.workers.dev/kamera";
    private String anahtar = "";
    private int genislik = 1920;

    private int sayac;
    private int bekle = -1;
    private boolean eskiHud;
    private volatile boolean gonderiliyor;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();

    @Override
    public void onInitializeClient() {
        ayarlariOku();
        ClientTickEvents.END_CLIENT_TICK.register(this::tick);
        LOG.info("CenkKamera hazır (aktif: {}, {} saniyede bir)", aktif, aralikSaniye);
    }

    private void ayarlariOku() {
        Path dosya = FabricLoader.getInstance().getConfigDir().resolve("cenkkamera.properties");
        Properties p = new Properties();
        try {
            if (Files.exists(dosya)) try (Reader r = Files.newBufferedReader(dosya, StandardCharsets.UTF_8)) { p.load(r); }
        } catch (Exception e) {
            LOG.warn("Ayar dosyası okunamadı: {}", e.toString());
        }
        aktif = Boolean.parseBoolean(p.getProperty("aktif", "true"));
        aralikSaniye = Math.max(30, sayi(p.getProperty("aralik-saniye"), 120));
        sunucu = p.getProperty("sunucu", sunucu).trim();
        adres = p.getProperty("adres", adres).trim();
        genislik = Math.max(640, Math.min(3840, sayi(p.getProperty("genislik"), 1920)));
        anahtar = p.getProperty("anahtar", "").trim();
        if (anahtar.length() < 32) {
            byte[] b = new byte[24];
            new SecureRandom().nextBytes(b);
            anahtar = HexFormat.of().formatHex(b);
        }
        p.setProperty("aktif", String.valueOf(aktif));
        p.setProperty("aralik-saniye", String.valueOf(aralikSaniye));
        p.setProperty("sunucu", sunucu);
        p.setProperty("adres", adres);
        p.setProperty("genislik", String.valueOf(genislik));
        p.setProperty("anahtar", anahtar);
        try (Writer w = Files.newBufferedWriter(dosya, StandardCharsets.UTF_8)) {
            p.store(w, "CenkKamera ayarlari. aktif=false yaparsan goruntu gonderilmez. anahtar'i kimseyle paylasma.");
        } catch (Exception e) {
            LOG.warn("Ayar dosyası yazılamadı: {}", e.toString());
        }
    }

    private static int sayi(String s, int v) {
        try { return s == null ? v : Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return v; }
    }

    private boolean uygunMu(Minecraft mc) {
        if (!aktif || mc.player == null || mc.level == null || mc.gui.screen() != null) return false;
        ServerData s = mc.getCurrentServer();
        return !sunucu.isEmpty() && s != null && s.ip != null && s.ip.contains(sunucu);
    }

    private void tick(Minecraft mc) {
        if (bekle >= 0) {
            // HUD gizlendikten birkaç kare sonra görüntüyü al
            if (bekle-- > 0) return;
            try {
                Screenshot.takeScreenshot(mc.gameRenderer.mainRenderTarget(), this::isle);
            } catch (Throwable e) {
                LOG.warn("Ekran görüntüsü alınamadı: {}", e.toString());
                gonderiliyor = false;
            } finally {
                hudGizli(mc, eskiHud);
            }
            return;
        }
        if (!uygunMu(mc)) { sayac = Math.min(sayac, aralikSaniye * 20 - 100); return; }
        if (++sayac < aralikSaniye * 20 || gonderiliyor) return;
        sayac = 0;
        gonderiliyor = true;
        eskiHud = hudGizliMi(mc);
        hudGizli(mc, true);
        bekle = 2;
    }

    // F1 ile gizlenen HUD durumunu bulur (26.x'te alan yeri değişti, adına göre arıyoruz)
    private java.lang.reflect.Field hudAlani;
    private Object hudSahibi;
    private boolean hudArandi;

    private void hudBul(Minecraft mc) {
        if (hudArandi) return;
        hudArandi = true;
        for (Object o : new Object[]{mc.gui.hud, mc.options, mc.gui}) {
            if (o == null) continue;
            for (Class<?> c = o.getClass(); c != null && c != Object.class; c = c.getSuperclass()) {
                for (java.lang.reflect.Field f : c.getDeclaredFields()) {
                    String ad = f.getName().toLowerCase();
                    if (f.getType() == boolean.class && !java.lang.reflect.Modifier.isStatic(f.getModifiers())
                            && (ad.equals("hidegui") || ad.equals("hidden") || ad.equals("hudhidden") || ad.equals("hidehud") || ad.equals("ishidden"))) {
                        try { f.setAccessible(true); hudAlani = f; hudSahibi = o; LOG.info("HUD alanı: {}.{}", c.getSimpleName(), f.getName()); return; }
                        catch (Throwable ignored) {}
                    }
                }
            }
        }
        LOG.info("HUD gizleme alanı bulunamadı, görüntü HUD ile alınacak");
    }

    private boolean hudGizliMi(Minecraft mc) {
        hudBul(mc);
        try { return hudAlani != null && hudAlani.getBoolean(hudSahibi); } catch (Throwable e) { return false; }
    }

    private void hudGizli(Minecraft mc, boolean gizli) {
        hudBul(mc);
        try { if (hudAlani != null) hudAlani.setBoolean(hudSahibi, gizli); } catch (Throwable ignored) {}
    }

    private void isle(NativeImage resim) {
        String oyuncu = Minecraft.getInstance().getUser().getName();
        CompletableFuture.runAsync(() -> {
            Path gecici = null;
            try {
                gecici = Files.createTempFile("cenkkamera", ".png");
                resim.writeToFile(gecici);
                BufferedImage im = ImageIO.read(gecici.toFile());
                byte[] jpg = jpeg(kucult(im, genislik), 0.85f);
                HttpRequest r = HttpRequest.newBuilder(URI.create(adres))
                        .timeout(Duration.ofSeconds(60))
                        .header("Content-Type", "image/jpeg")
                        .header("X-Harita-Anahtar", anahtar)
                        .header("X-Kamera-Oyuncu", oyuncu.replaceAll("[^A-Za-z0-9_.]", ""))
                        .POST(HttpRequest.BodyPublishers.ofByteArray(jpg))
                        .build();
                HttpResponse<String> c = http.send(r, HttpResponse.BodyHandlers.ofString());
                if (c.statusCode() / 100 == 2) LOG.info("Görüntü gönderildi ({} KB)", jpg.length / 1024);
                else LOG.warn("Görüntü reddedildi: HTTP {} {}", c.statusCode(), c.body());
            } catch (Throwable e) {
                LOG.warn("Görüntü gönderilemedi: {}", e.toString());
            } finally {
                try { resim.close(); } catch (Throwable ignored) {}
                if (gecici != null) try { Files.deleteIfExists(gecici); } catch (Exception ignored) {}
                gonderiliyor = false;
            }
        });
    }

    private static BufferedImage kucult(BufferedImage im, int en) {
        if (im.getWidth() <= en) return toRgb(im);
        int boy = Math.round(im.getHeight() * (en / (float) im.getWidth()));
        BufferedImage k = new BufferedImage(en, boy, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = k.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.drawImage(im, 0, 0, en, boy, null);
        g.dispose();
        return k;
    }

    private static BufferedImage toRgb(BufferedImage im) {
        if (im.getType() == BufferedImage.TYPE_INT_RGB) return im;
        BufferedImage k = new BufferedImage(im.getWidth(), im.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = k.createGraphics();
        g.drawImage(im, 0, 0, null);
        g.dispose();
        return k;
    }

    private static byte[] jpeg(BufferedImage im, float kalite) throws Exception {
        ImageWriter w = ImageIO.getImageWritersByFormatName("jpg").next();
        ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 20);
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(out)) {
            w.setOutput(ios);
            ImageWriteParam prm = w.getDefaultWriteParam();
            prm.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            prm.setCompressionQuality(kalite);
            w.write(null, new IIOImage(im, null, null), prm);
        } finally {
            w.dispose();
        }
        return out.toByteArray();
    }
}
