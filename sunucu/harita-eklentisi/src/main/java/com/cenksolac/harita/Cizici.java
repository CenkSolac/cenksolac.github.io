package com.cenksolac.harita;

import org.bukkit.ChunkSnapshot;
import org.bukkit.Material;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/**
 * Haritanın verisi: her sütun (x,z) için yüzeyin yüksekliği ve yüzeyden aşağı doğru DERIN kadar bloğun türü.
 * Bu veriden iki çeşit resim çizilir: tam üstten (2D) ya da oyundaki gibi eğik 3D (izometrik).
 * Sadece tek bir iş parçacığından (eklentinin çizim iş parçacığı) kullanılır.
 */
final class Cizici {
    record Oyuncu(String ad, double x, double y, double z) {}

    static final int DERIN = 24;
    private static final int ARKA = 0x0B1020; // site arka plan rengi
    private static final int VERI_YOK = Integer.MIN_VALUE;

    final int minX, minZ, genislik;
    final int minCx, minCz, chunkGenislik;
    private final int[] yukseklik;   // yüzey bloğunun y'si
    private final byte[] suDerin;    // yüzeyde su varsa derinliği
    private final short[] bloklar;   // sütun * DERIN: yüzeyden aşağı blok türleri (palet sırası)
    private final boolean[] cizildi;
    private final List<String> palet = new ArrayList<>();
    private final Map<String, Short> paletSira = new HashMap<>();
    private final Dokular dokular;
    private int cizilenSayisi;

    Cizici(int merkezX, int merkezZ, int yaricap, Dokular dokular) {
        this.minX = merkezX - yaricap;
        this.minZ = merkezZ - yaricap;
        this.genislik = yaricap * 2;
        this.dokular = dokular;
        this.minCx = Math.floorDiv(minX, 16);
        this.minCz = Math.floorDiv(minZ, 16);
        this.chunkGenislik = Math.floorDiv(minX + genislik - 1, 16) - minCx + 1;
        int n = genislik * genislik;
        this.yukseklik = new int[n];
        Arrays.fill(yukseklik, VERI_YOK);
        this.suDerin = new byte[n];
        this.bloklar = new short[n * DERIN];
        this.cizildi = new boolean[chunkGenislik * chunkGenislik];
        sira("air");
    }

    boolean cizildiMi(int cx, int cz) {
        int i = (cx - minCx) + (cz - minCz) * chunkGenislik;
        return i >= 0 && i < cizildi.length && cizildi[i];
    }

    int cizilenSayisi() { return cizilenSayisi; }
    int toplamChunk() { return cizildi.length; }

    void hepsiniSifirla() {
        Arrays.fill(cizildi, false);
        cizilenSayisi = 0;
    }

    private short sira(String ad) {
        Short s = paletSira.get(ad);
        if (s != null) return s;
        short y = (short) palet.size();
        palet.add(ad);
        paletSira.put(ad, y);
        return y;
    }

    private static boolean susMu(Material m, String ad) {
        // Çimen, çiçek, meşale gibi küçük şeyler atlanır, altındaki blok çizilir
        if (m == Material.WATER || m == Material.LAVA) return false;
        if (ad.endsWith("_carpet") || ad.endsWith("_pressure_plate") || ad.equals("snow") || ad.equals("lily_pad")
                || ad.endsWith("_slab") || ad.endsWith("_bed") || ad.contains("leaves") || ad.contains("glass")) return false;
        return !m.isSolid();
    }

    private static boolean suMu(Material m, String ad) {
        return m == Material.WATER || m == Material.BUBBLE_COLUMN || ad.equals("kelp") || ad.equals("kelp_plant")
                || ad.equals("seagrass") || ad.equals("tall_seagrass");
    }

    // ------------------------------------------------------------------ veri toplama
    void ciz(ChunkSnapshot s, int minY, int maxY) {
        int cx = s.getX(), cz = s.getZ();
        int ci = (cx - minCx) + (cz - minCz) * chunkGenislik;
        if (ci < 0 || ci >= cizildi.length) return;
        for (int lz = 0; lz < 16; lz++) {
            int iz = cz * 16 + lz - minZ;
            if (iz < 0 || iz >= genislik) continue;
            for (int lx = 0; lx < 16; lx++) {
                int ix = cx * 16 + lx - minX;
                if (ix < 0 || ix >= genislik) continue;
                sutun(s, lx, lz, ix + iz * genislik, minY, maxY);
            }
        }
        if (!cizildi[ci]) { cizildi[ci] = true; cizilenSayisi++; }
    }

    private void sutun(ChunkSnapshot s, int lx, int lz, int i, int minY, int maxY) {
        int y = Math.max(minY, Math.min(maxY - 1, s.getHighestBlockYAt(lx, lz)));
        Material m = s.getBlockType(lx, y, lz);
        int adim = 0;
        while (m.isAir() && y > minY && adim++ < 4) m = s.getBlockType(lx, --y, lz);
        String ad = Dokular.ad(m);
        adim = 0;
        while (susMu(m, ad) && !suMu(m, ad) && y > minY && adim++ < 12) {
            m = s.getBlockType(lx, --y, lz);
            ad = Dokular.ad(m);
        }
        yukseklik[i] = y;
        int derin = 0;
        int taban = i * DERIN;
        for (int k = 0; k < DERIN; k++) {
            int yy = y - k;
            if (yy < minY) { bloklar[taban + k] = sira("bedrock"); continue; }
            Material b = k == 0 ? m : s.getBlockType(lx, yy, lz);
            String ba = Dokular.ad(b);
            if (suMu(b, ba)) {
                if (derin == k) derin++;
                ba = "water";
            } else if (k > 0 && (b.isAir() || susMu(b, ba))) {
                ba = "air";
            }
            bloklar[taban + k] = sira(ba);
        }
        suDerin[i] = (byte) Math.min(derin, 120);
    }

    // ------------------------------------------------------------------ çizim yardımcıları
    private static int parlaklik(int c, double f) {
        if (f == 1.0) return c;
        int r = Math.min(255, (int) (((c >> 16) & 255) * f));
        int g = Math.min(255, (int) (((c >> 8) & 255) * f));
        int b = Math.min(255, (int) ((c & 255) * f));
        return r << 16 | g << 8 | b;
    }

    private int[] ust(short id) {
        return dokular.bul(palet.get(id));
    }

    private int[] yan(short id) {
        int[] d = dokular.bulYan(palet.get(id));
        return d != null ? d : dokular.bul("stone");
    }

    private static final int[] GRI = {0x7F7F7F};

    private static int ornek(int[] doku, int boy, double u, double v) {
        if (doku == null) doku = GRI;
        if (doku.length == 1) return doku[0];
        int x = Math.min(boy - 1, Math.max(0, (int) (u * boy)));
        int y = Math.min(boy - 1, Math.max(0, (int) (v * boy)));
        return doku[y * boy + x];
    }

    private double suKoyu(int i) {
        int d = suDerin[i];
        return d > 0 ? 1.0 - Math.min(d, 12) * 0.035 : 1.0;
    }

    // ------------------------------------------------------------------ 2D (tam üstten)
    private BufferedImage cizUstten(int p) {
        int boy = genislik * p, db = dokular.boyut();
        int[] px = new int[boy * boy];
        Arrays.fill(px, ARKA);
        for (int iz = 0; iz < genislik; iz++) {
            for (int ix = 0; ix < genislik; ix++) {
                int i = ix + iz * genislik;
                int y = yukseklik[i];
                if (y == VERI_YOK) continue;
                int kuzey = iz > 0 ? yukseklik[i - genislik] : VERI_YOK;
                double f = suDerin[i] > 0 ? suKoyu(i) : (kuzey == VERI_YOK ? 1.0 : (y > kuzey ? 1.12 : (y < kuzey ? 0.84 : 1.0)));
                int[] d = ust(bloklar[i * DERIN]);
                for (int a = 0; a < p; a++)
                    for (int b = 0; b < p; b++)
                        px[(iz * p + a) * boy + ix * p + b] = parlaklik(ornek(d, db, (b + 0.5) / p, (a + 0.5) / p), f);
            }
        }
        BufferedImage im = new BufferedImage(boy, boy, BufferedImage.TYPE_INT_RGB);
        im.setRGB(0, 0, boy, boy, px, 0, boy);
        return im;
    }

    // ------------------------------------------------------------------ 3D (izometrik, oyundaki gibi)
    private int enAlt = 60, enUst = 70;

    private void sinirlar() {
        int a = Integer.MAX_VALUE, u = Integer.MIN_VALUE;
        for (int y : yukseklik) if (y != VERI_YOK) { a = Math.min(a, y); u = Math.max(u, y); }
        if (a != Integer.MAX_VALUE) { enAlt = a; enUst = u; }
    }

    private BufferedImage cizUcBoyut(int t) {
        sinirlar();
        int taban = enAlt - 3;                // haritanın kesildiği alt seviye: kenarlarda toprak dilimi görünür
        int yarim = t / 2, ceyrek = t / 4;
        int pay = t;
        int gen = genislik * t + 2 * pay;
        int yuk = (2 * genislik) * ceyrek + (enUst - taban + 2) * yarim + 2 * pay;
        int[] px = new int[gen * yuk];
        Arrays.fill(px, ARKA);
        int db = dokular.boyut();
        short tas = sira("stone"), toprak = sira("dirt"), hava = sira("air"), su = sira("water");

        // Arkadan öne (x+z küçükten büyüğe); aynı köşegendeki sütunlar üst üste binmez
        for (int d = 0; d <= 2 * (genislik - 1); d++) {
            int ixBas = Math.max(0, d - (genislik - 1)), ixSon = Math.min(genislik - 1, d);
            for (int ix = ixBas; ix <= ixSon; ix++) {
                int iz = d - ix;
                int i = ix + iz * genislik;
                int y = yukseklik[i];
                if (y == VERI_YOK) continue;
                int sx = (ix - iz) * yarim + (genislik - 1) * yarim + pay;  // karonun sol kenarı
                int ky = (ix + iz) * ceyrek + pay;                          // y=enUst iken karonun üst köşesi
                int guney = iz + 1 < genislik ? yukseklik[i + genislik] : taban;
                int dogu = ix + 1 < genislik ? yukseklik[i + 1] : taban;
                if (guney == VERI_YOK) guney = taban;
                if (dogu == VERI_YOK) dogu = taban;
                int alt = Math.max(Math.min(guney, dogu), taban);
                // Yan yüzler: aşağıdan yukarı
                for (int by = alt + 1; by <= y; by++) {
                    int k = y - by;
                    short id = k < DERIN ? bloklar[i * DERIN + k] : tas;
                    if (id == hava) {
                        // Ağaç yapraklarının altı boşsa yaprak gibi göster (kahverengi sütun olmasın)
                        short ustId = bloklar[i * DERIN];
                        id = palet.get(ustId).contains("leaves") ? ustId : toprak;
                    }
                    int[] yd = yan(id);
                    double suF = id == su ? 0.8 : 1.0;
                    int oy = ky + (enUst - by) * yarim;
                    if (by > guney) yuzGuney(px, gen, yuk, sx, oy, t, yd, db, 0.80 * suF);
                    if (by > dogu) yuzDogu(px, gen, yuk, sx, oy, t, yd, db, 0.64 * suF);
                }
                // Üst yüz
                int[] ud = ust(bloklar[i * DERIN]);
                int kuzey = iz > 0 ? yukseklik[i - genislik] : VERI_YOK;
                int bati = ix > 0 ? yukseklik[i - 1] : VERI_YOK;
                double f = suKoyu(i);
                if (suDerin[i] == 0 && ((kuzey != VERI_YOK && kuzey > y) || (bati != VERI_YOK && bati > y))) f *= 0.88; // yandaki yüksek bloğun gölgesi
                yuzUst(px, gen, yuk, sx, ky + (enUst - y) * yarim, t, ud, db, f);
            }
        }
        BufferedImage im = new BufferedImage(gen, yuk, BufferedImage.TYPE_INT_RGB);
        im.setRGB(0, 0, gen, yuk, px, 0, gen);
        return im;
    }

    // Üst yüz: köşeleri (sx, oy+t/4), (sx+t/2, oy), (sx+t, oy+t/4), (sx+t/2, oy+t/2)
    private static void yuzUst(int[] px, int gen, int yuk, int sx, int oy, int t, int[] d, int db, double f) {
        double yarim = t / 2.0, ceyrek = t / 4.0;
        for (int py = 0; py < t / 2; py++) {
            int ey = oy + py;
            if (ey < 0 || ey >= yuk) continue;
            for (int pxl = 0; pxl < t; pxl++) {
                double dx = pxl + 0.5 - yarim, dy = py + 0.5;
                double u = (dx / yarim + dy / ceyrek) / 2, v = (dy / ceyrek - dx / yarim) / 2;
                if (u < -0.02 || u > 1.02 || v < -0.02 || v > 1.02) continue;
                int ex = sx + pxl;
                if (ex < 0 || ex >= gen) continue;
                px[ey * gen + ex] = parlaklik(ornek(d, db, u, v), f);
            }
        }
    }

    // Güney (sol) yüz: üst kenarı (sx, oy+t/4) -> (sx+t/2, oy+t/2), t/2 yüksekliğinde
    private static void yuzGuney(int[] px, int gen, int yuk, int sx, int oy, int t, int[] d, int db, double f) {
        double yarim = t / 2.0, ceyrek = t / 4.0;
        for (int pxl = 0; pxl < t / 2; pxl++) {
            double s = (pxl + 0.5) / yarim;
            double ust = ceyrek + s * ceyrek;
            int y0 = (int) Math.floor(oy + ust), y1 = (int) Math.ceil(oy + ust + yarim);
            for (int ey = y0; ey <= y1; ey++) {
                if (ey < 0 || ey >= yuk) continue;
                double v = (ey + 0.5 - oy - ust) / yarim;
                if (v < -0.02 || v > 1.02) continue;
                int ex = sx + pxl;
                if (ex < 0 || ex >= gen) continue;
                px[ey * gen + ex] = parlaklik(ornek(d, db, s, v), f);
            }
        }
    }

    // Doğu (sağ) yüz: üst kenarı (sx+t/2, oy+t/2) -> (sx+t, oy+t/4)
    private static void yuzDogu(int[] px, int gen, int yuk, int sx, int oy, int t, int[] d, int db, double f) {
        double yarim = t / 2.0, ceyrek = t / 4.0;
        for (int pxl = 0; pxl < t / 2; pxl++) {
            double s = (pxl + 0.5) / yarim;
            double ust = yarim - s * ceyrek;
            int y0 = (int) Math.floor(oy + ust), y1 = (int) Math.ceil(oy + ust + yarim);
            for (int ey = y0; ey <= y1; ey++) {
                if (ey < 0 || ey >= yuk) continue;
                double v = (ey + 0.5 - oy - ust) / yarim;
                if (v < -0.02 || v > 1.02) continue;
                int ex = sx + t / 2 + pxl;
                if (ex < 0 || ex >= gen) continue;
                px[ey * gen + ex] = parlaklik(ornek(d, db, s, v), f);
            }
        }
    }

    // ------------------------------------------------------------------ resim
    byte[] jpeg(List<Oyuncu> oyuncular, float kalite, boolean ucBoyut, int boyut) throws IOException {
        int t = Math.max(4, boyut & ~3);
        BufferedImage im = ucBoyut ? cizUcBoyut(t) : cizUstten(Math.max(2, boyut));
        if (oyuncular != null && !oyuncular.isEmpty()) isaretle(im, oyuncular, ucBoyut, ucBoyut ? t : boyut);
        ImageWriter w = ImageIO.getImageWritersByFormatName("jpg").next();
        ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 20);
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(out)) {
            w.setOutput(ios);
            ImageWriteParam prm = w.getDefaultWriteParam();
            prm.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            prm.setCompressionQuality(Math.max(0.3f, Math.min(0.95f, kalite)));
            w.write(null, new IIOImage(im, null, null), prm);
        } finally {
            w.dispose();
        }
        return out.toByteArray();
    }

    private void isaretle(BufferedImage im, List<Oyuncu> oyuncular, boolean ucBoyut, int t) {
        Graphics2D g = im.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            int r = Math.max(8, t / 2 + 4);
            for (Oyuncu o : oyuncular) {
                double fx = o.x() - minX, fz = o.z() - minZ;
                if (fx < 0 || fz < 0 || fx >= genislik || fz >= genislik) continue;
                int px, py;
                if (ucBoyut) {
                    // Blok merkezinin ekrandaki yeri: karonun üst köşesi + yarım karo aşağı
                    px = (int) Math.round((fx - fz) * t / 2.0 + (genislik - 1) * t / 2.0 + t + t / 2.0);
                    py = (int) Math.round((fx + fz) * t / 4.0 + t + (enUst - o.y() + 1) * t / 2.0 - t);
                } else {
                    px = (int) Math.round(fx * t);
                    py = (int) Math.round(fz * t);
                }
                g.setColor(new Color(0, 0, 0, 170));
                g.fillOval(px - r - 2, py - r - 2, 2 * r + 4, 2 * r + 4);
                g.setColor(new Color(0x7CC4FF));
                g.fillOval(px - r, py - r, 2 * r, 2 * r);
                g.setColor(Color.WHITE);
                g.setStroke(new BasicStroke(2f));
                g.drawOval(px - r, py - r, 2 * r, 2 * r);
                try {
                    // Sunucuda yazı tipi yoksa isim yazılmaz, sadece nokta kalır
                    g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, Math.max(18, t + 8)));
                    FontMetrics fm = g.getFontMetrics();
                    String ad = o.ad().startsWith(".") ? o.ad().substring(1) : o.ad();
                    int tw = fm.stringWidth(ad), th = fm.getAscent();
                    int tx = px - tw / 2, ty = py - r - 8;
                    g.setColor(new Color(0, 0, 0, 170));
                    g.fillRoundRect(tx - 6, ty - th, tw + 12, th + 8, 10, 10);
                    g.setColor(Color.WHITE);
                    g.drawString(ad, tx, ty);
                } catch (Throwable ignored) {
                }
            }
        } finally {
            g.dispose();
        }
    }

    // ------------------------------------------------------------------ önbellek (yeniden başlatmada kaybolmasın)
    void kaydet(File klasor) throws IOException {
        klasor.mkdirs();
        File tmp = new File(klasor, "harita.dat.tmp");
        try (DataOutputStream o = new DataOutputStream(new GZIPOutputStream(new FileOutputStream(tmp), 1 << 16))) {
            o.writeInt(3);
            o.writeInt(minX); o.writeInt(minZ); o.writeInt(genislik); o.writeInt(DERIN);
            o.writeInt(palet.size());
            for (String s : palet) o.writeUTF(s);
            for (boolean b : cizildi) o.writeBoolean(b);
            for (int h : yukseklik) o.writeInt(h);
            o.write(suDerin);
            for (short s : bloklar) o.writeShort(s);
        }
        File asil = new File(klasor, "harita.dat");
        if (!tmp.renameTo(asil)) {
            asil.delete();
            if (!tmp.renameTo(asil)) throw new IOException("harita.dat yazılamadı");
        }
    }

    boolean oku(File klasor) {
        File f = new File(klasor, "harita.dat");
        if (!f.isFile()) return false;
        try (DataInputStream in = new DataInputStream(new GZIPInputStream(new FileInputStream(f), 1 << 16))) {
            if (in.readInt() != 3) return false;
            if (in.readInt() != minX || in.readInt() != minZ || in.readInt() != genislik || in.readInt() != DERIN) return false;
            int ps = in.readInt();
            List<String> p = new ArrayList<>(ps);
            for (int i = 0; i < ps; i++) p.add(in.readUTF());
            palet.clear(); paletSira.clear();
            for (String s : p) sira(s);
            int n = 0;
            for (int i = 0; i < cizildi.length; i++) { cizildi[i] = in.readBoolean(); if (cizildi[i]) n++; }
            for (int i = 0; i < yukseklik.length; i++) yukseklik[i] = in.readInt();
            in.readFully(suDerin);
            for (int i = 0; i < bloklar.length; i++) bloklar[i] = in.readShort();
            cizilenSayisi = n;
            return true;
        } catch (IOException e) {
            return false;
        }
    }
}
