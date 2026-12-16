(() => {
  "use strict";

  const ana = document.querySelector(".seri-ana");
  let icerik = ana.querySelector(".seri-icerik");
  if (!icerik) {
    const secim = new URL(location.href).searchParams.get("seri");
    const sablon = Array.from(ana.querySelectorAll("template[data-seri]"))
      .find(aday => aday.dataset.seri === secim);
    if (sablon) {
      ana.prepend(sablon.content.cloneNode(true));
      icerik = ana.querySelector(".seri-icerik");
    }
  }
  if (!icerik) {
    ana.querySelector(".seri-bulunamadi").hidden = false;
    return;
  }

  const anime = JSON.parse(icerik.dataset.kayit);
  const webtoon = document.body.hasAttribute("data-webtoon");
  const sezonluDuzen = webtoon || anime.sezonlu_duzen === true;
  const tamGenisBanner = webtoon || sezonluDuzen && anime.tam_genis_banner === true;
  const bolumKartlari = sezonluDuzen || anime.bolum_kartlari === true;
  const seriAnimecixAdresi = !webtoon && bolumKartlari ? animecixAdresi(anime.animecix_adresi) : "";
  const animecixAramaAdresi = !webtoon && sezonluDuzen && !seriAnimecixAdresi
    ? "https://animecix.tv/search?query=" + encodeURIComponent(anime.alternatif_ad || anime.seri_basligi || anime.ad)
    : "";
  const seriKapagi = sezonluDuzen ? icerik.querySelector(".seri-kahraman-kapak")?.src : "";
  const seriGorseli = sezonluDuzen ? icerik.querySelector(".seri-sahne img")?.src || seriKapagi : "";
  document.title = anime.ad + " | CenkSolac";
  const ingilizce = window.Dil?.dil === "en";
  const tarihSatiri = icerik.querySelector(".seri-son-tarih");
  if (tarihSatiri) {
    const zaman = tarihSatiri.querySelector("time");
    const tarih = new Date(zaman.dateTime + "T00:00:00Z");
    if (Number.isNaN(tarih.getTime())) {
      tarihSatiri.remove();
    } else {
      if (ingilizce) tarihSatiri.querySelector("span").textContent = webtoon ? "Last read" : "Last watched";
      zaman.textContent = tarih.toLocaleDateString(ingilizce ? "en-US" : "tr-TR", {
        day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
      });
    }
  }
  const puanBicimi = new Intl.NumberFormat(ingilizce ? "en" : "tr", {maximumFractionDigits: webtoon ? 1 : 2});
  const genelPuan = icerik.querySelector(tamGenisBanner ? ".seri-genel-puan strong" : ".seri-puan strong");
  const bolumPuani = anime.bolum_puani == null || anime.bolum_puani === "" ? NaN : Number(anime.bolum_puani);
  if (genelPuan && anime.puan != null && anime.puan !== "" && Number.isFinite(Number(anime.puan))) {
    genelPuan.textContent = puanBicimi.format(Number(anime.puan)) + "/10";
  }
  if (tamGenisBanner && ingilizce) {
    icerik.querySelector(".seri-genel-puan span").textContent = "My overall rating";
  }
  const animeMetni = ingilizce ? {
    episode: "Episode", special: "Special", season: "Season", seasonEpisode: "Season episode",
    episodeCount: "episodes", watched: "watched", next: "Next episode", seasonRating: "Rating",
    status: {izlendi: "Watched", izliyorum: "Watching", izleyecegim: "Plan to watch", izlemedim: "Not watched"},
    notes: "Notes", hasNotes: "Has notes", spoiler: "Show spoiler",
    future: "Show notes beyond my progress", unassigned: "Notes without an episode",
    episodeNotes: "My episode notes", emptyEpisodeNotes: "I haven’t added a note for this episode.",
    watchOnAnimecix: "Watch on Animecix", seriesOnAnimecix: "Open series on Animecix", timestamp: "Stopped at",
    continueAt: "Continue", selectSeason: "Select season", finished: "Finished", watching: "Watching",
    current: "Stopped here", officialWatch: "Watch official release", openOnAnimecix: "Open on Animecix",
    searchOnAnimecix: "Find series on Animecix", jump: "Go to episode", episodeNumber: "Series episode number"
  } : {
    episode: "Bölüm", special: "Özel bölüm", season: "Sezon", seasonEpisode: "Sezon içi bölüm",
    episodeCount: "bölüm", watched: "izlendi", next: "Sıradaki bölüm", seasonRating: "Puanım",
    status: {izlendi: "İzlendi", izliyorum: "İzliyorum", izleyecegim: "İzleyeceğim", izlemedim: "İzlemedim"},
    notes: "Notlar", hasNotes: "Not var", spoiler: "Spoileri göster",
    future: "Kaldığım yerden sonraki notları göster", unassigned: "Bölümü belirtilmeyen notlar",
    episodeNotes: "Bölüm notlarım", emptyEpisodeNotes: "Bu bölüme henüz not eklemedim.",
    watchOnAnimecix: "Animecix’te izle", seriesOnAnimecix: "Animecix’te seriyi aç", timestamp: "Kaldığım dakika",
    continueAt: "Devam et", selectSeason: "Sezon seç", finished: "Bitirdim", watching: "İzliyorum",
    current: "Kaldığım yer", officialWatch: "Resmî yayında izle", openOnAnimecix: "Animecix’te aç",
    searchOnAnimecix: "Animecix’te seriyi ara", jump: "Bölüme git", episodeNumber: "Seri bölüm numarası"
  };
  const metin = webtoon ? {
    ...animeMetni,
    watching: ingilizce ? "Reading" : "Okuyorum",
    episodeCount: ingilizce ? "chapters" : "bölüm",
    selectSeason: ingilizce ? "Select chapter range" : "Bölüm aralığı seç",
    episodeNumber: ingilizce ? "Chapter number" : "Bölüm numarası",
    jump: ingilizce ? "Go to chapter" : "Bölüme git",
    episodeNotes: ingilizce ? "My chapter notes" : "Bölüm notlarım",
    chapters: ingilizce ? "Chapters" : "Bölümler",
    episode: ingilizce ? "Chapter" : "Bölüm",
    watched: ingilizce ? "read" : "okundu",
    lastRead: ingilizce ? "Last read" : "Son okuduğum",
    next: ingilizce ? "Next chapter" : "Sıradaki bölüm",
    status: ingilizce
      ? {izlendi: "Read", izliyorum: "Reading", izleyecegim: "Plan to read"}
      : {izlendi: "Okundu", izliyorum: "Okuyorum", izleyecegim: "Okuyacağım"}
  } : animeMetni;
  const bolumler = [];
  const sezonlar = [];
  let normalSezon = 0;

  const toplam = Number(anime.bolum_sayisi);
  const bolumGruplari = webtoon
    ? Array.from({length: Number.isSafeInteger(toplam) && toplam > 0 ? Math.ceil(toplam / 25) : 0}, (_, i) => ({
      ad: metin.episode + " " + (i * 25 + 1) + "–" + Math.min(toplam, i * 25 + 25),
      bolum_sayisi: Math.min(25, toplam - i * 25)
    }))
    : anime.sezonlar || [];
  for (const kayit of bolumGruplari) {
    const adet = Number(kayit.bolum_sayisi);
    if (!Number.isSafeInteger(adet) || adet < 1) continue;
    const sezon = {
      numara: kayit.ozel ? 0 : ++normalSezon,
      ad: kayit.ad,
      puan: kayit.puan,
      kartGorseli: sezonluDuzen ? httpsAdresi(kayit.kart_gorseli)?.href : undefined,
      ozel: Boolean(kayit.ozel),
      baslangic: bolumler.length + 1,
      bitis: bolumler.length + adet
    };
    sezonlar.push(sezon);
    for (let no = 1; no <= adet; no++) {
      bolumler.push({no: bolumler.length + 1, yerel: no, sezon, durum: "", notlar: [], replikler: []});
    }
  }

  function httpsAdresi(deger) {
    if (typeof deger !== "string" || !deger.trim()) return undefined;
    try {
      const adres = new URL(deger.trim());
      if (adres.protocol === "https:" && !adres.username && !adres.password) return adres;
    } catch {
      return undefined;
    }
  }

  function animecixAdresi(deger) {
    const adres = httpsAdresi(deger);
    if (!adres) return "";
    const gecerli = adres.origin === "https://animecix.tv" || adres.origin === "https://www.animecix.tv";
    return gecerli && adres.pathname.startsWith("/titles/") ? adres.href : "";
  }

  function bolumBul(konum) {
    const no = Number(konum?.bolum);
    if (!Number.isSafeInteger(no) || no < 1) return undefined;
    const sezonNo = Number(konum.sezon);
    if (webtoon || !sezonNo) return bolumler[no - 1];
    const sezon = sezonlar.find(s => s.numara === sezonNo);
    if (!sezon) return undefined;
    if (no <= sezon.bitis - sezon.baslangic + 1) return bolumler[sezon.baslangic + no - 2];
    if (no >= sezon.baslangic && no <= sezon.bitis) return bolumler[no - 1];
    return undefined;
  }

  const izlendiSon = Number(anime.izlendi_son) || 0;
  for (const bolum of bolumler) {
    if (bolum.no <= izlendiSon) bolum.durum = "izlendi";
  }
  for (const aralik of anime.durum_araliklari || []) {
    const baslangic = Number(aralik.baslangic);
    const bitis = Math.min(Number(aralik.bitis), bolumler.length);
    if (!Number.isSafeInteger(baslangic) || !Number.isSafeInteger(bitis) ||
      baslangic < 1 || bitis < baslangic || !Object.hasOwn(metin.status, aralik.durum)) continue;
    for (let no = baslangic; no <= bitis; no++) bolumler[no - 1].durum = aralik.durum;
  }

  const genelNotlar = [];
  for (const kayit of anime.bolumler || []) {
    const bolum = bolumBul(kayit);
    if (bolum && Object.hasOwn(metin.status, kayit.durum)) bolum.durum = kayit.durum;
    if (bolum && bolumKartlari) {
      if (kayit.kart_adi?.trim()) bolum.kartAdi = kayit.kart_adi.trim();
      const adres = animecixAdresi(kayit.animecix_adresi);
      if (adres) bolum.animecixAdresi = adres;
      if (kayit.zaman?.trim()) bolum.zaman = kayit.zaman.trim();
      if (sezonluDuzen) {
        bolum.kartGorseli ||= httpsAdresi(kayit.kart_gorseli)?.href;
        bolum.izlemeAdresi ||= httpsAdresi(kayit.izleme_adresi)?.href;
      }
    }
    if (kayit.baslik || kayit.not) (bolum ? bolum.notlar : genelNotlar).push(kayit);
  }
  const genelReplikler = [];
  for (const replik of anime.replikler || []) {
    if (!replik.soz) continue;
    const bolum = bolumBul(replik);
    (bolum ? bolum.replikler : genelReplikler).push(replik);
  }

  const sezonBekliyor = anime.durum === "sezon_bekliyorum";
  const bekliyor = sezonBekliyor || anime.durum === "bekliyorum";
  const beklemeMetni = sezonBekliyor
    ? (ingilizce ? "Waiting for a new season" : "Yeni sezon bekliyorum")
    : (ingilizce ? (webtoon ? "Waiting for new chapters" : "Waiting for new episodes") : "Yeni bölüm bekliyorum");
  const birakti = anime.durum === "biraktim";
  const birakilan = birakti && !webtoon ? bolumBul(anime.ilerleme) : undefined;
  const biraktiMetni = ingilizce ? "Dropped" : "Bıraktım";
  const devam = birakti ? undefined : bolumBul(anime.ilerleme) || bolumler.find(b => b.durum === "izliyorum");
  const izlenenBolumler = bolumler.filter(b => b.durum === "izlendi");
  const sonOkunan = webtoon ? izlenenBolumler.at(-1) : undefined;
  const sonTamamlanan = webtoon ? sonOkunan?.no : izlendiSon;
  const sonraki = !birakti && !devam && sonTamamlanan > 0
    ? bolumler.find(b => b.no > sonTamamlanan && b.durum !== "izlendi")
    : undefined;
  const izlenen = izlenenBolumler.length;

  function el(tur, sinif, yazi) {
    const eleman = document.createElement(tur);
    if (sinif) eleman.className = sinif;
    if (yazi) eleman.textContent = yazi;
    return eleman;
  }

  function acilir(baslik, sinif) {
    const ayrinti = el("details", sinif);
    ayrinti.append(el("summary", null, baslik));
    return ayrinti;
  }

  function notGoster(hedef, kayit, replik = false) {
    const alan = kayit.spoiler ? acilir(metin.spoiler, "seri-spoiler") : el("div", "seri-not");
    if (replik) {
      alan.append(el("blockquote", "seri-metin", kayit.soz));
      if (kayit.karakter) alan.append(el("p", "seri-soluk", kayit.karakter));
    } else {
      if (kayit.baslik) alan.append(el("h4", null, kayit.baslik));
      if (kayit.not) alan.append(el("p", "seri-metin", kayit.not));
    }
    alan.setAttribute("data-dil-yok", "");
    hedef.append(alan);
  }

  function kartGorseli(adres, sinif, genislik, yukseklik, yedek) {
    const gorsel = el("img", sinif);
    gorsel.src = adres;
    gorsel.alt = "";
    gorsel.width = genislik;
    gorsel.height = yukseklik;
    gorsel.loading = "lazy";
    gorsel.decoding = "async";
    if (yedek && yedek !== adres) {
      gorsel.addEventListener("error", () => { gorsel.src = yedek; }, {once: true});
    }
    return gorsel;
  }

  function bolumEtiketi(bolum, yerel = false) {
    const no = yerel || bolum.sezon.ozel ? bolum.yerel : bolum.no;
    if (bolum.sezon.ozel) return metin.special + " " + no;
    return yerel && !ingilizce ? no + ". " + metin.episode : metin.episode + " " + no;
  }

  function izlemeBaglantisi(adres, etiket, sinif = "seri-animecix") {
    const izle = el("a", sinif, etiket);
    izle.href = adres;
    izle.target = "_blank";
    izle.rel = "noopener";
    return izle;
  }

  function okumaSecenekleri(no) {
    const kutu = el("div", "webtoon-kaynaklar");
    const ekle = (ad, url, bolum = false) => {
      const tur = bolum ? metin.episode + " " + no : ingilizce ? "Series" : "Seri";
      kutu.append(izlemeBaglantisi(url, ad + " · " + tur, bolum ? "seri-animecix" : "seri-baglanti"));
    };
    const okuSon = {
      "cyberpunk-chivalry": 14,
      "space-marines-now-have-a-status-window": 21,
      "the-forgotten-field": 44,
      "i-became-the-patron-of-villains": 64,
      "the-greatest-estate-developer": 222,
      "pick-me-up-infinite-gacha": 228,
      "44th-period-survival-class": 48,
      "too-many-heroes-for-the-demon-lord": 56,
      "pick-up-a-grimoire-become-a-mage": 16,
      "doctor-s-rebirth": 219,
      "surviving-the-apocalypse": 114,
      "player-hides-his-past": 150,
      "second-life-ranker": 239,
      "leviathan": 214,
      "apex-future-martial-arts": 373,
      "the-painter-who-draws-dungeons": 35
};
    const id = anime.id;
    const adresOku = httpsAdresi(anime.okuma_adresi);
    const okuSlug = adresOku && /^(www\.)?okutoon\.net$/.test(adresOku.hostname) && /^\/([a-z0-9-]+)\/?$/.exec(adresOku.pathname)?.[1];
    if (okuSlug || Object.hasOwn(okuSon, id)) {
      const dogrudan = no <= (okuSlug ? Number(anime.bolum_sayisi) : okuSon[id]);
      ekle("OkuToon", "https://okutoon.net/" + (okuSlug || id) + (dogrudan ? "/bolum-" + no : ""), dogrudan);
    }
    if (id === "the-forgotten-field") ekle("Hayalistic", "https://www.hayalistic.online/series/terk-edilmis-topraklar");
    if (id === "the-greatest-estate-developer" && no <= 222) {
      ekle("MerlinScans", "https://merlinscans.org/manga/the-greatest-estate-developer/bolum-" + no + "/", true);
      ekle("Gölge Bahçesi", "https://golgebahcesi.com/manga/deli-muhendis");
    }
    if (id === "i-became-the-patron-of-villains") {
      if (no <= 33) ekle("MerlinScans", "https://merlinscans.org/manga/kotulerin-efendisi/");
      if (no <= 65) ekle("Gölge Bahçesi", "https://golgebahcesi.com/manga/kotulerin-efendisi/bolum/chapter-" + no, true);
    }
    if (id === "pick-me-up-infinite-gacha") ekle("Gölge Bahçesi", "https://golgebahcesi.com/manga/gel-beni-al");
    if (id === "barbarin-fantezi-dunyasi") {
      ekle("Gölge Bahçesi", "https://golgebahcesi.com/manga/barbarin-fantezi-dunyasi/bolum/chapter-" + no, true);
    }
    if (id === "finding-dae-ri-kim" && no === 1) {
      ekle("Lavinia Fansub", "https://laviniafansub.my/manga/finding-dae-ri-kim/1-bolum/", true);
    }
    const resmi = httpsAdresi(anime.okuma_adresi);
    if (resmi && !okuSlug) ekle(ingilizce ? "Official" : "Resmî", resmi.href);
    return kutu;
  }

  function bolumSatiri(bolum) {
    const satir = el("li", "seri-bolum");
    satir.id = "bolum-" + bolum.no;
    if (bolum === devam || (sezonluDuzen && bolum === sonraki)) satir.setAttribute("aria-current", "step");
    const baslik = el("div", "seri-bolum-baslik");

    if (sezonluDuzen) {
      const gorsel = bolum.kartGorseli || bolum.sezon.kartGorseli || seriGorseli;
      const yedek = gorsel === seriGorseli ? seriKapagi : seriGorseli;
      if (gorsel) baslik.append(kartGorseli(gorsel, "seri-bolum-gorseli", 128, 72, yedek));
      const ad = el("span", "seri-bolum-satir-adi");
      ad.append(el("strong", null, bolumEtiketi(bolum, !webtoon && !cokSezon)));
      if (bolum.kartAdi) ad.append(el("small", null, bolum.kartAdi));
      baslik.append(ad);
    } else {
      baslik.append(el("strong", null, bolumEtiketi(bolum)));
    }
    const durum = bolum === birakilan ? biraktiMetni
      : sezonluDuzen && bolum === devam ? metin.current
      : sezonluDuzen && bolum === sonraki ? metin.next : metin.status[bolum.durum];
    if (durum) baslik.append(el("span", "seri-bolum-durum " + bolum.durum, durum));
    if (!sezonluDuzen && Number.isFinite(bolumPuani) && bolumPuani >= 0 && bolumPuani <= 10) {
      baslik.append(el("span", "seri-bolum-durum seri-bolum-puan", metin.seasonRating + " " + puanBicimi.format(bolumPuani) + "/10"));
    }

    const notVar = bolum.notlar.length || bolum.replikler.length;
    if (!bolumKartlari && !notVar) {
      satir.append(baslik);
      return satir;
    }

    const ayrinti = el("details", bolumKartlari ? "seri-bolum-notlari seri-bolum-karti" : "seri-bolum-notlari");
    if (sezonluDuzen) ayrinti.setAttribute("name", "seri-secili-bolum");
    const ozet = el("summary");
    if (notVar && !bolumKartlari) baslik.append(el("span", "seri-bolum-not-isaret", metin.hasNotes));
    ozet.append(baslik);
    ayrinti.append(ozet);

    const notlar = devam && bolum.no > devam.no && notVar ? acilir(metin.future, "seri-spoiler") : el("div");
    for (const kayit of bolum.notlar) notGoster(notlar, kayit);
    for (const replik of bolum.replikler) notGoster(notlar, replik, true);

    if (bolumKartlari) {
      const panel = el("div", "seri-bolum-panel");
      if (!sezonluDuzen && bolum.kartAdi) {
        const kisaKonum = bolum.sezon.ozel ? metin.special + " " + bolum.yerel
          : (bolum.sezon.ad || metin.season + " " + bolum.sezon.numara) + " · " + metin.episode + " " + bolum.yerel;
        panel.append(el("p", "seri-bolum-durum", kisaKonum), el("h3", "seri-bolum-adi", bolum.kartAdi));
      }

      if (notVar || !sezonluDuzen) {
        panel.append(el("h4", null, metin.episodeNotes));
        if (notVar) panel.append(notlar);
        else panel.append(el("p", "seri-soluk", metin.emptyEpisodeNotes));
      }

      const zaman = (bolum === devam && anime.ilerleme?.zaman?.trim()) || bolum.zaman;
      if (zaman) panel.append(el("p", "seri-soluk", metin.timestamp + " · " + zaman));

      if (webtoon) {
        const kaynaklar = okumaSecenekleri(bolum.no);
        if (kaynaklar.childElementCount) panel.append(kaynaklar);
      } else {
        const adres = bolum.animecixAdresi || seriAnimecixAdresi || animecixAramaAdresi;
        const etiket = bolum.animecixAdresi
          ? (sezonluDuzen ? metin.openOnAnimecix : metin.watchOnAnimecix)
          : seriAnimecixAdresi ? metin.seriesOnAnimecix : metin.searchOnAnimecix;
        if (sezonluDuzen && bolum.izlemeAdresi) {
          const baglantilar = el("div", "seri-bolum-baglantilar");
          baglantilar.append(izlemeBaglantisi(bolum.izlemeAdresi, metin.officialWatch));
          if (adres) baglantilar.append(izlemeBaglantisi(adres, etiket, "seri-baglanti"));
          panel.append(baglantilar);
        } else if (adres) {
          panel.append(izlemeBaglantisi(adres, etiket));
        }
      }
      if (!panel.childElementCount) panel.append(el("p", "seri-soluk", metin.emptyEpisodeNotes));
      ayrinti.append(panel);
    } else {
      notlar.classList.add("seri-bolum-not-icerik");
      ayrinti.append(notlar);
    }
    satir.append(ayrinti);
    return satir;
  }

  if (webtoon) {
    const siteler = el("nav", "webtoon-kaynaklar");
    siteler.setAttribute("aria-label", ingilizce ? "Reading sites" : "Okuma siteleri");
    for (const [ad, adres] of [["OkuToon","https://okutoon.net/"], ["Hayalistic","https://www.hayalistic.online/"], ["MerlinScans","https://merlinscans.org/"], ["Gölge Bahçesi","https://golgebahcesi.com/manga"]]) {
      siteler.append(izlemeBaglantisi(adres, ad + " ↗", "seri-baglanti"));
    }
    icerik.querySelector("#seri-sezonlar").before(siteler);
  }
  const sezonKutusu = icerik.querySelector("#seri-sezonlar");
  sezonKutusu.setAttribute("data-dil-yok", "");
  const secili = devam || sonraki || birakilan || (!webtoon && (bekliyor || birakti) && bolumler[izlendiSon - 1]);
  const sezonGorunumleri = new Map();
  const cokSezon = sezonlar.length > 6;
  const secici = el("div", cokSezon ? "seri-sezon-secici seri-sezon-secici-coklu" : "seri-sezon-secici");
  if (sezonluDuzen) {
    secici.setAttribute("role", "group");
    secici.setAttribute("aria-label", metin.selectSeason);
    sezonKutusu.append(secici);
  }

  function bolumListesi(sezonBolumleri) {
    const liste = el("ol", sezonluDuzen ? "seri-bolum-satirlari" : "seri-bolum-izgara");
    for (const bolum of sezonBolumleri) liste.append(bolumSatiri(bolum));
    return liste;
  }

  function sezonSec(secilecek) {
    for (const [sezon, {dugme, panel, bolumler}] of sezonGorunumleri) {
      const secili = sezon === secilecek;
      dugme.setAttribute("aria-pressed", String(secili));
      panel.hidden = !secili;
      if (secili && !panel.childElementCount) panel.append(bolumListesi(bolumler));
      if (secili && cokSezon &&
        (dugme.offsetLeft < secici.scrollLeft ||
          dugme.offsetLeft + dugme.offsetWidth > secici.scrollLeft + secici.clientWidth)) {
        secici.scrollLeft = dugme.offsetLeft;
      }
    }
  }

  for (const sezon of sezonlar) {
    const baslik = sezon.ad || (sezon.ozel ? metin.special : metin.season + " " + sezon.numara);
    const sezonBolumleri = bolumler.slice(sezon.baslangic - 1, sezon.bitis);
    const adet = sezonBolumleri.length;
    const puan = sezon.puan ?? (sezonluDuzen ? bolumPuani : NaN);
    const sezonPuani = puan !== "" && Number.isFinite(Number(puan))
      ? puanBicimi.format(Number(puan)) + "/10" : "";
    const izlenmedi = sezonBolumleri.every(bolum => bolum.durum === "izlemedim");

    if (sezonluDuzen) {
      const panel = el("section", "seri-sezon-paneli");
      const dugme = el("button", "seri-sezon-secim");
      const ad = el("span", "seri-sezon-secim-adi", baslik);
      const metaveri = el("span", "seri-sezon-secim-bilgi");
      const bitirdim = sezonBolumleri.every(bolum => bolum.durum === "izlendi");
      const sonSezon = sezon === sezonlar.at(-1);
      const birakilanSezon = birakilan?.sezon || bolumler[izlendiSon - 1]?.sezon;
      const durum = bitirdim && bekliyor && !sonraki && sonSezon ? beklemeMetni
        : bitirdim ? metin.finished
        : birakti && sezon === birakilanSezon ? biraktiMetni
        : sezon === (devam || sonraki)?.sezon ? metin.watching
        : izlenmedi ? metin.status.izlemedim : "";
      const bolumBilgisi = !webtoon && cokSezon && !sezon.ozel
        ? metin.episode + " " + sezon.baslangic + "–" + sezon.bitis : adet + " " + metin.episodeCount;
      metaveri.append(ad, el("small", null, bolumBilgisi + (durum ? " · " + durum : "")));
      dugme.type = "button";
      dugme.id = "seri-sezon-secim-" + sezon.baslangic;
      panel.id = "seri-sezon-paneli-" + sezon.baslangic;
      dugme.setAttribute("aria-controls", panel.id);
      panel.setAttribute("aria-labelledby", dugme.id);
      const kapak = sezon.kartGorseli || seriKapagi;
      if (kapak) dugme.append(kartGorseli(kapak, "seri-sezon-kapagi", 42, 60, seriKapagi));
      dugme.append(metaveri);
      if (sezonPuani) dugme.append(el("span", "seri-sezon-secim-puan", sezonPuani));
      dugme.addEventListener("click", () => sezonSec(sezon));
      secici.append(dugme);
      sezonKutusu.append(panel);
      sezonGorunumleri.set(sezon, {dugme, panel, bolumler: sezonBolumleri});
    } else {
      const ayrinti = acilir(baslik, "seri-sezon");
      ayrinti.open = secili ? secili.sezon === sezon : sezon === sezonlar[0];
      ayrinti.firstElementChild.append(el("small", null, sezon.ozel
        ? adet + " " + metin.episodeCount
        : metin.episode + " " + sezon.baslangic + "–" + sezon.bitis));
      if (sezonPuani) {
        ayrinti.firstElementChild.append(el("span", "seri-sezon-puan", metin.seasonRating + " " + sezonPuani));
      }
      if (izlenmedi) ayrinti.firstElementChild.append(el("small", "seri-sezon-durum", metin.status.izlemedim));
      ayrinti.append(bolumListesi(sezonBolumleri));
      sezonKutusu.append(ayrinti);
    }
  }
  if (sezonluDuzen && sezonlar.length) {
    sezonSec(secili?.sezon || sezonlar[0]);
    if (webtoon || bolumler.length >= 40) {
      const form = el("form", "seri-bolume-atla");
      const no = el("input");
      no.type = "number";
      no.min = "1";
      no.max = String(bolumler.length);
      no.required = true;
      no.placeholder = metin.episode;
      no.setAttribute("aria-label", metin.episodeNumber);
      const git = el("button", null, metin.jump);
      git.type = "submit";
      form.append(no, git);
      form.addEventListener("submit", event => {
        event.preventDefault();
        const bolumNo = Number(no.value);
        if (!Number.isSafeInteger(bolumNo) || bolumNo < 1 || bolumNo > bolumler.length) return;
        const hedef = "#bolum-" + bolumNo;
        if (location.hash === hedef) bolumuAc();
        else location.hash = hedef;
      });
      secici.after(form);
    }
  }
  icerik.querySelector("#seri-bolum-yok").hidden = bolumler.length > 0;

  const gosterilecek = devam || sonraki;
  const zaman = anime.ilerleme?.zaman?.trim();
  if (sezonluDuzen) {
    const bannerDugmesi = icerik.querySelector(".seri-devam-dugmesi");
    const bannerDurumu = icerik.querySelector(".seri-banner-ilerleme");
    const durum = bekliyor ? (sonraki ? metin.watching : beklemeMetni) : birakti ? biraktiMetni : anime.durum === "bitirdim" ? metin.finished
      : anime.durum === "izliyorum" ? metin.watching : metin.status[anime.durum];
    const ozet = [durum];
    if (birakilan) {
      const s = birakilan.sezon.numara;
      const b = birakilan.yerel;
      ozet[0] = ingilizce ? "Dropped at S" + s + " E" + b : s + ". sezon " + b + ". bölümde bıraktım";
    }
    if (webtoon && birakti && anime.ilerleme?.bolum) {
      ozet[0] = ingilizce ? "Dropped at chapter " + anime.ilerleme.bolum : anime.ilerleme.bolum + ". bölümde bıraktım";
    }
    if (izlenen) ozet.push(izlenen + "/" + bolumler.length + " " + metin.watched);
    if (!webtoon && Number.isInteger(anime.bitirme_sayisi) && anime.bitirme_sayisi > 1) {
      ozet.push(ingilizce ? "Completed " + anime.bitirme_sayisi + " times" : anime.bitirme_sayisi + " kez baştan sona izledim");
    }
    bannerDurumu.textContent = ozet.filter(Boolean).join(" · ");
    bannerDurumu.hidden = !bannerDurumu.textContent;
    if (gosterilecek) {
      const sezon = gosterilecek.sezon.ad || metin.season + " " + gosterilecek.sezon.numara;
      bannerDugmesi.href = "#bolum-" + gosterilecek.no;
      if (webtoon) {
        bannerDugmesi.textContent = ingilizce ? "Continue · Chapter " + gosterilecek.no : gosterilecek.no + ". Bölüme Devam Et";
      } else if (tamGenisBanner && !ingilizce && !gosterilecek.sezon.ozel) {
        bannerDugmesi.textContent = sezon + " " + gosterilecek.yerel + ". Bölüme Devam Et";
      } else {
        bannerDugmesi.textContent = sezon + " " + bolumEtiketi(gosterilecek, true) + " · " + metin.continueAt;
      }
      bannerDugmesi.addEventListener("click", () => {
        if (location.hash === bannerDugmesi.hash) bolumuAc();
      });
    }
  }
  if (gosterilecek || sonOkunan || (!birakti && (zaman || anime.ilerleme?.sezon))) {
    const panel = icerik.querySelector("#seri-ilerleme");
    panel.hidden = false;
    if (sonraki) panel.querySelector("h3").textContent = metin.next;
    if (sonOkunan) {
      const onceki = panel.querySelector("#seri-son-okunan");
      onceki.hidden = false;
      onceki.textContent = metin.lastRead + " · " + metin.episode + " " + sonOkunan.no;
      if (!gosterilecek) panel.querySelector("h3").hidden = true;
    }
    const parcalar = [];
    if (gosterilecek) {
      if (!webtoon && gosterilecek.sezon.ad) parcalar.push(gosterilecek.sezon.ad);
      parcalar.push((gosterilecek.sezon.ozel ? metin.special : metin.episode) + " " +
        (bolumKartlari || gosterilecek.sezon.ozel ? gosterilecek.yerel : gosterilecek.no));
      if (!bolumKartlari && !gosterilecek.sezon.ozel && gosterilecek.no !== gosterilecek.yerel) {
        parcalar.push(metin.seasonEpisode + " " + gosterilecek.yerel);
      }
      const baglanti = panel.querySelector("#seri-ilerleme-baglanti");
      baglanti.href = "#bolum-" + gosterilecek.no;
      baglanti.hidden = false;
      if (bolumKartlari) {
        baglanti.addEventListener("click", () => {
          if (location.hash === baglanti.hash) bolumuAc();
        });
      }
    } else if (anime.ilerleme?.sezon) {
      parcalar.push(metin.season + " " + anime.ilerleme.sezon);
    }
    if (zaman && !sonraki) parcalar.push(zaman);
    panel.querySelector("#seri-ilerleme-metni").textContent = parcalar.join(" · ");
  }

  if (izlenen) {
    const sayac = icerik.querySelector("#seri-izlenen-sayi");
    sayac.hidden = false;
    sayac.textContent = izlenen + "/" + bolumler.length + " " + metin.watched;
  }

  if (genelReplikler.length || genelNotlar.length) {
    const panel = icerik.querySelector("#seri-genel-replikler");
    panel.hidden = false;
    if (!genelReplikler.length) panel.querySelector("h2").textContent = metin.unassigned;
    for (const replik of genelReplikler) notGoster(panel.lastElementChild, replik, true);
    if (genelReplikler.length && genelNotlar.length) panel.lastElementChild.append(el("h3", null, metin.unassigned));
    for (const kayit of genelNotlar) notGoster(panel.lastElementChild, kayit);
  }

  function bolumuAc() {
    const hash = location.hash;
    if (!/^#bolum-\d+$/.test(hash)) return;
    if (sezonluDuzen) {
      const bolum = bolumler[Number(hash.slice(7)) - 1];
      if (bolum) sezonSec(bolum.sezon);
    }
    const satir = document.getElementById(hash.slice(1));
    if (!satir) return;
    if (!sezonluDuzen) satir.closest(".seri-sezon").open = true;
    const kart = satir.querySelector(".seri-bolum-karti");
    if (kart) kart.open = true;
    satir.scrollIntoView({block: "nearest"});
  }
  window.addEventListener("hashchange", bolumuAc);
  bolumuAc();
})();
