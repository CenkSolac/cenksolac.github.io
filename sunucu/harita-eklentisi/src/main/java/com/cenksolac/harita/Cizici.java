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
import java.util.List;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/**
 * Haritanın kendisi: her blok için üstten görünen dokuyu bir piksel dizisine çizer.
 * Sadece tek bir iş parçacığından (eklentinin çizim iş parçacığı) kullanılır.
 */
final class Cizici {
    record Oyuncu(String ad, double x, double z) {}

    private static final int BOS = 0x0B1020; // henüz çizilmemiş alan (site arka plan rengi)

    final int minX, minZ, genislik, piksel, boy;
    final int minCx, minCz, chunkGenislik;
    private final int[] pikseller;
    private final int[] yukseklik;
    private final boolean[] cizildi;
    private final Dokular dokular;
    private int cizilenSayisi;

    Cizici(int merkezX, int merkezZ, int yaricap, int piksel, Dokular dokular) {
        this.minX = merkezX - yaricap;
        this.minZ = merkezZ - yaricap;
        this.genislik = yaricap * 2;
        this.piksel = piksel;
        this.boy = genislik * piksel;
        this.dokular = dokular;
        this.minCx = Math.floorDiv(minX, 16);
        this.minCz = Math.floorDiv(minZ, 16);
        this.chunkGenislik = Math.floorDiv(minX + genislik - 1, 16) - minCx + 1;
        this.pikseller = new int[boy * boy];
        java.util.Arrays.fill(pikseller, BOS);
        this.yukseklik = new int[genislik * genislik];
        java.util.Arrays.fill(yukseklik, Integer.MIN_VALUE);
        this.cizildi = new boolean[chunkGenislik * chunkGenislik];
    }

    boolean cizildiMi(int cx, int cz) {
        int i = (cx - minCx) + (cz - minCz) * chunkGenislik;
        return i >= 0 && i < cizildi.length && cizildi[i];
    }

    int cizilenSayisi() { return cizilenSayisi; }
    int toplamChunk() { return cizildi.length; }

    void hepsiniSifirla() {
        java.util.Arrays.fill(cizildi, false);
        cizilenSayisi = 0;
    }

    private static boolean susMu(Material m, String ad) {
        // Üstten bakınca altındaki blok görünsün diye atlanan küçük şeyler (çimen, çiçek, meşale...)
        if (m == Material.WATER || m == Material.LAVA) return false;
        if (ad.endsWith("_carpet") || ad.endsWith("_pressure_plate") || ad.equals("snow") || ad.equals("lily_pad")
                || ad.endsWith("_slab") || ad.endsWith("_bed") || ad.contains("leaves") || ad.contains("glass")) return false;
        return !m.isSolid();
    }

    private static boolean suMu(Material m, String ad) {
        return m == Material.WATER || m == Material.BUBBLE_COLUMN || ad.equals("kelp") || ad.equals("kelp_plant")
                || ad.equals("seagrass") || ad.equals("tall_seagrass");
    }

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
                blok(s, lx, lz, ix, iz, minY, maxY);
            }
        }
        if (!cizildi[ci]) { cizildi[ci] = true; cizilenSayisi++; }
    }

    private void blok(ChunkSnapshot s, int lx, int lz, int ix, int iz, int minY, int maxY) {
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

        int derinlik = 0;
        if (suMu(m, ad)) {
            int yy = y;
            while (yy > minY && derinlik < 24) {
                Material alt = s.getBlockType(lx, yy - 1, lz);
                if (!suMu(alt, Dokular.ad(alt))) break;
                yy--; derinlik++;
            }
            m = Material.WATER; ad = "water";
        }

        int[] doku = dokular.bul(ad);
        int duz = 0x7F7F7F;
        if (doku == null) {
            try {
                duz = s.getBlockData(lx, y, lz).getMapColor().asRGB();
            } catch (Throwable ignored) {
            }
        }

        // Kuzeydeki bloğa göre gölge: yüksek yer açık, alçak yer koyu (oyundaki harita gibi)
        int kuzey = iz > 0 ? yukseklik[ix + (iz - 1) * genislik] : Integer.MIN_VALUE;
        double f = 1.0;
        if (derinlik > 0) f = 1.0 - Math.min(derinlik, 12) * 0.035;
        else if (kuzey != Integer.MIN_VALUE) f = y > kuzey ? 1.12 : (y < kuzey ? 0.84 : 1.0);
        yukseklik[ix + iz * genislik] = y;

        int p = piksel, x0 = ix * p, y0 = iz * p;
        for (int py = 0; py < p; py++) {
            int satir = (y0 + py) * boy + x0;
            for (int px = 0; px < p; px++) {
                int c = doku != null ? doku[py * p + px] : duz;
                pikseller[satir + px] = parlaklik(c, f);
            }
        }
    }

    private static int parlaklik(int c, double f) {
        if (f == 1.0) return c;
        int r = Math.min(255, (int) (((c >> 16) & 255) * f));
        int g = Math.min(255, (int) (((c >> 8) & 255) * f));
        int b = Math.min(255, (int) ((c & 255) * f));
        return r << 16 | g << 8 | b;
    }

    private BufferedImage resim() {
        BufferedImage im = new BufferedImage(boy, boy, BufferedImage.TYPE_INT_RGB);
        im.setRGB(0, 0, boy, boy, pikseller, 0, boy);
        return im;
    }

    byte[] jpeg(List<Oyuncu> oyuncular, float kalite) throws IOException {
        BufferedImage im = resim();
        if (oyuncular != null && !oyuncular.isEmpty()) isaretle(im, oyuncular);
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

    private void isaretle(BufferedImage im, List<Oyuncu> oyuncular) {
        Graphics2D g = im.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            int r = Math.max(7, piksel + 3);
            for (Oyuncu o : oyuncular) {
                int px = (int) Math.round((o.x() - minX) * piksel);
                int py = (int) Math.round((o.z() - minZ) * piksel);
                if (px < 0 || py < 0 || px >= boy || py >= boy) continue;
                g.setColor(new Color(0, 0, 0, 170));
                g.fillOval(px - r - 2, py - r - 2, 2 * r + 4, 2 * r + 4);
                g.setColor(new Color(0x7CC4FF));
                g.fillOval(px - r, py - r, 2 * r, 2 * r);
                g.setColor(Color.WHITE);
                g.setStroke(new BasicStroke(2f));
                g.drawOval(px - r, py - r, 2 * r, 2 * r);
                try {
                    // Sunucuda yazı tipi yoksa isim yazılmaz, sadece nokta kalır
                    g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, Math.max(16, piksel * 2 + 2)));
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
            o.writeInt(2);
            o.writeInt(minX); o.writeInt(minZ); o.writeInt(genislik); o.writeInt(piksel);
            for (boolean b : cizildi) o.writeBoolean(b);
            for (int h : yukseklik) o.writeInt(h);
            for (int c : pikseller) o.writeInt(c);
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
            if (in.readInt() != 2) return false;
            if (in.readInt() != minX || in.readInt() != minZ || in.readInt() != genislik || in.readInt() != piksel) return false;
            int n = 0;
            for (int i = 0; i < cizildi.length; i++) { cizildi[i] = in.readBoolean(); if (cizildi[i]) n++; }
            for (int i = 0; i < yukseklik.length; i++) yukseklik[i] = in.readInt();
            for (int i = 0; i < pikseller.length; i++) pikseller[i] = in.readInt();
            cizilenSayisi = n;
            return true;
        } catch (IOException e) {
            return false;
        }
    }

}
