# MCCinema 2.5.3 jar'ini YouTube'dan en fazla 480p indirecek sekilde yamalar.
# Sinif dosyasindaki "height<=1080" metni ayni uzunlukta "height<=0480" ile degistirilir.
import hashlib, sys, zipfile, urllib.request
URL = "https://cdn.modrinth.com/data/TBKVCamZ/versions/ZYA6yK4B/MCCinema-2.5.3-all.jar"
SHA1 = "5651fb4008de57ec22931ab7b74b490f2cb10f49"
veri = urllib.request.urlopen(URL).read()
assert hashlib.sha1(veri).hexdigest() == SHA1, "jar degismis"
open("orijinal.jar", "wb").write(veri)
toplam = 0
with zipfile.ZipFile("orijinal.jar") as gir, zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as cik:
    for bilgi in gir.infolist():
        icerik = gir.read(bilgi.filename)
        if bilgi.filename.startswith("de/erethon/mccinema/download/") and bilgi.filename.endswith(".class"):
            n = icerik.count(b"height<=1080")
            if n:
                icerik = icerik.replace(b"height<=1080", b"height<=0480")
                toplam += n
                print(bilgi.filename, n)
        cik.writestr(bilgi, icerik)
assert toplam >= 2, toplam
print("yamalanan:", toplam)
