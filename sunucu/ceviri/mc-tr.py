# Minecraft'in Turkce dil dosyasindan blok, esya, yaratik ve istatistik adlarini alip veri/mc-tr.json'a yazar.
import json, sys, urllib.request
SURUM = sys.argv[1] if len(sys.argv) > 1 else "26.3"
al = lambda u: json.load(urllib.request.urlopen(u))
m = al("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
v = next((x for x in m["versions"] if x["id"] == SURUM), None) or next(x for x in m["versions"] if x["id"] == m["latest"]["release"])
print("surum:", v["id"])
idx = al(al(v["url"])["assetIndex"]["url"])
h = idx["objects"]["minecraft/lang/tr_tr.json"]["hash"]
tr = al(f"https://resources.download.minecraft.net/{h[:2]}/{h}")
cikti = {}
for k, deger in tr.items():
    p = k.split(".")
    if len(p) == 3 and p[0] in ("block", "item", "entity", "stat") and p[1] == "minecraft":
        cikti[p[0][0] + ":" + p[2]] = deger
json.dump({"surum": v["id"], "adlar": cikti}, open("veri/mc-tr.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(cikti), "ad yazildi")
