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
  const sezonluDuzen = !webtoon && anime.sezonlu_duzen === true;
  const tamGenisBanner = sezonluDuzen && anime.tam_genis_banner === true;
  const bolumKartlari = !webtoon && (sezonluDuzen || anime.bolum_kartlari === true);
  const seriAnimecixAdresi = bolumKartlari ? animecixAdresi(anime.animecix_adresi) : "";
  document.title = anime.ad + " | CenkSolac";
  const ingilizce = window.Dil?.dil === "en";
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
    current: "Stopped here", officialWatch: "Watch official release", openOnAnimecix: "Open on Animecix", jump: "Go to episode"
  } : {
    episode: "Bölüm", special: "Özel bölüm", season: "Sezon", seasonEpisode: "Sezon içi bölüm",
    episodeCount: "bölüm", watched: "izlendi", next: "Sıradaki bölüm", seasonRating: "Puanım",
    status: {izlendi: "İzlendi", izliyorum: "İzliyorum", izleyecegim: "İzleyeceğim", izlemedim: "İzlemedim"},
    notes: "Notlar", hasNotes: "Not var", spoiler: "Spoileri göster",
    future: "Kaldığım yerden sonraki notları göster", unassigned: "Bölümü belirtilmeyen notlar",
    episodeNotes: "Bölüm notlarım", emptyEpisodeNotes: "Bu bölüme henüz not eklemedim.",
    watchOnAnimecix: "Animecix’te izle", seriesOnAnimecix: "Animecix’te seriyi aç", timestamp: "Kaldığım dakika",
    continueAt: "Devam et", selectSeason: "Sezon seç", finished: "Bitirdim", watching: "İzliyorum",
    current: "Kaldığım yer", officialWatch: "Resmî yayında izle", openOnAnimecix: "Animecix’te aç", jump: "Bölüme git"
  };
  const metin = webtoon ? {
    ...animeMetni,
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

  const bolumGruplari = webtoon
    ? [{ad: metin.chapters, bolum_sayisi: anime.bolum_sayisi}]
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
    if (!sezonNo) return bolumler[no - 1];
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

  const devam = bolumBul(anime.ilerleme) || bolumler.find(b => b.durum === "izliyorum");
  const izlenenBolumler = bolumler.filter(b => b.durum === "izlendi");
  const sonOkunan = webtoon ? izlenenBolumler.at(-1) : undefined;
  const sonTamamlanan = webtoon ? sonOkunan?.no : izlendiSon;
  const sonraki = !devam && sonTamamlanan > 0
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

  function kartGorseli(adres, sinif, genislik, yukseklik) {
    const gorsel = el("img", sinif);
    gorsel.src = adres;
    gorsel.alt = "";
    gorsel.width = genislik;
    gorsel.height = yukseklik;
    gorsel.loading = "lazy";
    gorsel.decoding = "async";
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

  function bolumSatiri(bolum) {
    const satir = el("li", "seri-bolum");
    satir.id = "bolum-" + bolum.no;
    if (bolum === devam) satir.setAttribute("aria-current", "step");
    const baslik = el("div", "seri-bolum-baslik");

    if (sezonluDuzen) {
      const gorsel = bolum.kartGorseli || bolum.sezon.kartGorseli;
      if (gorsel) baslik.append(kartGorseli(gorsel, "seri-bolum-gorseli", 128, 72));
      const ad = el("span", "seri-bolum-satir-adi");
      ad.append(el("strong", null, bolumEtiketi(bolum, true)));
      if (bolum.kartAdi) ad.append(el("small", null, bolum.kartAdi));
      baslik.append(ad);
    } else {
      baslik.append(el("strong", null, bolumEtiketi(bolum)));
    }
    if (bolum.durum || (sezonluDuzen && bolum === devam)) {
      const durum = sezonluDuzen && bolum === devam ? metin.current : metin.status[bolum.durum];
      baslik.append(el("span", "seri-bolum-durum " + bolum.durum, durum));
    }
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

      const adres = bolum.animecixAdresi || seriAnimecixAdresi;
      if (sezonluDuzen && bolum.izlemeAdresi) {
        const baglantilar = el("div", "seri-bolum-baglantilar");
        baglantilar.append(izlemeBaglantisi(bolum.izlemeAdresi, metin.officialWatch));
        if (adres) baglantilar.append(izlemeBaglantisi(adres, metin.openOnAnimecix, "seri-baglanti"));
        panel.append(baglantilar);
      } else if (adres) {
        const etiket = bolum.animecixAdresi
          ? (sezonluDuzen ? metin.openOnAnimecix : metin.watchOnAnimecix) : metin.seriesOnAnimecix;
        panel.append(izlemeBaglantisi(adres, etiket));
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

  const sezonKutusu = icerik.querySelector("#seri-sezonlar");
  sezonKutusu.setAttribute("data-dil-yok", "");
  const secili = devam || sonraki;
  const sezonGorunumleri = new Map();
  let acikSezon;
  let bolumGirdisi;
  const secici = el("div", "seri-sezon-secici");
  if (sezonluDuzen) {
    secici.setAttribute("role", "group");
    secici.setAttribute("aria-label", metin.selectSeason);
    sezonKutusu.append(secici);
  }

  function sezonSec(secilecek) {
    acikSezon = secilecek;
    if (bolumGirdisi) bolumGirdisi.max = String(secilecek.bitis - secilecek.baslangic + 1);
    for (const [sezon, {dugme, panel}] of sezonGorunumleri) {
      const secili = sezon === secilecek;
      dugme.setAttribute("aria-pressed", String(secili));
      panel.hidden = !secili;
    }
  }

  for (const sezon of sezonlar) {
    const baslik = sezon.ad || (sezon.ozel ? metin.special : metin.season + " " + sezon.numara);
    const sezonBolumleri = bolumler.slice(sezon.baslangic - 1, sezon.bitis);
    const adet = sezonBolumleri.length;
    const sezonPuani = sezon.puan != null && sezon.puan !== "" && Number.isFinite(Number(sezon.puan))
      ? puanBicimi.format(Number(sezon.puan)) + "/10" : "";
    const izlenmedi = sezonBolumleri.every(bolum => bolum.durum === "izlemedim");
    const liste = el("ol", sezonluDuzen ? "seri-bolum-satirlari" : "seri-bolum-izgara");
    for (const bolum of sezonBolumleri) liste.append(bolumSatiri(bolum));

    if (sezonluDuzen) {
      const panel = el("section", "seri-sezon-paneli");
      const dugme = el("button", "seri-sezon-secim");
      const ad = el("span", "seri-sezon-secim-adi", baslik);
      const metaveri = el("span", "seri-sezon-secim-bilgi");
      const bitirdim = sezonBolumleri.every(bolum => bolum.durum === "izlendi");
      const durum = bitirdim ? metin.finished : sezon === (devam || sonraki)?.sezon ? metin.watching
        : izlenmedi ? metin.status.izlemedim : "";
      metaveri.append(ad, el("small", null, adet + " " + metin.episodeCount + (durum ? " · " + durum : "")));
      dugme.type = "button";
      dugme.id = "seri-sezon-secim-" + sezon.baslangic;
      panel.id = "seri-sezon-paneli-" + sezon.baslangic;
      dugme.setAttribute("aria-controls", panel.id);
      panel.setAttribute("aria-labelledby", dugme.id);
      if (sezon.kartGorseli) dugme.append(kartGorseli(sezon.kartGorseli, "seri-sezon-kapagi", 42, 60));
      dugme.append(metaveri);
      if (sezonPuani) dugme.append(el("span", "seri-sezon-secim-puan", sezonPuani));
      dugme.addEventListener("click", () => sezonSec(sezon));
      panel.append(liste);
      secici.append(dugme);
      sezonKutusu.append(panel);
      sezonGorunumleri.set(sezon, {dugme, panel});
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
      ayrinti.append(liste);
      sezonKutusu.append(ayrinti);
    }
  }
  if (sezonluDuzen && sezonlar.length) {
    sezonSec(secili?.sezon || sezonlar[0]);
    if (sezonlar.some(s => s.bitis - s.baslangic >= 39)) {
      const form = el("form", "seri-bolume-atla");
      const no = el("input");
      no.type = "number";
      no.min = "1";
      no.max = String(acikSezon.bitis - acikSezon.baslangic + 1);
      no.required = true;
      bolumGirdisi = no;
      no.setAttribute("aria-label", metin.episode);
      const git = el("button", null, metin.jump);
      git.type = "submit";
      form.append(no, git);
      form.addEventListener("submit", event => {
        event.preventDefault();
        const bolumNo = Number(no.value);
        const tane = acikSezon.bitis - acikSezon.baslangic + 1;
        if (!Number.isSafeInteger(bolumNo) || bolumNo < 1 || bolumNo > tane) return;
        const hedef = "#bolum-" + (acikSezon.baslangic + bolumNo - 1);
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
    const durum = anime.durum === "bitirdim" ? metin.finished
      : anime.durum === "izliyorum" ? metin.watching : metin.status[anime.durum];
    const ozet = [durum];
    if (izlenen) ozet.push(izlenen + "/" + bolumler.length + " " + metin.watched);
    bannerDurumu.textContent = ozet.filter(Boolean).join(" · ");
    bannerDurumu.hidden = !bannerDurumu.textContent;
    if (gosterilecek) {
      const sezon = gosterilecek.sezon.ad || metin.season + " " + gosterilecek.sezon.numara;
      bannerDugmesi.href = "#bolum-" + gosterilecek.no;
      if (tamGenisBanner && !ingilizce && !gosterilecek.sezon.ozel) {
        bannerDugmesi.textContent = sezon + " " + gosterilecek.yerel + ". Bölüme Devam Et";
      } else {
        bannerDugmesi.textContent = sezon + " " + bolumEtiketi(gosterilecek, true) + " · " + metin.continueAt;
      }
      bannerDugmesi.addEventListener("click", () => {
        if (location.hash === bannerDugmesi.hash) bolumuAc();
      });
    }
  }
  if (gosterilecek || sonOkunan || zaman || anime.ilerleme?.sezon) {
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
    const satir = document.getElementById(hash.slice(1));
    if (!satir) return;
    if (sezonluDuzen) {
      const bolum = bolumler[Number(hash.slice(7)) - 1];
      if (bolum) sezonSec(bolum.sezon);
    } else {
      satir.closest(".seri-sezon").open = true;
    }
    const kart = satir.querySelector(".seri-bolum-karti");
    if (kart) kart.open = true;
    satir.scrollIntoView({block: "nearest"});
  }
  window.addEventListener("hashchange", bolumuAc);
  bolumuAc();
})();
