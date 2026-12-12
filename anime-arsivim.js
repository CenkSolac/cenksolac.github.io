(() => {
  "use strict";

  const filtreler = document.querySelector(".anime-filtreler");
  if (!filtreler) return;

  const arama = document.querySelector("#anime-ara");
  const durum = document.querySelector("#anime-durum");
  const sirala = document.querySelector("#anime-sirala");
  const sonuc = document.querySelector("#anime-sonuc");
  const izgara = document.querySelector(".anime-izgara");
  const ingilizce = window.Dil?.dil === "en";
  const adSirasi = new Intl.Collator(ingilizce ? "en" : "tr", {sensitivity: "base", numeric: true});

  function aramaMetni(deger) {
    return deger.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("ı", "i");
  }

  const kartlar = Array.from(izgara.querySelectorAll(".anime-kart"), kart => {
    const ad = kart.querySelector("h2").textContent.trim();
    return {
      kart,
      ad,
      arama: aramaMetni(ad),
      durum: kart.dataset.durum,
      puan: kart.dataset.puan === "" ? -1 : Number(kart.dataset.puan),
      sonIzleme: kart.dataset.sonIzleme
    };
  });

  function yenidenSirala() {
    kartlar.sort((a, b) => {
      const adaGore = adSirasi.compare(a.ad, b.ad);
      if (sirala.value === "puan") return b.puan - a.puan || adaGore;
      if (sirala.value === "son-izleme") return b.sonIzleme.localeCompare(a.sonIzleme) || adaGore;
      return adaGore;
    });
    izgara.append(...kartlar.map(({kart}) => kart));
  }

  function filtrele() {
    const aranan = aramaMetni(arama.value).trim();
    let toplam = 0;
    for (const kayit of kartlar) {
      const goster = kayit.arama.includes(aranan) && (!durum.value || kayit.durum === durum.value);
      kayit.kart.hidden = !goster;
      if (goster) toplam++;
    }
    sonuc.textContent = toplam === 0
      ? (ingilizce ? "No results found." : "Sonuç bulunamadı.")
      : (ingilizce ? toplam + (toplam === 1 ? " result" : " results") : toplam + " sonuç");
  }

  filtreler.hidden = false;
  sonuc.hidden = false;
  arama.addEventListener("input", filtrele);
  durum.addEventListener("change", filtrele);
  sirala.addEventListener("change", yenidenSirala);
  yenidenSirala();
  filtrele();
})();
