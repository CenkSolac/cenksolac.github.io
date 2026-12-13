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
  const bolumKartlari = !webtoon && anime.bolum_kartlari === true;
  const seriAnimecixAdresi = bolumKartlari ? animecixAdresi(anime.animecix_adresi) : "";
  document.title = anime.ad + " | CenkSolac";
  const ingilizce = window.Dil?.dil === "en";
  const puanBicimi = new Intl.NumberFormat(ingilizce ? "en" : "tr", {maximumFractionDigits: webtoon ? 1 : 2});
  const genelPuan = icerik.querySelector(".seri-puan strong");
  const bolumPuani = anime.bolum_puani == null || anime.bolum_puani === "" ? NaN : Number(anime.bolum_puani);
  if (genelPuan && Number.isFinite(Number(anime.puan))) {
    genelPuan.textContent = puanBicimi.format(Number(anime.puan)) + "/10";
  }
  const animeMetni = ingilizce ? {
    episode: "Episode", special: "Special", season: "Season", seasonEpisode: "Season episode",
    episodeCount: "episodes", watched: "watched", next: "Next episode", seasonRating: "Rating",
    status: {izlendi: "Watched", izliyorum: "Watching", izleyecegim: "Plan to watch", izlemedim: "Not watched"},
    notes: "Notes", hasNotes: "Has notes", spoiler: "Show spoiler",
    future: "Show notes beyond my progress", unassigned: "Notes without an episode",
    episodeNotes: "My episode notes", emptyEpisodeNotes: "I haven’t added a note for this episode.",
    watchOnAnimecix: "Watch on Animecix", seriesOnAnimecix: "Open series on Animecix", timestamp: "Stopped at"
  } : {
    episode: "Bölüm", special: "Özel bölüm", season: "Sezon", seasonEpisode: "Sezon içi bölüm",
    episodeCount: "bölüm", watched: "izlendi", next: "Sıradaki bölüm", seasonRating: "Puanım",
    status: {izlendi: "İzlendi", izliyorum: "İzliyorum", izleyecegim: "İzleyeceğim", izlemedim: "İzlemedim"},
    notes: "Notlar", hasNotes: "Not var", spoiler: "Spoileri göster",
    future: "Kaldığım yerden sonraki notları göster", unassigned: "Bölümü belirtilmeyen notlar",
    episodeNotes: "Bölüm notlarım", emptyEpisodeNotes: "Bu bölüme henüz not eklemedim.",
    watchOnAnimecix: "Animecix’te izle", seriesOnAnimecix: "Animecix’te seriyi aç", timestamp: "Kaldığım dakika"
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
      ozel: Boolean(kayit.ozel),
      baslangic: bolumler.length + 1,
      bitis: bolumler.length + adet
    };
    sezonlar.push(sezon);
    for (let no = 1; no <= adet; no++) {
      bolumler.push({no: bolumler.length + 1, yerel: no, sezon, durum: "", notlar: [], replikler: []});
    }
  }

  function animecixAdresi(deger) {
    if (typeof deger !== "string" || !deger.trim()) return "";
    try {
      const adres = new URL(deger.trim());
      const gecerli = adres.origin === "https://animecix.tv" || adres.origin === "https://www.animecix.tv";
      if (gecerli && !adres.username && !adres.password && adres.pathname.startsWith("/titles/")) return adres.href;
    } catch {
      return "";
    }
    return "";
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

  function bolumSatiri(bolum) {
    const satir = el("li", "seri-bolum");
    satir.id = "bolum-" + bolum.no;
    if (bolum === devam) satir.setAttribute("aria-current", "step");
    const baslik = el("div", "seri-bolum-baslik");
    const numara = bolumKartlari || bolum.sezon.ozel ? bolum.yerel : bolum.no;
    const bolumEtiketi = bolum.sezon.ozel ? metin.special + " " + numara
      : bolumKartlari && !ingilizce ? numara + ". " + metin.episode : metin.episode + " " + numara;
    baslik.append(el("strong", bolumKartlari ? "seri-bolum-numara" : null, bolumEtiketi));
    if (bolum.kartAdi) baslik.append(el("span", "seri-bolum-adi", bolum.kartAdi));
    if (bolum.durum) baslik.append(el("span", "seri-bolum-durum " + bolum.durum, metin.status[bolum.durum]));
    if (Number.isFinite(bolumPuani) && bolumPuani >= 0 && bolumPuani <= 10) {
      baslik.append(el("span", "seri-bolum-durum seri-bolum-puan", metin.seasonRating + " " + puanBicimi.format(bolumPuani) + "/10"));
    }

    const notVar = bolum.notlar.length || bolum.replikler.length;
    if (!bolumKartlari && !notVar) {
      satir.append(baslik);
      return satir;
    }

    const ayrinti = el("details", bolumKartlari ? "seri-bolum-notlari seri-bolum-karti" : "seri-bolum-notlari");
    const ozet = el("summary");
    if (notVar && !bolumKartlari) baslik.append(el("span", "seri-bolum-not-isaret", metin.hasNotes));
    ozet.append(baslik);
    ayrinti.append(ozet);

    const notlar = devam && bolum.no > devam.no && notVar ? acilir(metin.future, "seri-spoiler") : el("div");
    for (const kayit of bolum.notlar) notGoster(notlar, kayit);
    for (const replik of bolum.replikler) notGoster(notlar, replik, true);

    if (bolumKartlari) {
      const panel = el("div", "seri-bolum-panel");
      panel.append(el("h4", null, metin.episodeNotes));
      if (notVar) panel.append(notlar);
      else panel.append(el("p", "seri-soluk", metin.emptyEpisodeNotes));

      const zaman = (bolum === devam && anime.ilerleme?.zaman?.trim()) || bolum.zaman;
      if (zaman) panel.append(el("p", "seri-soluk", metin.timestamp + " · " + zaman));
      const adres = bolum.animecixAdresi || seriAnimecixAdresi;
      if (adres) {
        const etiket = bolum.animecixAdresi ? metin.watchOnAnimecix : metin.seriesOnAnimecix;
        const izle = el("a", "seri-animecix", etiket);
        izle.href = adres;
        izle.target = "_blank";
        izle.rel = "noopener";
        panel.append(izle);
      }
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
  for (const sezon of sezonlar) {
    const ayrinti = acilir(sezon.ad || (sezon.ozel ? metin.special : metin.season + " " + sezon.numara), "seri-sezon");
    const secili = devam || sonraki;
    ayrinti.open = secili ? secili.sezon === sezon : sezon === sezonlar[0];
    ayrinti.firstElementChild.append(el("small", null, sezon.ozel
      ? (sezon.bitis - sezon.baslangic + 1) + " " + metin.episodeCount
      : metin.episode + " " + sezon.baslangic + "–" + sezon.bitis));
    if (sezon.puan != null && sezon.puan !== "" && Number.isFinite(Number(sezon.puan))) {
      ayrinti.firstElementChild.append(el("span", "seri-sezon-puan",
        metin.seasonRating + " " + puanBicimi.format(Number(sezon.puan)) + "/10"));
    }
    const sezonBolumleri = bolumler.slice(sezon.baslangic - 1, sezon.bitis);
    if (sezonBolumleri.every(bolum => bolum.durum === "izlemedim")) {
      ayrinti.firstElementChild.append(el("small", "seri-sezon-durum", metin.status.izlemedim));
    }
    const liste = el("ol", bolumKartlari ? "seri-bolum-izgara seri-bolum-kartlari" : "seri-bolum-izgara");
    for (const bolum of sezonBolumleri) liste.append(bolumSatiri(bolum));
    ayrinti.append(liste);
    sezonKutusu.append(ayrinti);
  }
  icerik.querySelector("#seri-bolum-yok").hidden = bolumler.length > 0;

  const gosterilecek = devam || sonraki;
  const zaman = anime.ilerleme?.zaman?.trim();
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
    satir.closest(".seri-sezon").open = true;
    const kart = satir.querySelector(".seri-bolum-karti");
    if (kart) kart.open = true;
    satir.scrollIntoView({block: "nearest"});
  }
  window.addEventListener("hashchange", bolumuAc);
  bolumuAc();
})();
