(() => {
  "use strict";

  const ingilizce = window.Dil?.dil === "en";
  const dil = ingilizce ? "en-GB" : "tr-TR";
  const cevir = (tr, en) => ingilizce ? en : tr;
  const kimlik = id => document.getElementById(id);
  const panel = kimlik("ds-panel");
  const yayinDurumu = kimlik("ds-durum");
  const guncelleme = kimlik("ds-guncelleme");
  const liste = kimlik("ds-liste");
  const bos = kimlik("ds-bos");
  const daha = kimlik("ds-daha");
  const donemler = kimlik("ds-donem");
  const kategoriler = kimlik("ds-kategoriler");
  const yayinDugmesi = donemler.querySelector('[data-donem="yayin"]');
  const donemDugmeleri = [...donemler.querySelectorAll("button")];
  const kategoriDugmeleri = [...kategoriler.querySelectorAll("button")];
  const sonYayin = cevir("Son yayın", "Last stream");
  const buYayin = cevir("Bu yayın", "Current stream");
  const sayi = new Intl.NumberFormat(dil);
  const gun = new Intl.DateTimeFormat(dil, {day: "numeric", month: "long", timeZone: "Europe/Istanbul"});
  const zaman = new Intl.DateTimeFormat(dil, {dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul"});
  const profilAdi = /^[A-Za-z0-9._]{1,40}$/;
  const resimYolu = /^destekciler\/resim\/[a-z0-9._]+\.(jpg|png|webp)$/;
  const metrikler = {
    jeton: {ad: cevir("Hediyeler", "Gifts"), birim: cevir("jeton", "coins")},
    begeni: {ad: cevir("Beğeniler", "Likes"), birim: cevir("beğeni", "likes")},
    paylasim: {ad: cevir("Paylaşımlar", "Shares"), birim: cevir("paylaşım", "shares")}
  };
  const ilkSayi = 10;
  const enFazla = 50;
  let kategori = "jeton";
  let donemTercihi = null;
  let acik = false;
  let veri = {kisiler: [], son_yayin: null};
  let sonYanit;
  let istekVar = false;
  let zamanlayici;

  if (ingilizce) {
    document.title = "Supporters | CenkSolac";
    kimlik("ds-baslik").textContent = "Supporters";
    kimlik("ds-tesekkur").textContent = "Thank you to everyone who supports my streams.";
    kimlik("ds-siralama").textContent = "Leaderboard";
    kimlik("ds-not").firstElementChild.textContent = "I’d like to be removed from the list";
    donemler.setAttribute("aria-label", "Time period");
    kategoriler.setAttribute("aria-label", "Support category");
    donemler.querySelector('[data-donem="tum"]').textContent = "All time";
  }

  function oge(etiket, sinif, metin) {
    const eleman = document.createElement(etiket);
    if (sinif) eleman.className = sinif;
    if (metin !== undefined) eleman.textContent = metin;
    return eleman;
  }

  function pozitif(deger) {
    const n = typeof deger === "number" || typeof deger === "string" ? Number(deger) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function avatar(kisi, ad) {
    const harf = ad.match(/[\p{L}\p{N}]/u)?.[0]?.toLocaleUpperCase(dil) || "?";
    const yedek = () => {
      const kutu = oge("span", "ds-avatar", harf);
      kutu.setAttribute("aria-hidden", "true");
      return kutu;
    };
    if (!resimYolu.test(kisi.resim || "")) return yedek();
    const resim = oge("img", "ds-avatar");
    resim.alt = "";
    resim.width = 36;
    resim.height = 36;
    resim.loading = "lazy";
    resim.addEventListener("error", () => resim.replaceWith(yedek()), {once: true});
    resim.src = "/" + kisi.resim;
    return resim;
  }

  function satir(kisi, deger, sira) {
    const kullanici = typeof kisi.kullanici === "string" ? kisi.kullanici.trim() : "";
    const ad = (typeof kisi.ad === "string" && kisi.ad.trim()) || kullanici || "?";
    const satir = oge("li", "ds-satir");
    const numara = oge("span", "ds-sira", String(sira));
    numara.setAttribute("aria-hidden", "true");
    const isim = oge("div", "ds-ad");
    const adHedefi = profilAdi.test(kullanici) ? oge("a") : oge("span");
    if (adHedefi.tagName === "A") {
      adHedefi.href = "https://www.tiktok.com/@" + kullanici;
      adHedefi.target = "_blank";
      adHedefi.rel = "noopener noreferrer nofollow";
    }
    adHedefi.append(oge("strong", null, ad));
    if (kullanici && kullanici !== ad) adHedefi.append(oge("small", null, "@" + kullanici));
    isim.append(adHedefi);
    const sayac = oge("span", "ds-deger");
    sayac.append(oge("strong", null, sayi.format(deger)), oge("small", null, metrikler[kategori].birim));
    satir.append(numara, avatar(kisi, ad), isim, sayac);
    return satir;
  }

  function canliMi() {
    const yayin = veri.son_yayin;
    return Boolean(yayin && Object.hasOwn(yayin, "bitti") && !yayin.bitti);
  }

  function tarih(deger) {
    if (typeof deger !== "string" || !deger) return null;
    const sonuc = new Date(deger);
    return Number.isNaN(sonuc.getTime()) ? null : sonuc;
  }

  function durumCiz() {
    const yayin = veri.son_yayin;
    const canli = canliMi();
    const yayinTarihi = tarih(yayin?.tarih);
    const etiket = canli ? cevir("Canlı", "Live") : yayin ? sonYayin : cevir("Yayın bilgisi yok", "Stream status unavailable");
    const durum = !canli && yayinTarihi ? etiket + " · " + gun.format(yayinTarihi) : etiket;
    if (yayinDurumu.textContent !== durum) yayinDurumu.textContent = durum;
    yayinDurumu.toggleAttribute("data-canli", canli);
    yayinDugmesi.textContent = canli ? buYayin : sonYayin;
    yayinDugmesi.hidden = !yayin;

    const guncelTarih = tarih(veri.guncelleme);
    guncelleme.hidden = !guncelTarih;
    if (guncelTarih) {
      guncelleme.dateTime = guncelTarih.toISOString();
      guncelleme.textContent = cevir("Son güncelleme ", "Last updated ") + zaman.format(guncelTarih);
    }
  }

  function kayitVar(kisiler) {
    return kisiler.some(kisi => kisi && Object.keys(metrikler).some(alan => pozitif(kisi[alan])));
  }

  function listeCiz() {
    const yayin = veri.son_yayin;
    const donem = yayin ? donemTercihi || "yayin" : "tum";
    const herhangiKayit = kayitVar(veri.kisiler) || kayitVar(yayin?.kisiler || []);
    panel.hidden = !herhangiKayit;
    kimlik("ds-not").hidden = !herhangiKayit;
    donemler.hidden = !yayin;
    if (!herhangiKayit) return;

    for (const b of donemDugmeleri) b.setAttribute("aria-pressed", String(b.dataset.donem === donem));
    for (const b of kategoriDugmeleri) b.setAttribute("aria-pressed", String(b.dataset.kategori === kategori));
    const kisiler = donem === "yayin" ? yayin.kisiler : veri.kisiler;
    const sirali = kisiler.map(kisi => ({kisi, deger: pozitif(kisi?.[kategori])}))
      .filter(kayit => kayit.deger > 0)
      .sort((a, b) => b.deger - a.deger);
    const gosterilen = sirali.slice(0, acik ? enFazla : ilkSayi);
    const oncekiOdak = liste.contains(document.activeElement) ? document.activeElement.getAttribute("href") : null;
    liste.replaceChildren(...gosterilen.map(({kisi, deger}, i) => satir(kisi, deger, i + 1)));
    if (oncekiOdak) {
      [...liste.querySelectorAll("a")].find(a => a.getAttribute("href") === oncekiOdak)?.focus({preventScroll: true});
    }
    liste.setAttribute("aria-label", metrikler[kategori].ad);
    bos.hidden = gosterilen.length > 0;
    bos.textContent = cevir("Bu kategoride henüz kayıt yok.", "No entries in this category yet.");
    daha.hidden = sirali.length <= ilkSayi;
    daha.setAttribute("aria-expanded", String(acik));
    daha.textContent = acik ? cevir("Daha az göster", "Show less") : cevir("Daha fazla göster", "Show more");
  }

  for (const b of kategoriDugmeleri) {
    b.textContent = metrikler[b.dataset.kategori].ad;
    b.addEventListener("click", () => {
      if (b.dataset.kategori === kategori) return;
      kategori = b.dataset.kategori;
      acik = false;
      listeCiz();
    });
  }
  for (const b of donemDugmeleri) {
    b.addEventListener("click", () => {
      donemTercihi = b.dataset.donem;
      acik = false;
      listeCiz();
    });
  }
  daha.addEventListener("click", () => {
    acik = !acik;
    listeCiz();
  });

  async function yenile() {
    if (document.hidden || istekVar) return;
    clearTimeout(zamanlayici);
    istekVar = true;
    try {
      const yanit = await fetch("/veri/destekciler.json", {cache: "no-cache", signal: AbortSignal.timeout?.(10000)});
      if (!yanit.ok) return;
      const metin = await yanit.text();
      if (metin === sonYanit) return;
      const yeni = JSON.parse(metin);
      const tum = Array.isArray(yeni?.kisiler) ? yeni.kisiler : null;
      const yayin = Array.isArray(yeni?.son_yayin?.kisiler) ? yeni.son_yayin : null;
      if (!tum && !yayin) return;
      veri = {kisiler: tum || [], son_yayin: yayin, guncelleme: yeni.guncelleme};
      sonYanit = metin;
      durumCiz();
      listeCiz();
    } catch {
      // Ağ veya içerik hatasında son geçerli kayıt ekranda kalır.
    } finally {
      istekVar = false;
      zamanlayici = setTimeout(yenile, canliMi() ? 20000 : 60000);
    }
  }

  document.addEventListener("visibilitychange", yenile);
  durumCiz();
  yenile();
})();
